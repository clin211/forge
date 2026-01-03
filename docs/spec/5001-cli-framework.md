# 5001 - CLI 框架

## 一、模块概述

### 1.1 功能描述
基于 Commander.js 构建 CLI 框架，定义命令结构和参数解析，提供统一的命令接口。

### 1.2 依赖关系
- 前置依赖：[1001](./1001-project-init.md), [1002](./1002-type-definitions.md)
- 被依赖：5002 create 命令, 5003 template 命令

---

## 二、模块结构

```
src/cli/
├── index.ts                     # CLI 导出
├── program.ts                   # CLI 程序
├── commands/
│   ├── index.ts                 # 命令导出
│   ├── create.ts                # create 命令
│   └── template.ts              # template 命令
└── utils/
    ├── options.ts               # 选项处理
    └── help.ts                  # 帮助信息
```

---

## 三、实现步骤

### 3.1 选项处理工具 (src/cli/utils/options.ts)

```typescript
import { CreateOptions, CliOptions } from '../../types';

/**
 * 选项处理工具
 */
export class OptionsProcessor {
  /**
   * 处理创建选项
   */
  static processCreateOptions(args: Record<string, any>): CreateOptions {
    const options: CreateOptions = {
      name: args.name || '.',
      template: args.template,
      preset: args.preset,
      force: args.force || false,
      offline: args.offline || false,
      yes: args.yes || false,
      verbose: args.verbose || false,
    };

    // 从参数中提取其他选项作为 answers
    for (const [key, value] of Object.entries(args)) {
      if (key.startsWith('enable-') || key.startsWith('with-') || key.startsWith('without-')) {
        if (!options.answers) {
          options.answers = {};
        }
        const promptKey = key.replace(/^(enable|with|without)-/, '');
        options.answers[promptKey] = value;
      }
    }

    return options;
  }

  /**
   * 验证创建选项
   */
  static validateCreateOptions(options: CreateOptions): void {
    if (!options.name || options.name.trim() === '') {
      throw new Error('项目名称不能为空');
    }

    // 验证项目名称格式
    if (!/^[a-z0-9-]+$/.test(options.name)) {
      throw new Error('项目名称只能包含小写字母、数字和连字符');
    }
  }

  /**
   * 合并默认选项
   */
  static withDefaults(options: Partial<CreateOptions>): CreateOptions {
    return {
      force: false,
      offline: false,
      yes: false,
      verbose: false,
      ...options,
    };
  }
}
```

### 3.2 帮助信息工具 (src/cli/utils/help.ts)

```typescript
import chalk from 'chalk';

/**
 * 帮助信息工具
 */
export class HelpHelper {
  /**
   * 打印欢迎信息
   */
  static printWelcome(): void {
    console.log();
    console.log(chalk.cyan.bold('╔═════════════════════════════════════════════╗'));
    console.log(chalk.cyan.bold('║') + chalk.white.bold('  Forge - 可扩展的多模板项目脚手架  ') + chalk.cyan.bold('║'));
    console.log(chalk.cyan.bold('╚═════════════════════════════════════════════╝'));
    console.log();
  }

  /**
   * 打印模板列表
   */
  static printTemplateList(templates: Array<{
    name: string;
    displayName: string;
    description: string;
    category: string;
  }>): void {
    console.log(chalk.bold('可用模板:'));
    console.log();

    const byCategory = new Map<string, any[]>();
    for (const template of templates) {
      if (!byCategory.has(template.category)) {
        byCategory.set(template.category, []);
      }
      byCategory.get(template.category)!.push(template);
    }

    for (const [category, items] of byCategory.entries()) {
      console.log(chalk.yellow(`${category}:`));
      for (const item of items) {
        console.log(`  ${chalk.cyan(item.name)} - ${chalk.gray(item.description)}`);
      }
      console.log();
    }
  }

  /**
   * 打印模板详情
   */
  static printTemplateDetail(template: any): void {
    console.log();
    console.log(chalk.bold('模板详情:'));
    console.log();
    console.log(`${chalk.white('名称:')} ${template.displayName}`);
    console.log(`${chalk.white('ID:')} ${template.name}`);
    console.log(`${chalk.white('描述:')} ${template.description}`);
    console.log(`${chalk.white('版本:')} ${template.version}`);
    console.log(`${chalk.white('作者:')} ${template.author}`);
    console.log(`${chalk.white('分类:')} ${template.category}`);
    console.log(`${chalk.white('标签:')} ${template.tags.join(', ')}`);
    console.log();
  }

  /**
   * 打印示例
   */
  static printExamples(): void {
    console.log(chalk.bold('示例:'));
    console.log();
    console.log(chalk.gray('  # 交互式创建'));
    console.log(`  ${chalk.cyan('forge create')}`);
    console.log();
    console.log(chalk.gray('  # 指定项目名'));
    console.log(`  ${chalk.cyan('forge create my-api')}`);
    console.log();
    console.log(chalk.gray('  # 使用指定模板'));
    console.log(`  ${chalk.cyan('forge create my-api --template web-gin-proto')}`);
    console.log();
    console.log(chalk.gray('  # 查看可用模板'));
    console.log(`  ${chalk.cyan('forge template list')}`);
    console.log();
  }
}
```

