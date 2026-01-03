# 4001 - 生成引擎

## 一、模块概述

### 1.1 功能描述
生成引擎是 Forge 的核心，负责将模板转换为最终项目。包括文件复制、内容替换、文件重命名、条件文件过滤等功能。

### 1.2 依赖关系
- 前置依赖：[1002](./1002-type-definitions.md), [1004](./1004-utils.md), [2003](./2003-variable-resolver.md)
- 被依赖：5002 create 命令

---

## 二、模块结构

```
src/core/generator/
├── index.ts                     # 生成器导出
├── engine.ts                    # 生成引擎核心
├── replacer.ts                  # 内容替换器
├── renamer.ts                   # 文件重命名器
└── filter.ts                    # 文件过滤器
```

---

## 三、实现步骤

### 3.1 内容替换器 (src/core/generator/replacer.ts)

```typescript
import path from 'path';
import fs from 'fs-extra';
import { Template, ReplacementRule } from '../../types';
import { logger } from '../../utils';
import { globFiles } from '../../utils/files';

/**
 * 替换结果
 */
export interface ReplaceResult {
  file: string;
  replacements: number;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
}

/**
 * 内容替换器
 */
export class ContentReplacer {
  /**
   * 执行所有替换规则
   */
  async replace(
    template: Template,
    variables: Record<string, string>,
    targetDir: string
  ): Promise<ReplaceResult[]> {
    const results: ReplaceResult[] = [];

    for (const rule of template.meta.replacements) {
      const ruleResults = await this.applyRule(rule, variables, targetDir, template.path);
      results.push(...ruleResults);
    }

    return results;
  }

  /**
   * 应用单个替换规则
   */
  private async applyRule(
    rule: ReplacementRule,
    variables: Record<string, string>,
    targetDir: string,
    templateDir: string
  ): Promise<ReplaceResult[]> {
    // 查找匹配的文件
    const pattern = path.join(targetDir, rule.pattern);
    const files = await globFiles(rule.pattern, { cwd: targetDir });

    const results: ReplaceResult[] = [];

    for (const file of files) {
      const result = await this.replaceFile(
        path.join(targetDir, file),
        rule.rules,
        variables,
        rule.useRegex
      );
      results.push(result);
    }

    return results;
  }

  /**
   * 替换单个文件
   */
  private async replaceFile(
    filePath: string,
    rules: any[],
    variables: Record<string, string>,
    useRegex: boolean = false
  ): Promise<ReplaceResult> {
    try {
      let content = await fs.readFile(filePath, 'utf-8');
      let replaced = 0;

      for (const rule of rules) {
        const from = this.renderValue(rule.from, variables);
        const to = this.renderValue(rule.to, variables);
        const ruleUseRegex = rule.useRegex ?? useRegex;

        if (ruleUseRegex) {
          const flags = rule.flags || 'g';
          const regex = new RegExp(from, flags);
          const matches = content.match(regex);
          if (matches) {
            replaced += matches.length;
          }
          content = content.replace(regex, to);
        } else {
          const count = (content.match(new RegExp(this.escapeRegex(from), 'g')) || []).length;
          replaced += count;
          content = content.split(from).join(to);
        }
      }

      if (replaced > 0) {
        await fs.writeFile(filePath, content, 'utf-8');
        logger.debug(`替换 ${replaced} 处: ${filePath}`);
      }

      return {
        file: filePath,
        replacements: replaced,
        status: 'success',
      };
    } catch (error) {
      return {
        file: filePath,
        replacements: 0,
        status: 'failed',
        error: error as Error,
      };
    }
  }

  /**
   * 渲染值（替换变量）
   */
  private renderValue(value: string, variables: Record<string, string>): string {
    let result = value;

    for (const [key, val] of Object.entries(variables)) {
      result = result.split(`{{${key}}}`).join(val);
      result = result.split(`{{ ${key} }}`).join(val);
    }

    return result;
  }

  /**
   * 转义正则表达式特殊字符
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
```

### 3.2 文件重命名器 (src/core/generator/renamer.ts)

