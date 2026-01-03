import { Template } from '../../types';
import { TemplateLoader } from './loader';
import { logger } from '../../utils';

/**
 * Registry configuration
 */
export interface RegistryConfig {
  autoLoad?: boolean;
  watchChanges?: boolean;
}

/**
 * Template statistics
 */
export interface TemplateStats {
  total: number;
  byCategory: Record<string, number>;
  byTag: Record<string, number>;
  builtin: number;
  user: number;
}

/**
 * Template registry
 */
export class TemplateRegistry {
  private loader: TemplateLoader;
  private templates: Map<string, Template> = new Map();
  private byCategory: Map<string, Set<string>> = new Map();
  private byTag: Map<string, Set<string>> = new Map();
  private loaded: boolean = false;
  private config: Required<RegistryConfig>;

  constructor(loader: TemplateLoader, config: RegistryConfig = {}) {
    this.loader = loader;
    this.config = {
      autoLoad: config.autoLoad ?? true,
      watchChanges: config.watchChanges ?? false,
    };

    if (this.config.autoLoad) {
      this.loadAll().catch((err) => {
        logger.error('自动加载模板失败:', err);
      });
    }
  }

  /**
   * Load all templates
   */
  async loadAll(): Promise<void> {
    if (this.loaded) {
      logger.debug('模板已加载，跳过');
      return;
    }

    logger.debug('注册表加载模板...');

    const templates = await this.loader.loadAll();

    for (const template of templates) {
      this.register(template);
    }

    this.loaded = true;
    logger.info(`注册表已加载 ${this.templates.size} 个模板`);
  }

  /**
   * Register template
   */
  register(template: Template): void {
    // Register to main table
    this.templates.set(template.id, template);

    // Index by category
    if (!this.byCategory.has(template.category)) {
      this.byCategory.set(template.category, new Set());
    }
    this.byCategory.get(template.category)!.add(template.id);

    // Index by tags
    for (const tag of template.tags) {
      if (!this.byTag.has(tag)) {
        this.byTag.set(tag, new Set());
      }
      this.byTag.get(tag)!.add(template.id);
    }

    logger.debug(`注册模板: ${template.id}`);
  }

  /**
   * Unregister template
   */
  unregister(id: string): boolean {
    const template = this.templates.get(id);
    if (!template) {
      return false;
    }

    // Remove from main table
    this.templates.delete(id);

    // Remove from category index
    const categorySet = this.byCategory.get(template.category);
    if (categorySet) {
      categorySet.delete(id);
      if (categorySet.size === 0) {
        this.byCategory.delete(template.category);
      }
    }

    // Remove from tag index
    for (const tag of template.tags) {
      const tagSet = this.byTag.get(tag);
      if (tagSet) {
        tagSet.delete(id);
        if (tagSet.size === 0) {
          this.byTag.delete(tag);
        }
      }
    }

    logger.debug(`注销模板: ${id}`);
    return true;
  }

  /**
   * Get template
   */
  get(id: string): Template | undefined {
    return this.templates.get(id);
  }

