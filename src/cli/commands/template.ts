import { TemplateLoader } from '../../core/template';
import { SourceResolver } from '../../core/template/source';
import { configManager, TemplateEntry } from '../../config';
import { logger } from '../../utils/logger';
import { Template } from '../../types';

/**
 * template list command
 * Lists all available templates
 */
export async function templateListCommand(options: {
  category?: string;
  tag?: string;
  json?: boolean;
}): Promise<void> {
  const loader = new TemplateLoader();
  const templates = await loader.loadAll();

  // Also get config entries for additional info
  const configEntries = await configManager.getAllTemplates();
  const entryMap = new Map(configEntries.map(e => [e.name, e]));

  let filteredTemplates = templates;

  // Apply filters
  if (options.category) {
    filteredTemplates = filteredTemplates.filter(t => t.category === options.category);
  }

  if (options.tag) {
    filteredTemplates = filteredTemplates.filter(t => t.tags.includes(options.tag!));
  }

  // JSON output
  if (options.json) {
    const output = filteredTemplates.map(t => {
      const entry = entryMap.get(t.name);
      return {
        ...t,
        source: entry?.source,
        addedAt: entry?.addedAt,
      };
    });
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  // Table output
  if (filteredTemplates.length === 0) {
    logger.info('没有找到模板');
    logger.info('使用 "forge template add <url>" 添加模板');
    return;
  }

  logger.newline();
  logger.info('可用模板:');
  logger.newline();

  // Group by category
  const byCategory = new Map<string, Template[]>();
  for (const template of filteredTemplates) {
    if (!byCategory.has(template.category)) {
      byCategory.set(template.category, []);
    }
    byCategory.get(template.category)!.push(template);
  }

  for (const [category, items] of byCategory.entries()) {
    logger.info(`${category}:`);
    for (const template of items) {
      const entry = entryMap.get(template.name);
      const source = entry?.source || 'unknown';
      logger.info(`  ${logger.colors.cyan(template.name)} - ${template.description}`);
      logger.info(`    来源: ${source}`);
    }
    logger.newline();
  }
}

/**
 * template info command
 * Shows detailed information about a template
 */
export async function templateInfoCommand(
  name: string,
  options: { json?: boolean }
): Promise<void> {
  const loader = new TemplateLoader();
  const template = await loader.load(name);

  // Get config entry
  const entry = await configManager.getTemplate(name);

  if (options.json) {
    console.log(JSON.stringify({
      ...template,
      source: entry?.source,
      addedAt: entry?.addedAt,
    }, null, 2));
    return;
  }

  logger.newline();
  logger.info(`${logger.colors.cyan(template.displayName)} (${template.name})`);
  logger.newline();
  logger.info(`描述: ${template.description}`);
  logger.info(`版本: ${template.version}`);
  logger.info(`作者: ${template.author}`);
  logger.info(`分类: ${template.category}`);
  logger.info(`标签: ${template.tags.join(', ')}`);
  logger.info(`路径: ${template.path}`);
  if (entry) {
    logger.info(`来源: ${entry.source}`);
    logger.info(`添加时间: ${entry.addedAt}`);
  }
  logger.newline();
}

/**
 * template add command
 * Adds a template from Git URL or local path
 */
export async function templateAddCommand(source: string, name?: string): Promise<void> {
  logger.info(`添加模板: ${source}`);

  const resolver = new SourceResolver();

  try {
    // Check if it's a Git URL
    const resolved = await resolver.resolve(source);

    if (resolved.type === 'git') {
      // Clone from Git
      const result = await resolver.cloneFromGit(source, name);

      // Add to config
      const entry: TemplateEntry = {
        name: result.name,
        source: source,
        addedAt: new Date().toISOString(),
      };
      await configManager.addTemplate(entry);

      logger.success(`模板 "${result.name}" 添加成功`);
      logger.info(`使用 "forge create <project-name> --template ${result.name}" 创建项目`);
    } else if (resolved.type === 'local') {
      // Copy from local path
      const { addLocalTemplate } = await import('./template-utils');
      await addLocalTemplate(source, name);
    } else {
      logger.warn('模板已存在，无需添加');
    }
  } catch (error) {
    logger.error('添加模板失败:', error);
    process.exit(1);
  }
}

/**
 * template remove command
 * Removes a template
 */
export async function templateRemoveCommand(name: string): Promise<void> {
  // Check if template exists
  const exists = await configManager.hasTemplate(name);
  if (!exists) {
    logger.error(`模板 "${name}" 不存在`);
    logger.info('使用 "forge template list" 查看可用模板');
    process.exit(1);
  }

  // Remove from cache
  const resolver = new SourceResolver();
  await resolver.removeTemplate(name);

  // Remove from config
  await configManager.removeTemplate(name);

  logger.success(`模板 "${name}" 已移除`);
}

/**
 * template update command
 * Updates a template from its source
 */
export async function templateUpdateCommand(name: string): Promise<void> {
  // Check if template exists
  const entry = await configManager.getTemplate(name);
  if (!entry) {
    logger.error(`模板 "${name}" 不存在`);
    logger.info('使用 "forge template list" 查看可用模板');
    process.exit(1);
  }

  // Update from Git
  const resolver = new SourceResolver();
  await resolver.updateTemplate(name);

  // Update timestamp in config
  entry.updatedAt = new Date().toISOString();
  await configManager.addTemplate(entry);

  logger.success(`模板 "${name}" 已更新`);
}