```typescript
import path from 'path';
import fs from 'fs-extra';
import { Template } from '../../types';
import { logger } from '../../utils';

/**
 * 重命名结果
 */
export interface RenameResult {
  from: string;
  to: string;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
}

/**
 * 文件重命名器
 */
export class FileRenamer {
  /**
   * 执行所有重命名规则
   */
  async rename(
    template: Template,
    variables: Record<string, string>,
    targetDir: string
  ): Promise<RenameResult[]> {
    const results: RenameResult[] = [];

    for (const rule of template.meta.renames || []) {
      const result = await this.applyRule(rule, variables, targetDir);
      if (result) {
        results.push(result);
      }
    }

    return results;
  }

  /**
   * 应用单个重命名规则
   */
  private async applyRule(
    rule: { from: string; to: string },
    variables: Record<string, string>,
    targetDir: string
  ): Promise<RenameResult | null> {
    const fromPath = path.join(targetDir, rule.from);
    const toPath = path.join(targetDir, this.renderValue(rule.to, variables));

    // 检查源文件是否存在
    if (!(await fs.pathExists(fromPath))) {
      logger.debug(`跳过不存在的文件: ${fromPath}`);
      return {
        from: fromPath,
        to: toPath,
        status: 'skipped',
      };
    }

    // 检查目标是否已存在
    if (await fs.pathExists(toPath)) {
      logger.debug(`目标已存在，跳过: ${toPath}`);
      return {
        from: fromPath,
        to: toPath,
        status: 'skipped',
      };
    }

    try {
      await fs.move(fromPath, toPath);
      logger.debug(`重命名: ${rule.from} -> ${path.basename(toPath)}`);
      return {
        from: fromPath,
        to: toPath,
        status: 'success',
      };
    } catch (error) {
      return {
        from: fromPath,
        to: toPath,
        status: 'failed',
        error: error as Error,
      };
    }
  }

  /**
   * 渲染值（替换变量）
   */
  private renderValue(value: string, variables: Record<string, string>): string {
    let result = value;

    for (const [key, val] of Object.entries(variables)) {
      result = result.split(`{{${key}}}`).join(val);
      result = result.split(`{{ ${key} }}`).join(val);
    }

    return result;
  }
}
```

### 3.3 文件过滤器 (src/core/generator/filter.ts)

```typescript
import path from 'path';
import { Template, ConditionalFileRule } from '../../types';
import { globFiles } from '../../utils/files';
import { evaluator } from '../../prompts/evaluators';

/**
 * 文件过滤器
 */
export class FileFilter {
  /**
   * 过滤应该包含的文件
   */
  async filterFiles(
    template: Template,
    variables: Record<string, string>,
    answers: Record<string, any>,
    templateDir: string
  ): Promise<Set<string>> {
    const included = new Set<string>();

    // 如果没有条件规则，包含所有文件
    if (!template.meta.conditionalFiles || template.meta.conditionalFiles.length === 0) {
      const allFiles = await globFiles('**/*', {
        cwd: path.join(templateDir, 'template'),
        dot: true,
        nodir: true,
      });
      for (const file of allFiles) {
        included.add(file);
      }
      return included;
    }

    // 应用条件规则
    for (const rule of template.meta.conditionalFiles) {
      const shouldInclude = this.evaluateCondition(rule.condition, answers);
      if (shouldInclude) {
        for (const pattern of rule.files) {
          const matches = await globFiles(pattern, {
            cwd: path.join(templateDir, 'template'),
            nodir: true,
          });
          for (const file of matches) {
            included.add(file);
          }
        }
      }
    }

    // 添加基础文件（不在任何条件规则中的）
    await this.addBaseFiles(templateDir, included);

    return included;
  }

  /**
   * 评估条件
   */
  private evaluateCondition(condition: string, answers: Record<string, any>): boolean {
    return evaluator.evaluate(condition, answers);
  }

  /**
   * 添加基础文件
   */
  private async addBaseFiles(templateDir: string, included: Set<string>): Promise<void> {
    const allFiles = await globFiles('**/*', {
      cwd: path.join(templateDir, 'template'),
      dot: true,
      nodir: true,
    });

    const conditionalPatterns = new Set<string>();

    // 收集所有条件模式
    // (在实际实现中需要从 template.meta 获取)

    // 添加未被条件规则覆盖的文件
    for (const file of allFiles) {
      if (!included.has(file)) {
        included.add(file);
      }
    }
  }

  /**
   * 检查文件是否应该被包含
   */
  shouldInclude(file: string, included: Set<string>): boolean {
    return included.has(file);
  }
}
```

### 3.4 生成引擎 (src/core/generator/engine.ts)

