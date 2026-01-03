import path from 'path';
import fs from 'fs-extra';
import { Listr } from 'listr2';
import { Template, GenerateOptions, GenerateResult, GenerateContext, ProjectMeta } from '../../types';
import { logger } from '../../utils';
import { isDirEmpty, pathExists, copyDir } from '../../utils/files';
import { renderTemplate } from '../../utils/template';
import { VariableResolver } from '../template/resolver';
import { ContentReplacer } from './replacer';
import { FileRenamer } from './renamer';
import { FileFilter } from './filter';
import { executeHooks } from '../hooks';
import { runCommands } from './commands';

/**
 * Generator engine configuration
 */
export interface GeneratorConfig {
  force?: boolean;
  offline?: boolean;
}

/**
 * Generator engine
 */
export class GeneratorEngine {
  private replacer: ContentReplacer;
  private renamer: FileRenamer;
  private filter: FileFilter;
  private resolver: VariableResolver;
  private config: GeneratorConfig;

  constructor(config: GeneratorConfig = {}) {
    this.replacer = new ContentReplacer();
    this.renamer = new FileRenamer();
    this.filter = new FileFilter();
    this.resolver = new VariableResolver();
    this.config = config;
  }

  /**
   * Generate project
   */
  async generate(
    template: Template,
    options: GenerateOptions
  ): Promise<GenerateResult> {
    const result: GenerateResult = {
      success: false,
      outputPath: options.name,
      filesCreated: [],
      filesModified: [],
      filesRenamed: [],
      commandsRun: [],
    };

    try {
      // 1. Prepare output path
      const outputPath = options.outputPath || path.join(process.cwd(), options.name);
      result.outputPath = outputPath;

      // 2. Check output directory
      await this.validateOutputDir(outputPath, this.config.force);

      // 3. Resolve variables
      logger.info('解析模板变量...');
      const context = await VariableResolver.createDefaultContext(options.name);
      const variables = await this.resolver.resolve(template.meta, {
        ...context,
        answers: options.answers || {},
      });

      // 4. Create generation context
      const genContext: GenerateContext = {
        template,
        variables,
        answers: options.answers || {},
        outputPath,
        workDir: process.cwd(),
      };

      // 5. Execute task list
      const tasks = await this.createTasks(genContext);
      const listr = new Listr(tasks, {
        renderer: process.stdout.isTTY ? 'default' : 'verbose',
      });

      await listr.run();

      // 6. Execute post-create commands
      if (template.meta.postCreate?.commands) {
        const commands = await runCommands(
          template.meta.postCreate.commands,
          variables,
          outputPath
        );
        result.commandsRun = commands;
      }

      result.success = true;

      // 7. Print success info
      this.printSuccessInfo(template, variables, outputPath);
    } catch (error) {
      result.errors = [error as Error];
      logger.error('生成失败:', error);
    }

    return result;
  }

  /**
   * Validate output directory
   */
  private async validateOutputDir(dir: string, force?: boolean): Promise<void> {
    if (await pathExists(dir)) {
      if (!force) {
        const isEmpty = await isDirEmpty(dir);
        if (!isEmpty) {
          throw new Error(`目录已存在且不为空: ${dir}。使用 --force 强制覆盖。`);
        }
      }
    } else {
      await fs.ensureDir(dir);
    }
  }

  /**
   * Create task list
   */
  private async createTasks(context: GenerateContext): Promise<any[]> {
    const { template, variables, outputPath } = context;
    const templateDir = path.join(template.path, 'template');

    return [
      {
        title: '执行 pre-create 钩子',
        task: async () => {
          await executeHooks(template.meta.hooks?.preCreate, context);
        },
      },
      {
        title: '复制模板文件',
        task: async () => {
          // Filter files - pass the template source directory
          const included = await this.filter.filterFiles(
            template,
            variables,
            context.answers,
            templateDir
          );

          // Copy files
          await copyDir(templateDir, outputPath, {
            overwrite: true,
            filter: (src) => {
              const relativePath = path.relative(templateDir, src);
              return this.filter.shouldInclude(relativePath, included);
            },
          });
        },
      },
      {
        title: '执行内容替换',
        task: async () => {
          const results = await this.replacer.replace(template, variables, outputPath);
          const failed = results.filter((r) => r.status === 'failed');
          if (failed.length > 0) {
            throw new Error(`${failed.length} 个文件替换失败`);
          }
        },
      },
      {
        title: '更新 go.mod 模块声明',
        task: async () => {
          // 确保模块声明被正确更新
          const goModPath = path.join(outputPath, 'go.mod');
          if (await pathExists(goModPath)) {
            let content = await fs.readFile(goModPath, 'utf-8');
            const oldModule = 'github.com/clin211/gin-enterprise-template';
            const newModule = variables.moduleName || variables['moduleName'];

            if (newModule && content.includes(oldModule)) {
              // 使用正则表达式替换 module 声明
              content = content.replace(
                /^module\s+.*$/m,
                `module ${newModule}`
              );
              await fs.writeFile(goModPath, content, 'utf-8');
              logger.debug(`更新 go.mod 模块声明: ${oldModule} -> ${newModule}`);
            }
          }
        },
      },
      {
        title: '执行文件重命名',
        task: async () => {
          const results = await this.renamer.rename(template, variables, outputPath);
          const failed = results.filter((r) => r.status === 'failed');
          if (failed.length > 0) {
            throw new Error(`${failed.length} 个文件重命名失败`);
          }
        },
      },
      {
        title: '执行 post-create 钩子',
        task: async () => {
          await executeHooks(template.meta.hooks?.postCreate, context);
        },
      },
      {
        title: '生成项目元数据',
        task: async () => {
          await this.generateProjectMeta(template, variables, outputPath);
        },
      },
    ];
  }

  /**
   * Generate project metadata file
   */
  private async generateProjectMeta(
    template: Template,
    variables: Record<string, string>,
    outputPath: string
  ): Promise<void> {
    const projectName = variables.projectName || variables['projectName'] || 'unknown';
    const moduleName = variables.moduleName || variables['moduleName'] || projectName;
    const serviceName = variables.SERVICE_NAME || variables['SERVICE_NAME'] || projectName;
    const databaseName = variables.DB_NAME || variables['DB_NAME'];

    const projectMeta: ProjectMeta = {
      $schema: './schemas/project-meta.json',
      name: projectName,
      displayName: projectName,
      description: template.meta.description,
      version: template.meta.version,
      author: template.meta.author,
      moduleName,
      serviceName,
      databaseName,
      createdAt: new Date().toISOString(),
      template: {
        name: template.name,
        version: template.version,
        source: template.meta.source?.url,
      },
    };

    const metaPath = path.join(outputPath, 'meta.json');
    await fs.writeJson(metaPath, projectMeta, { spaces: 2 });
    logger.debug(`项目元数据已生成: ${metaPath}`);
  }

  /**
   * Print success info
   */
  private printSuccessInfo(
    template: Template,
    variables: Record<string, string>,
    outputPath: string
  ): void {
    logger.newline();
    logger.success('项目创建成功！');
    logger.newline();

    if (template.meta.postCreate?.messages) {
      for (const message of template.meta.postCreate.messages) {
        const rendered = renderTemplate(message, variables);
        logger.info('  ' + rendered);
      }
    } else {
      logger.info(`  项目路径: ${outputPath}`);
      logger.info(`  进入目录: cd ${variables.projectName}`);
      logger.newline();
    }
  }
}

/**
 * Create generator engine
 */
export function createGenerator(config?: GeneratorConfig): GeneratorEngine {
  return new GeneratorEngine(config);
}
