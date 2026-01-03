import { Command } from 'commander';
import { CLI } from '../constants';
import { HelpHelper } from './utils/help';

/**
 * Create CLI program
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name(CLI.NAME)
    .description(CLI.DESCRIPTION)
    .version(CLI.VERSION, '-v, --version', '输出版本号')
    .helpOption('-h, --help', '显示帮助信息');

  // Global options
  program
    .option('--verbose', '详细输出')
    .option('--silent', '静默模式');

  // Register commands
  registerCommands(program);

  return program;
}

/**
 * Register commands
 */
function registerCommands(program: Command): void {
  // create command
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

  // template command group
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
    .option('-n, --name <name>', '指定模板名称')
    .action(async (source, options) => {
      const { templateAddCommand } = await import('./commands/template');
      await templateAddCommand(source, options.name);
    });

  // template remove
  templateCmd
    .command('remove <name>')
    .description('移除模板')
    .action(async (name) => {
      const { templateRemoveCommand } = await import('./commands/template');
      await templateRemoveCommand(name);
    });

  // template update
  templateCmd
    .command('update <name>')
    .description('更新模板')
    .action(async (name) => {
      const { templateUpdateCommand } = await import('./commands/template');
      await templateUpdateCommand(name);
    });

  // config command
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
 * Export program instance
 */
export const program = createProgram();
