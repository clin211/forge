import path from 'path';
import fs from 'fs-extra';
import { SourceResolver } from '../../core/template/source';
import { configManager, TemplateEntry } from '../../config';
import { logger } from '../../utils/logger';

/**
 * Add template from local path
 */
export async function addLocalTemplate(localPath: string, name?: string): Promise<void> {
  const resolver = new SourceResolver();
  const userDir = resolver.getUserDir();

  // Resolve local path
  const absolutePath = path.resolve(localPath);
  const metaPath = path.join(absolutePath, 'meta.json');

  // Verify it's a valid template
  if (!(await fs.pathExists(metaPath))) {
    throw new Error(`无效的模板目录: 找不到 meta.json`);
  }

  // Use provided name or derive from directory name
  const templateName = name || path.basename(absolutePath);
  const targetPath = path.join(userDir, templateName);

  // Check if template already exists
  if (await fs.pathExists(targetPath)) {
    throw new Error(`模板 "${templateName}" 已存在`);
  }

  // Copy template to cache
  await fs.copy(absolutePath, targetPath, {
    filter: (src) => {
      // Skip node_modules, .git, etc.
      const basename = path.basename(src);
      return !basename.startsWith('.') && basename !== 'node_modules';
    },
  });

  // Add to config
  const entry: TemplateEntry = {
    name: templateName,
    source: absolutePath,
    addedAt: new Date().toISOString(),
  };
  await configManager.addTemplate(entry);

  logger.success(`模板 "${templateName}" 添加成功`);
  logger.info(`使用 "forge create <project-name> --template ${templateName}" 创建项目`);
}
