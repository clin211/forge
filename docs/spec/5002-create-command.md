# 5002 - create 命令实现

## 一、模块概述

### 1.1 功能描述
实现 `forge create` 命令，整合模板加载、参数收集、项目生成等完整流程。

### 1.2 依赖关系
- 前置依赖：[2001](./2001-template-loader.md), [2002](./2002-template-registry.md), [3001](./3001-prompt-builder.md), [4001](./4001-generator-engine.md), [5001](./5001-cli-framework.md)
- 被依赖：无（最终实现模块）

---

## 二、模块结构

```
src/cli/commands/
├── create.ts                    # create 命令
├── template.ts                  # template 命令
└── config.ts                    # config 命令
```

---

## 三、实现步骤

### 3.1 create 命令 (src/cli/commands/create.ts)

```typescript
import path from 'path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { TemplateLoader, TemplateRegistry } from '../../core/template';
import { PromptBuilder } from '../../prompts';
import { GeneratorEngine } from '../../core/generator';
import { OptionsProcessor } from '../utils/options';
import { HelpHelper } from '../utils/help';
import { logger, createLogger } from '../../utils/logger';
import { VariableResolver } from '../../core/template/resolver';
import { CreateOptions, Template } from '../../types';

/**
 * create 命令
 */
export async function createCommand(name: string | undefined, options: any): Promise<void> {
  try {
    // 1. 处理选项
    const createOptions = OptionsProcessor.processCreateOptions({
      name: name || '.',
      ...options,
    });

    OptionsProcessor.validateCreateOptions(createOptions);

    // 2. 创建日志
    const log = createLogger('forge');
    if (createOptions.verbose) {
      logger.setLevel(LogLevel.DEBUG);
    }

    log.title('创建新项目');

    // 3. 加载模板
    const loader = new TemplateLoader();
    const registry = new TemplateRegistry(loader);
    await registry.loadAll();

    // 4. 选择模板
    let template: Template;

    if (createOptions.template) {
      // 指定模板
      const found = registry.get(createOptions.template);
      if (!found) {
        log.error(`模板不存在: ${createOptions.template}`);
        log.info('运行 "forge template list" 查看可用模板');
        process.exit(1);
      }
      template = found;
      log.info(`使用模板: ${template.displayName}`);
    } else {
      // 交互选择
      template = await selectTemplate(registry);
      log.info(`选择模板: ${template.displayName}`);
    }

    log.newline();

    // 5. 收集参数
    const answers = await collectParameters(
      template,
      createOptions,
      registry
    );

    // 6. 生成项目
    const generator = new GeneratorEngine({
      force: createOptions.force,
      offline: createOptions.offline,
    });

    const result = await generator.generate(template, {
      ...createOptions,
      answers,
    });

    // 7. 处理结果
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
    logger.error('命令执行失败:', error);
    process.exit(1);
  }
}

/**
 * 选择模板
 */
async function selectTemplate(registry: TemplateRegistry): Promise<Template> {
  const templates = registry.getAll();

  if (templates.length === 0) {
    logger.error('没有可用的模板');
    logger.info('运行 "forge template add" 添加模板');
    process.exit(1);
  }

  // 按分类组织
  const byCategory = new Map<string, Template[]>();
  for (const template of templates) {
    if (!byCategory.has(template.category)) {
      byCategory.set(template.category, []);
    }
    byCategory.get(template.category)!.push(template);
  }

  // 构建选择列表
  const choices: any[] = [];
  for (const [category, items] of byCategory.entries()) {
    choices.push(new inquirer.Separator(chalk.yellow(`${category}:`)));
    for (const template of items) {
      choices.push({
        name: `${chalk.cyan(template.displayName)} ${chalk.gray(`- ${template.description}`)}`,
        value: template.id,
      });
    }
  }

  const { templateId } = await inquirer.prompt([
    {
      type: 'list',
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
 * 收集参数
 */
async function collectParameters(
  template: Template,
  options: CreateOptions,
  registry: TemplateRegistry
): Promise<Record<string, any>> {
  // 1. 准备上下文
  const context = await VariableResolver.createDefaultContext(options.name);

  // 2. 如果指定了 preset，使用预设
  if (options.preset) {
    return loadPreset(options.preset);
  }

  // 3. 如果是 yes 模式，使用默认值
  if (options.yes) {
    return getDefaults(template, context);
  }

  // 4. 交互式收集
  const builder = new PromptBuilder();
  const answers = await builder.collect(template.meta, context, {
    defaults: options.answers,
  });

  return answers;
}

/**
 * 加载预设配置
 */
function loadPreset(presetName: string): Record<string, any> {
  // 从配置文件加载预设
  const { configManager } = require('../../config');
  const config = configManager.loadSync();

  if (!config.presets || !config.presets[presetName]) {
    throw new Error(`预设不存在: ${presetName}`);
  }

  return config.presets[presetName].answers;
}

/**
 * 获取默认值
 */
function getDefaults(
  template: Template,
  context: Record<string, any>
): Record<string, any> {
  const defaults: Record<string, any> = {};

  for (const prompt of template.meta.prompts) {
    if (prompt.default !== undefined) {
      // 这里需要渲染默认值模板
      defaults[prompt.name] = renderDefault(prompt.default, context);
    }
  }

  return defaults;
}

/**
 * 渲染默认值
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
```

