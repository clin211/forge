import path from 'path';
import fs from 'fs-extra';
import { Template, TemplateMeta } from '../../types';
import { metaValidator } from '../../validators';
import { logger } from '../../utils';
import { SourceResolver } from './source';
import { TemplateCache } from './cache';

/**
 * Template loader configuration
 */
export interface TemplateLoaderConfig {
  userDir?: string;
  cacheEnabled?: boolean;
  cacheTTL?: number;
}

/**
 * Template loader
 * Loads templates from user cache directory (~/.forge/templates)
 */
export class TemplateLoader {
  private resolver: SourceResolver;
  private cache: TemplateCache;
  private config: Required<TemplateLoaderConfig>;

  constructor(config: TemplateLoaderConfig = {}) {
    this.config = {
      userDir: config.userDir || path.join(process.env.HOME || '', '.forge', 'templates'),
      cacheEnabled: config.cacheEnabled ?? true,
      cacheTTL: config.cacheTTL ?? 5 * 60 * 1000,
    };

    this.resolver = new SourceResolver(this.config.userDir);
    this.cache = new TemplateCache(this.config.cacheTTL);
  }

  /**
   * Load single template
   */
  async load(name: string): Promise<Template> {
    // Check cache
    if (this.config.cacheEnabled && this.cache.has(name)) {
      logger.debug(`使用缓存的模板: ${name}`);
      return this.cache.get(name)!;
    }

    logger.debug(`加载模板: ${name}`);

    // Resolve template path (from cache)
    const templatePath = await this.resolver.resolvePath(name);
    let metaPath = path.join(templatePath, 'meta.json');

    // For web-gin-proto template, use the default config from dist/defaults
    if (name === 'web-gin-proto') {
      const defaultMetaPath = this.getDefaultMetaPath();
      if (await fs.pathExists(defaultMetaPath)) {
        logger.debug(`使用默认模板配置: ${defaultMetaPath}`);
        metaPath = defaultMetaPath;
      }
    }

    // Load and validate metadata
    const meta = await metaValidator.validateFile(metaPath);

    // Build template object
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
      path: templatePath,
      meta,
      isBuiltin: false, // All templates are user-cached now
    };

    // Cache template
    if (this.config.cacheEnabled) {
      this.cache.set(name, template);
    }

    logger.debug(`模板加载成功: ${name} (${meta.displayName})`);

    return template;
  }

  /**
   * Load all templates
   */
  async loadAll(): Promise<Template[]> {
    logger.debug('加载所有模板...');

    const names = await this.resolver.listAvailable();
    const templates: Template[] = [];

    for (const name of names) {
      try {
        const template = await this.load(name);
        templates.push(template);
      } catch (error) {
        logger.warn(`加载模板失败: ${name}`, error);
      }
    }

    // Sort by priority
    templates.sort((a, b) => b.priority - a.priority);

    logger.debug(`共加载 ${templates.length} 个模板`);

    return templates;
  }

  /**
   * Get template by name
   */
  async getByName(name: string): Promise<Template | undefined> {
    try {
      return await this.load(name);
    } catch {
      return undefined;
    }
  }

  /**
   * Get templates by category
   */
  async getByCategory(category: string): Promise<Template[]> {
    const templates = await this.loadAll();
    return templates.filter((t) => t.category === category);
  }

  /**
   * Get templates by tag
   */
  async getByTag(tag: string): Promise<Template[]> {
    const templates = await this.loadAll();
    return templates.filter((t) => t.tags.includes(tag));
  }

  /**
   * Search templates
   */
  async search(keyword: string): Promise<Template[]> {
    const templates = await this.loadAll();
    const lowerKeyword = keyword.toLowerCase();

    return templates.filter((t) => {
      return (
        t.name.includes(lowerKeyword) ||
        t.displayName.toLowerCase().includes(lowerKeyword) ||
        t.description.toLowerCase().includes(lowerKeyword) ||
        t.tags.some((tag) => tag.includes(lowerKeyword))
      );
    });
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
    logger.debug('模板缓存已清除');
  }

  /**
   * Get default template meta path (for builtin templates)
   */
  private getDefaultMetaPath(): string {
    // In production, __dirname is .../dist/core/template
    // We need to go up two levels to dist, then into defaults/templates
    const distPath = path.resolve(__dirname, '../../defaults/templates/web-gin-proto.json');
    return distPath;
  }

  /**
   * Get configuration
   */
  getConfig(): Required<TemplateLoaderConfig> {
    return { ...this.config };
  }

  /**
   * Get resolver
   */
  getResolver(): SourceResolver {
    return this.resolver;
  }

  /**
   * Get cache
   */
  getCache(): TemplateCache {
    return this.cache;
  }
}

/**
 * Create default template loader
 */
export function createTemplateLoader(config?: TemplateLoaderConfig): TemplateLoader {
  return new TemplateLoader(config);
}