  /**
   * Get all templates
   */
  getAll(): Template[] {
    return Array.from(this.templates.values()).sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get templates by category
   */
  getByCategory(category: string): Template[] {
    const ids = this.byCategory.get(category);
    if (!ids) {
      return [];
    }
    return Array.from(ids)
      .map((id) => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get templates by tag
   */
  getByTag(tag: string): Template[] {
    const ids = this.byTag.get(tag);
    if (!ids) {
      return [];
    }
    return Array.from(ids)
      .map((id) => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get templates by multiple tags (AND condition)
   */
  getByTagsAll(tags: string[]): Template[] {
    const result = new Set<string>();

    for (const tag of tags) {
      const ids = this.byTag.get(tag);
      if (!ids) {
        return []; // Any tag not exists returns empty
      }

      if (result.size === 0) {
        for (const id of ids) {
          result.add(id);
        }
      } else {
        const intersection = new Set<string>();
        for (const id of ids) {
          if (result.has(id)) {
            intersection.add(id);
          }
        }
        if (intersection.size === 0) {
          return [];
        }
        result.clear();
        for (const id of intersection) {
          result.add(id);
        }
      }
    }

    return Array.from(result)
      .map((id) => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get templates by multiple tags (OR condition)
   */
  getByTagsAny(tags: string[]): Template[] {
    const ids = new Set<string>();

    for (const tag of tags) {
      const tagIds = this.byTag.get(tag);
      if (tagIds) {
        for (const id of tagIds) {
          ids.add(id);
        }
      }
    }

    return Array.from(ids)
      .map((id) => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    return Array.from(this.byCategory.keys()).sort();
  }

  /**
   * Get all tags
   */
  getTags(): string[] {
    return Array.from(this.byTag.keys()).sort();
  }

  /**
   * Search templates
   */
  search(keyword: string): Template[] {
    const lowerKeyword = keyword.toLowerCase();

    return this.getAll().filter((template) => {
      return (
        template.name.includes(lowerKeyword) ||
        template.displayName.toLowerCase().includes(lowerKeyword) ||
        template.description.toLowerCase().includes(lowerKeyword) ||
        template.author.toLowerCase().includes(lowerKeyword)
      );
    });
  }

  /**
   * Filter templates
   */
  filter(options: {
    category?: string;
    tags?: string[];
    tagMode?: 'all' | 'any';
    builtin?: boolean;
  }): Template[] {
    let templates = this.getAll();

    // Filter by category
    if (options.category) {
      templates = templates.filter((t) => t.category === options.category);
    }

    // Filter by tags
    if (options.tags && options.tags.length > 0) {
      if (options.tagMode === 'all') {
        templates = templates.filter((t) =>
          options.tags!.every((tag) => t.tags.includes(tag))
        );
      } else {
        templates = templates.filter((t) =>
          options.tags!.some((tag) => t.tags.includes(tag))
        );
      }
    }

    // Filter by source
    if (options.builtin !== undefined) {
      templates = templates.filter((t) => t.isBuiltin === options.builtin);
    }

    return templates;
  }

  /**
   * Get statistics
   */
  getStats(): TemplateStats {
    const byCategory: Record<string, number> = {};
    const byTag: Record<string, number> = {};
    let builtin = 0;
    let user = 0;

    for (const template of this.templates.values()) {
      // Count by category
      byCategory[template.category] = (byCategory[template.category] || 0) + 1;

      // Count by tags
      for (const tag of template.tags) {
        byTag[tag] = (byTag[tag] || 0) + 1;
      }

      // Count by source
      if (template.isBuiltin) {
        builtin++;
      } else {
        user++;
      }
    }

    return {
      total: this.templates.size,
      byCategory,
      byTag,
      builtin,
      user,
    };
  }

  /**
   * Check if template exists
   */
  has(id: string): boolean {
    return this.templates.has(id);
  }

  /**
   * Get template count
   */
  size(): number {
    return this.templates.size;
  }

  /**
   * Check if loaded
   */
  isLoaded(): boolean {
    return this.loaded;
  }

  /**
   * Clear registry
   */
  clear(): void {
    this.templates.clear();
    this.byCategory.clear();
    this.byTag.clear();
    this.loaded = false;
    logger.debug('注册表已清空');
  }

  /**
   * Refresh registry
   */
  async refresh(): Promise<void> {
    this.loader.clearCache();
    this.clear();
    await this.loadAll();
    logger.info('注册表已刷新');
  }

  /**
   * Get registry snapshot
   */
  snapshot(): Record<string, any> {
    return {
      templates: new Map(this.templates),
      byCategory: new Map(
        Array.from(this.byCategory.entries()).map(([cat, ids]) => [cat, new Set(ids)])
      ),
      byTag: new Map(
        Array.from(this.byTag.entries()).map(([tag, ids]) => [tag, new Set(ids)])
      ),
    };
  }

  /**
   * Export to JSON
   */
  toJSON(): any {
    return {
      templates: Array.from(this.templates.values()),
      categories: this.getCategories(),
      tags: this.getTags(),
      stats: this.getStats(),
    };
  }

  /**
   * Get loader
   */
  getLoader(): TemplateLoader {
    return this.loader;
  }

  /**
   * Get configuration
   */
  getConfig(): Required<RegistryConfig> {
    return { ...this.config };
  }
}

/**
 * Create default template registry
 */
export function createTemplateRegistry(
  loader: TemplateLoader,
  config?: RegistryConfig
): TemplateRegistry {
  return new TemplateRegistry(loader, config);
}