```typescript
import path from 'path';
import fs from 'fs-extra';
import { Listr } from 'listr2';
import { Template, GenerateOptions, GenerateResult, GenerateContext } from '../../types';
import { logger } from '../../utils';
import { isDirEmpty, pathExists, copyDir } from '../../utils/files';
import { VariableResolver } from '../template/resolver';
import { ContentReplacer } from './replacer';
import { FileRenamer } from './renamer';
import { FileFilter } from './filter';
import { executeHooks } from '../hooks';

/**
 * 生成引擎配置
 */
export interface GeneratorConfig {
  force?: boolean;
  offline?: boolean;
}

/**
 * 生成引擎
 */
export class GeneratorEngine {
  private replacer: ContentReplacer;
  private renamer: FileRenamer;
  private filter: FileFilter;
  private resolver: VariableResolver;

  constructor(config: GeneratorConfig = {}) {
    this.replacer = new ContentReplacer();
    this.renamer = new FileRenamer();
    this.filter = new FileFilter();
    this.resolver = new VariableResolver();
  }

  /**
   * 生成项目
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
      // 1. 准备输出路径
      const outputPath = options.outputPath || path.join(process.cwd(), options.name);
      result.outputPath = outputPath;

      // 2. 检查输出目录
      await this.validateOutputDir(outputPath, options.force);

      // 3. 解析变量
      logger.info('解析模板变量...');
      const context = await VariableResolver.createDefaultContext(options.name);
      const variables = await this.resolver.resolve(template.meta, {
        ...context,
        answers: options.answers || {},
      });

      // 4. 创建生成上下文
      const genContext: GenerateContext = {
        template,
        variables,
        answers: options.answers || {},
        outputPath,
      };

      // 5. 执行任务列表
      const tasks = await this.createTasks(genContext);
      const listr = new Listr(tasks, {
        renderer: process.stdout.isTTY ? 'default' : 'verbose',
      });

      await listr.run();

      // 6. 执行 post-create 命令
      if (template.meta.postCreate?.commands) {
        const { runCommands } = await import('./commands');
        const commands = await runCommands(
          template.meta.postCreate.commands,
          variables,
          outputPath
        );
        result.commandsRun = commands;
      }

      result.success = true;

      // 7. 打印成功信息
      this.printSuccessInfo(template, variables, outputPath);

    } catch (error) {
      result.errors = [error as Error];
      logger.error('生成失败:', error);
    }

    return result;
  }

  /**
   * 验证输出目录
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
   * 创建任务列表
   */
  private async createTasks(
    context: GenerateContext
  ): Promise<any[]> {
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
          // 过滤文件
          const included = await this.filter.filterFiles(
            template,
            variables,
            context.answers,
            template.path
          );

          // 复制文件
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
          const failed = results.filter(r => r.status === 'failed');
          if (failed.length > 0) {
            throw new Error(`${failed.length} 个文件替换失败`);
          }
        },
      },
      {
        title: '执行文件重命名',
        task: async () => {
          const results = await this.renamer.rename(template, variables, outputPath);
          const failed = results.filter(r => r.status === 'failed');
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
    ];
  }

  /**
   * 打印成功信息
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
        const rendered = this.renderTemplate(message, variables);
        logger.info('  ' + rendered);
      }
    } else {
      logger.info(`  项目路径: ${outputPath}`);
      logger.info(`  进入目录: cd ${variables.projectName}`);
      logger.newline();
    }
  }

  /**
   * 渲染模板
   */
  private renderTemplate(str: string, variables: Record<string, string>): string {
    let result = str;
    for (const [key, val] of Object.entries(variables)) {
      result = result.split(`{{${key}}}`).join(val);
      result = result.split(`{{ ${key} }}`).join(val);
    }
    return result;
  }
}

/**
 * 创建生成引擎
 */
export function createGenerator(config?: GeneratorConfig): GeneratorEngine {
  return new GeneratorEngine(config);
}
```

### 3.5 命令执行器 (src/core/generator/commands.ts)

```typescript
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);

/**
 * 运行命令
 */
export async function runCommands(
  commands: string[],
  variables: Record<string, string>,
  cwd: string
): Promise<string[]> {
  const results: string[] = [];

  for (const cmd of commands) {
    const rendered = renderCommand(cmd, variables);
    await runCommand(rendered, cwd);
    results.push(rendered);
  }

  return results;
}

/**
 * 渲染命令
 */
function renderCommand(cmd: string, variables: Record<string, string>): string {
  let result = cmd;
  for (const [key, val] of Object.entries(variables)) {
    result = result.split(`{{${key}}}`).join(val);
    result = result.split(`{{ ${key} }}`).join(val);
  }
  return result;
}

/**
 * 运行单个命令
 */
async function runCommand(cmd: string, cwd: string): Promise<void> {
  try {
    await execAsync(cmd, { cwd });
  } catch (error) {
    // 命令失败不抛出错误，只记录
    console.warn(`命令执行失败: ${cmd}`);
  }
}
```

### 3.6 生成器导出 (src/core/generator/index.ts)

```typescript
export * from './engine';
export * from './replacer';
export * from './renamer';
export * from './filter';

// 便捷导出
export {
  GeneratorEngine,
  createGenerator,
  GeneratorConfig,
} from './engine';
export {
  ContentReplacer,
  ReplaceResult,
} from './replacer';
export {
  FileRenamer,
  RenameResult,
} from './renamer';
export {
  FileFilter,
} from './filter';
```

---

## 四、验收标准

- [ ] 可以正确复制模板文件
- [ ] 内容替换正确执行
- [ ] 文件重命名正确执行
- [ ] 条件文件过滤正常
- [ ] 钩子正确执行
- [ ] post-create 命令正确执行
- [ ] 进度展示清晰

---

## 五、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/core/generator/index.ts` | 生成器导出 |
| `src/core/generator/engine.ts` | 生成引擎 |
| `src/core/generator/replacer.ts` | 内容替换器 |
| `src/core/generator/renamer.ts` | 文件重命名器 |
| `src/core/generator/filter.ts` | 文件过滤器 |
| `src/core/generator/commands.ts` | 命令执行器 |

---

## 六、后续模块

- [5001](./5001-cli-framework.md) - CLI 框架
- [5002](./5002-create-command.md) - create 命令