### 3.3 CLI 程序 (src/cli/program.ts)

```typescript
import { Command } from 'commander';
import { CLI } from '../constants';
import { HelpHelper } from './utils/help';

/**
 * 创建 CLI 程序
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name(CLI.NAME)
    .description(CLI.DESCRIPTION)
    .version(CLI.VERSION, '-v, --version', '输出版本号')
    .helpOption('-h, --help', '显示帮助信息');

  // 全局选项
  program
    .option('--verbose', '详细输出')
    .option('--silent', '静默模式');

  // 注册命令
  registerCommands(program);

  return program;
}

/**
 * 注册命令
 */
function registerCommands(program: Command): void {
  // create 命令
  program
    .command('create [name]')
    .description('创建新项目')
    .option('-t, --template <template>', '使用指定模板')
    .option('-p, --preset <preset>', '使用预设配置')
    .option('-o, --output <path>', '输出目录')
    .option('-f, --force', '强制覆盖已存在的目录')
    .option('--offline', '离线模式（不更新模板）')
    .option('-y, --yes', '使用默认值跳过交互')
    .option('--enable-<feature>', '启用指定功能')
    .option('--without-<feature>', '禁用指定功能')
    .action(async (name, options) => {
      const { createCommand } = await import('./commands/create');
      await createCommand(name, options);
    });

  // template 命令组
  const templateCmd = program
    .command('template')
    .description('模板管理命令');

  // template list
  templateCmd
    .command('list')
    .description('列出可用模板')
    .option('-c, --category <category>', '按分类筛选')
    .option('-t, --tag <tag>', '按标签筛选')
    .option('--json', '以 JSON 格式输出')
    .action(async (options) => {
      const { templateListCommand } = await import('./commands/template');
      await templateListCommand(options);
    });

  // template info
  templateCmd
    .command('info <name>')
    .description('查看模板详情')
    .option('--json', '以 JSON 格式输出')
    .action(async (name, options) => {
      const { templateInfoCommand } = await import('./commands/template');
      await templateInfoCommand(name, options);
    });

  // template add
  templateCmd
    .command('add <url|path>')
    .description('添加新模板')
    .action(async (source) => {
      const { templateAddCommand } = await import('./commands/template');
      await templateAddCommand(source);
    });

  // template remove
  templateCmd
    .command('remove <name>')
    .description('移除模板')
    .action(async (name) => {
      const { templateRemoveCommand } = await import('./commands/template');
      await templateRemoveCommand(name);
    });

  // config 命令
  program
    .command('config [key] [value]')
    .description('管理配置')
    .option('--get', '获取配置值')
    .option('--set', '设置配置值')
    .option('--list', '列出所有配置')
    .action(async (key, value, options) => {
      const { configCommand } = await import('./commands/config');
      await configCommand(key, value, options);
    });
}

/**
 * 导出程序实例
 */
export const program = createProgram();
```

### 3.4 CLI 导出 (src/cli/index.ts)

```typescript
export * from './program';
export * from './utils/options';
export * from './utils/help';

// 便捷导出
export { createProgram, program } from './program';
export { OptionsProcessor } from './utils/options';
export { HelpHelper } from './utils/help';
```

---

## 四、验收标准

- [ ] `forge --help` 显示帮助信息
- [ ] `forge --version` 显示版本号
- [ ] 所有命令正确注册
- [ ] 选项正确解析
- [ ] 错误处理正常

---

## 五、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/cli/index.ts` | CLI 导出 |
| `src/cli/program.ts` | CLI 程序 |
| `src/cli/utils/options.ts` | 选项处理 |
| `src/cli/utils/help.ts` | 帮助信息 |

---

## 六、后续模块

- [5002](./5002-create-command.md) - create 命令实现
- [5003](./5003-template-command.md) - template 命令实现