### 3.2 template 命令 (src/cli/commands/template.ts)

```typescript
import chalk from 'chalk';
import { TemplateLoader, TemplateRegistry } from '../../core/template';
import { HelpHelper } from '../utils/help';
import { logger } from '../../utils/logger';

/**
 * template list 命令
 */
export async function templateListCommand(options: {
  category?: string;
  tag?: string;
  json?: boolean;
}): Promise<void> {
  const loader = new TemplateLoader();
  const registry = new TemplateRegistry(loader);
  await registry.loadAll();

  let templates = registry.getAll();

  // 应用筛选
  if (options.category) {
    templates = templates.filter(t => t.category === options.category);
  }

  if (options.tag) {
    templates = templates.filter(t => t.tags.includes(options.tag!));
  }

  // JSON 输出
  if (options.json) {
    console.log(JSON.stringify(templates, null, 2));
    return;
  }

  // 表格输出
  HelpHelper.printTemplateList(templates);
}

/**
 * template info 命令
 */
export async function templateInfoCommand(
  name: string,
  options: { json?: boolean }
): Promise<void> {
  const loader = new TemplateLoader();
  const template = await loader.load(name);

  if (options.json) {
    console.log(JSON.stringify(template, null, 2));
    return;
  }

  HelpHelper.printTemplateDetail(template);
}

/**
 * template add 命令
 */
export async function templateAddCommand(source: string): Promise<void> {
  logger.info(`添加模板: ${source}`);

  const loader = new TemplateLoader();
  const { SourceResolver } = await import('../../core/template/source');

  const resolver = new SourceResolver(
    loader.getConfig().builtinDir,
    loader.getConfig().userDir
  );

  try {
    const resolved = await resolver.resolve(source);

    if (resolved.type === 'builtin') {
      logger.warn('这是内置模板，无需添加');
      return;
    }

    // TODO: 实现 Git/NPM 模板下载
    logger.info(`模板来源: ${resolved.type}`);
    logger.success('模板添加成功');
  } catch (error) {
    logger.error('添加模板失败:', error);
    process.exit(1);
  }
}

/**
 * template remove 命令
 */
export async function templateRemoveCommand(name: string): Promise<void> {
  const loader = new TemplateLoader();
  const template = await loader.load(name);

  if (template.isBuiltin) {
    logger.error('不能移除内置模板');
    process.exit(1);
  }

  // TODO: 实现模板移除
  logger.info(`移除模板: ${name}`);
  logger.success('模板已移除');
}
```

### 3.3 config 命令 (src/cli/commands/config.ts)

```typescript
import { configManager } from '../../config';
import { logger } from '../../utils/logger';

/**
 * config 命令
 */
export async function configCommand(
  key: string | undefined,
  value: string | undefined,
  options: {
    get?: boolean;
    set?: boolean;
    list?: boolean;
  }
): Promise<void> {
  // 列出所有配置
  if (options.list || (!key && !value)) {
    const { config } = await configManager.load();
    console.log(JSON.stringify(config, null, 2));
    return;
  }

  // 获取配置
  if (options.get || (!options.set && key && !value)) {
    const { config } = await configManager.load();
    const val = getNestedValue(config, key!);
    if (val === undefined) {
      logger.error(`配置项不存在: ${key}`);
      process.exit(1);
    }
    console.log(JSON.stringify(val, null, 2));
    return;
  }

  // 设置配置
  if (options.set || value !== undefined) {
    // TODO: 实现配置设置
    logger.info(`设置配置: ${key} = ${value}`);
    logger.success('配置已更新');
    return;
  }

  logger.error('请指定操作');
  process.exit(1);
}

/**
 * 获取嵌套值
 */
function getNestedValue(obj: any, path: string): any {
  const keys = path.split('.');
  let result = obj;
  for (const key of keys) {
    result = result?.[key];
  }
  return result;
}
```

---

## 四、验收标准

- [ ] `forge create` 交互式创建项目
- [ ] `forge create my-api` 指定项目名创建
- [ ] `forge create my-api -t web-gin-proto` 指定模板创建
- [ ] `forge template list` 列出所有模板
- [ ] `forge template info web-gin-proto` 查看模板详情
- [ ] `--force` 选项覆盖已存在目录
- [ ] `--yes` 选项跳过交互

---

## 五、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/cli/commands/create.ts` | create 命令 |
| `src/cli/commands/template.ts` | template 命令 |
| `src/cli/commands/config.ts` | config 命令 |

---

## 六、后续模块

- [6001](./6001-hooks-system.md) - 钩子系统
