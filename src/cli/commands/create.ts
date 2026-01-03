import path from 'path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { TemplateLoader, TemplateRegistry } from '../../core/template';
import { PromptBuilder } from '../../prompts';
import { GeneratorEngine } from '../../core/generator';
import { OptionsProcessor } from '../utils/options';
import { HelpHelper } from '../utils/help';
import { logger } from '../../utils/logger';
import { VariableResolver } from '../../core/template/resolver';
import { CreateOptions, Template } from '../../types';

// Helper function to get inquirer prompt function (handles ESM default export)
const getPrompt = () => {
  const inquirerModule = require('inquirer');
  // Inquirer v13 exports default as the main API in CommonJS
  return inquirerModule.default?.prompt || inquirerModule.prompt;
};

// Helper function to get Separator class
const getSeparator = () => {
  const inquirerModule = require('inquirer');
  return inquirerModule.default?.Separator || inquirerModule.Separator;
};

/**
 * create command
 */
export async function createCommand(name: string | undefined, options: any): Promise<void> {
  try {
    // 1. Process options
    const createOptions = OptionsProcessor.processCreateOptions({
      name: name || '',
      ...options,
    });

    // Use current directory name as default in yes mode if no name provided
    if (createOptions.yes && !createOptions.name) {
      createOptions.name = path.basename(process.cwd());
    }

    // Only validate name if explicitly provided or in yes mode
    if (createOptions.name) {
      OptionsProcessor.validateCreateOptions(createOptions);
    }

    // 2. Create logger
    const log = logger;

    if (createOptions.verbose) {
      logger.setLevel('DEBUG' as any);
    }

    log.title('创建新项目');

    // 3. Load templates
    const loader = new TemplateLoader();
    const registry = new TemplateRegistry(loader);
    await registry.loadAll();

    // Auto-add default template if no templates available
    if (registry.size() === 0) {
      log.info('未找到模板，正在添加默认模板...');
      const addedTemplate = await addDefaultTemplate(log);
      if (addedTemplate) {
        // Directly register the template to avoid reload timing issues
        registry.register(addedTemplate);
      } else {
        log.error('添加默认模板失败');
        process.exit(1);
      }
    }

    // 4. Select template
    let template: Template;

    if (createOptions.template) {
      // Specified template
      const found = registry.get(createOptions.template);
      if (!found) {
        log.error(`模板不存在: ${createOptions.template}`);
        log.info('运行 "forge template list" 查看可用模板');
        process.exit(1);
      }
      template = found;
      log.info(`使用模板: ${template.displayName}`);
    } else if (createOptions.yes) {
      // Auto-select first available template in yes mode
      const templates = registry.getAll();
      if (templates.length === 0) {
        logger.error('没有可用的模板');
        logger.info('运行 "forge template add" 添加模板');
        process.exit(1);
      }
      template = templates[0];
      log.info(`自动选择模板: ${template.displayName}`);
    } else {
      // Interactive selection
      template = await selectTemplate(registry);
      log.info(`选择模板: ${template.displayName}`);
    }

    log.newline();

    // 5. Collect parameters
    const answers = await collectParameters(
      template,
      createOptions,
      registry
    );

    // Update name with collected projectName
    const projectName = answers.projectName || createOptions.name;

    // 6. Generate project
    const generator = new GeneratorEngine({
      force: createOptions.force,
      offline: createOptions.offline,
    });

    const result = await generator.generate(template, {
      ...createOptions,
      name: projectName,
      template: template.name,
      answers,
    });

    // 7. Handle result
    if (!result.success) {
      log.error('项目创建失败');
      if (result.errors) {
        for (const error of result.errors) {
          log.error(`  ${error.message}`);
        }
      }
      process.exit(1);
    }

  } catch (error) {
    // Handle user cancellation (Ctrl+C) gracefully
    if (error && typeof error === 'object' && 'name' in error && error.name === 'ExitPromptError') {
      logger.newline();
      process.exit(0);
    }
    logger.error('命令执行失败:', error);
    process.exit(1);
  }
}

/**
 * Select template
 */
async function selectTemplate(registry: TemplateRegistry): Promise<Template> {
  const templates = registry.getAll();

  if (templates.length === 0) {
    logger.error('没有可用的模板');
    logger.info('运行 "forge template add" 添加模板');
    process.exit(1);
  }

  // Organize by category
  const byCategory = new Map<string, Template[]>();
  for (const template of templates) {
    if (!byCategory.has(template.category)) {
      byCategory.set(template.category, []);
    }
    byCategory.get(template.category)!.push(template);
  }

  // Build choices list
  const choices: any[] = [];
  const Separator = getSeparator();
  for (const [category, items] of byCategory.entries()) {
    choices.push(new Separator(chalk.yellow(`${category}:`)));
    for (const template of items) {
      choices.push({
        name: `${chalk.cyan(template.displayName)} ${chalk.gray(`- ${template.description}`)}`,
        value: template.id,
      });
    }
  }

  const prompt = getPrompt();
  const { templateId } = await prompt([
    {
      type: 'select',
      name: 'templateId',
      message: '选择项目模板:',
      choices,
      pageSize: 15,
    },
  ]);

  const template = registry.get(templateId);
  if (!template) {
    throw new Error(`模板不存在: ${templateId}`);
  }

  return template;
}

