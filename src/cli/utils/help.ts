import chalk from 'chalk';

/**
 * Help helper
 */
export class HelpHelper {
  /**
   * Print welcome message
   */
  static printWelcome(): void {
    console.log();
    console.log(chalk.cyan.bold('╔═════════════════════════════════════════════╗'));
    console.log(chalk.cyan.bold('║') + chalk.white.bold('  Forge - 可扩展的多模板项目脚手架  ') + chalk.cyan.bold('║'));
    console.log(chalk.cyan.bold('╚═════════════════════════════════════════════╝'));
    console.log();
  }

  /**
   * Print template list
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
   * Print template detail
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
   * Print examples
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