/**
 * Collect parameters
 */
async function collectParameters(
  template: Template,
  options: CreateOptions,
  registry: TemplateRegistry
): Promise<Record<string, any>> {
  let projectName = options.name;

  // If no project name provided, prompt for it
  if (!projectName && !options.yes) {
    const prompt = getPrompt();
    const { name } = await prompt([
      {
        type: 'input',
        name: 'name',
        message: '请输入项目名称:',
        default: path.basename(process.cwd()),
        validate: (input: string) => {
          if (!input || input.trim() === '') {
            return '项目名称不能为空';
          }
          if (!/^[a-z0-9-]+$/.test(input)) {
            return '项目名称只能包含小写字母、数字和连字符';
          }
          return true;
        },
      },
    ]);
    projectName = name;
  } else if (!projectName) {
    // Use current directory name as default in yes mode
    projectName = path.basename(process.cwd());
  }

  // 1. Prepare context
  const context = await VariableResolver.createDefaultContext(projectName);

  // 2. If preset specified, use preset
  if (options.preset) {
    return { projectName, ...loadPreset(options.preset) };
  }

  // 3. If yes mode, use defaults
  if (options.yes) {
    return { projectName, ...getDefaults(template, context) };
  }

  // 4. Interactive collection
  const builder = new PromptBuilder();
  const answers = await builder.collect(template.meta, context, {
    defaults: options.answers,
  });

  return { projectName, ...answers };
}

/**
 * Load preset
 */
function loadPreset(presetName: string): Record<string, any> {
  // Load preset from config file
  const { configManager } = require('../../config');
  const config = configManager.loadSync();

  if (!config.presets || !config.presets[presetName]) {
    throw new Error(`预设不存在: ${presetName}`);
  }

  return config.presets[presetName].answers;
}

/**
 * Get defaults
 */
function getDefaults(
  template: Template,
  context: Record<string, any>
): Record<string, any> {
  const defaults: Record<string, any> = {};

  for (const prompt of template.meta.prompts) {
    if (prompt.default !== undefined) {
      // Render default value template
      defaults[prompt.name] = renderDefault(prompt.default, context);
    }
  }

  return defaults;
}

/**
 * Render default value
 */
function renderDefault(
  defaultVal: any,
  context: Record<string, any>
): any {
  if (typeof defaultVal === 'string') {
    let result = defaultVal;
    for (const [key, val] of Object.entries(context)) {
      result = result.split(`{{${key}}}`).join(val);
      result = result.split(`{{ ${key} }}`).join(val);
    }
    return result;
  }

  return defaultVal;
}

/**
 * Add default template for first-time users
 */
async function addDefaultTemplate(log: any): Promise<Template | null> {
  try {
    const { SourceResolver } = await import('../../core/template/source');
    const { configManager } = await import('../../config');
    const path = await import('path');
    const fs = await import('fs-extra');
    const { metaValidator } = await import('../../validators');

    // Read default template config
    const defaultTemplatePath = path.default.resolve(
      __dirname,
      '../../defaults/templates/web-gin-proto.json'
    );

    if (!(await fs.pathExists(defaultTemplatePath))) {
      log.warn('默认模板配置未找到');
      log.info('请运行 "forge template add <url>" 添加模板');
      return null;
    }

    const templateConfig = await fs.readJSON(defaultTemplatePath);

    // Clone from Git
    const resolver = new SourceResolver();
    const result = await resolver.cloneFromGit(
      templateConfig.source.url,
      templateConfig.name
    );

    // Save meta.json to template directory
    const templateDir = path.default.join(
      configManager.getUserTemplatesDir(),
      result.name
    );
    const metaPath = path.default.join(templateDir, 'meta.json');
    await fs.writeJSON(metaPath, templateConfig, { spaces: 2 });

    // Check if template/ subdirectory exists, if not, create it
    const templateSubDir = path.default.join(templateDir, 'template');
    if (!(await fs.pathExists(templateSubDir))) {
      log.debug('创建 template/ 子目录...');
      await fs.ensureDir(templateSubDir);

      // Move all files (except meta.json) into template/ directory
      const files = await fs.readdir(templateDir);
      for (const file of files) {
        if (file === 'meta.json' || file === 'template') continue;
        const srcPath = path.default.join(templateDir, file);
        const destPath = path.default.join(templateSubDir, file);
        await fs.move(srcPath, destPath);
      }
    }

    // Add to config
    await configManager.addTemplate({
      name: result.name,
      source: templateConfig.source.url,
      addedAt: new Date().toISOString(),
    });

    // Build and return template object
    const meta = await metaValidator.validateFile(metaPath);
    const template: Template = {
      id: meta.name,
      name: meta.name,
      displayName: meta.displayName,
      description: meta.description,
      version: meta.version,
      author: meta.author,
      tags: meta.tags,
      category: meta.category,
      priority: meta.priority,
      path: templateDir,
      meta,
      isBuiltin: false,
    };

    log.success(`默认模板 "${result.name}" 添加成功`);
    return template;
  } catch (error) {
    log.warn(`添加默认模板失败: ${error}`);
    log.info('请运行 "forge template add <url>" 添加模板');
    return null;
  }
}
