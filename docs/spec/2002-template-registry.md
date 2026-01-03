# 2002 - 模板注册表

## 一、模块概述

### 1.1 功能描述
维护所有已加载模板的注册表，提供高效的查询和筛选功能，支持按分类、标签、优先级组织模板。

### 1.2 依赖关系
- 前置依赖：[2001](./2001-template-loader.md)
- 被依赖：3000 交互系统, 5000 CLI 层

---

## 二、模块结构

```
src/core/template/
├── registry.ts                  # 模板注册表
└── (其他已在 2001 中定义)
```

---

## 三、实现步骤

### 3.1 模板注册表 (src/core/template/registry.ts)

```typescript
import { Template, TemplateRegistry } from '../../types';
import { TemplateLoader } from './loader';
import { logger } from '../../utils';

/**
 * 模板注册表配置
 */
export interface RegistryConfig {
  autoLoad?: boolean;
  watchChanges?: boolean;
}

/**
 * 模板统计信息
 */
export interface TemplateStats {
  total: number;
  byCategory: Record<string, number>;
  byTag: Record<string, number>;
  builtin: number;
  user: number;
}

/**
 * 模板注册表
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
      this.loadAll().catch(err => {
        logger.error('自动加载模板失败:', err);
      });
    }
  }

  /**
   * 加载所有模板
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
   * 注册模板
   */
  register(template: Template): void {
    // 注册到主表
    this.templates.set(template.id, template);

    // 按分类索引
    if (!this.byCategory.has(template.category)) {
      this.byCategory.set(template.category, new Set());
    }
    this.byCategory.get(template.category)!.add(template.id);

    // 按标签索引
    for (const tag of template.tags) {
      if (!this.byTag.has(tag)) {
        this.byTag.set(tag, new Set());
      }
      this.byTag.get(tag)!.add(template.id);
    }

    logger.debug(`注册模板: ${template.id}`);
  }

  /**
   * 注销模板
   */
  unregister(id: string): boolean {
    const template = this.templates.get(id);
    if (!template) {
      return false;
    }

    // 从主表移除
    this.templates.delete(id);

    // 从分类索引移除
    const categorySet = this.byCategory.get(template.category);
    if (categorySet) {
      categorySet.delete(id);
      if (categorySet.size === 0) {
        this.byCategory.delete(template.category);
      }
    }

    // 从标签索引移除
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
   * 获取模板
   */
  get(id: string): Template | undefined {
    return this.templates.get(id);
  }

  /**
   * 获取所有模板
   */
  getAll(): Template[] {
    return Array.from(this.templates.values()).sort((a, b) => b.priority - a.priority);
  }

  /**
   * 按分类获取模板
   */
  getByCategory(category: string): Template[] {
    const ids = this.byCategory.get(category);
    if (!ids) {
      return [];
    }
    return Array.from(ids)
      .map(id => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * 按标签获取模板
   */
  getByTag(tag: string): Template[] {
    const ids = this.byTag.get(tag);
    if (!ids) {
      return [];
    }
    return Array.from(ids)
      .map(id => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * 按多标签获取模板（AND 条件）
   */
  getByTagsAll(tags: string[]): Template[] {
    const result = new Set<string>();

    for (const tag of tags) {
      const ids = this.byTag.get(tag);
      if (!ids) {
        return []; // 任何一个标签不存在就返回空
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
      .map(id => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * 按多标签获取模板（OR 条件）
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
      .map(id => this.templates.get(id)!)
      .filter(Boolean)
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * 获取所有分类
   */
  getCategories(): string[] {
    return Array.from(this.byCategory.keys()).sort();
  }

  /**
   * 获取所有标签
   */
  getTags(): string[] {
    return Array.from(this.byTag.keys()).sort();
  }

  /**
   * 搜索模板
   */
  search(keyword: string): Template[] {
    const lowerKeyword = keyword.toLowerCase();

    return this.getAll().filter(template => {
      return (
        template.name.includes(lowerKeyword) ||
        template.displayName.toLowerCase().includes(lowerKeyword) ||
        template.description.toLowerCase().includes(lowerKeyword) ||
        template.author.toLowerCase().includes(lowerKeyword)
      );
    });
  }

  /**
   * 过滤模板
   */
  filter(options: {
    category?: string;
    tags?: string[];
    tagMode?: 'all' | 'any';
    builtin?: boolean;
  }): Template[] {
    let templates = this.getAll();

    // 按分类过滤
    if (options.category) {
      templates = templates.filter(t => t.category === options.category);
    }

    // 按标签过滤
    if (options.tags && options.tags.length > 0) {
      if (options.tagMode === 'all') {
        templates = templates.filter(t =>
          options.tags!.every(tag => t.tags.includes(tag))
        );
      } else {
        templates = templates.filter(t =>
          options.tags!.some(tag => t.tags.includes(tag))
        );
      }
    }

    // 按来源过滤
    if (options.builtin !== undefined) {
      templates = templates.filter(t => t.isBuiltin === options.builtin);
    }

    return templates;
  }

  /**
   * 获取统计信息
   */
  getStats(): TemplateStats {
    const byCategory: Record<string, number> = {};
    const byTag: Record<string, number> = {};
    let builtin = 0;
    let user = 0;

    for (const template of this.templates.values()) {
      // 统计分类
      byCategory[template.category] = (byCategory[template.category] || 0) + 1;

      // 统计标签
      for (const tag of template.tags) {
        byTag[tag] = (byTag[tag] || 0) + 1;
      }

      // 统计来源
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
   * 检查模板是否存在
   */
  has(id: string): boolean {
    return this.templates.has(id);
  }

  /**
   * 获取模板数量
   */
  size(): number {
    return this.templates.size;
  }

  /**
   * 清空注册表
   */
  clear(): void {
    this.templates.clear();
    this.byCategory.clear();
    this.byTag.clear();
    this.loaded = false;
    logger.debug('注册表已清空');
  }

  /**
   * 刷新注册表
   */
  async refresh(): Promise<void> {
    this.loader.clearCache();
    this.clear();
    await this.loadAll();
    logger.info('注册表已刷新');
  }

  /**
   * 获取注册表快照
   */
  snapshot(): TemplateRegistry {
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
   * 导出为 JSON
   */
  toJSON(): any {
    return {
      templates: Array.from(this.templates.values()),
      categories: this.getCategories(),
      tags: this.getTags(),
      stats: this.getStats(),
    };
  }
}
```

---

## 四、使用示例

### 4.1 创建注册表并查询

```typescript
import { TemplateLoader, TemplateRegistry } from './core/template';

const loader = new TemplateLoader();
const registry = new TemplateRegistry(loader);

// 按分类获取
const backendTemplates = registry.getByCategory('backend');

// 按标签获取
const goTemplates = registry.getByTag('go');

// 搜索
const results = registry.search('gin');
```

### 4.2 高级过滤

```typescript
// 获取所有 Go 后端模板
const templates = registry.filter({
  category: 'backend',
  tags: ['go'],
});

// 获取包含任意标签的模板
const templates = registry.filter({
  tags: ['go', 'typescript'],
  tagMode: 'any',
});

// 只获取用户模板
const userTemplates = registry.filter({
  builtin: false,
});
```

### 4.3 获取统计信息

```typescript
const stats = registry.getStats();

console.log('总模板数:', stats.total);
console.log('内置模板:', stats.builtin);
console.log('用户模板:', stats.user);
console.log('按分类:', stats.byCategory);
console.log('按标签:', stats.byTag);
```

---

## 五、验收标准

- [ ] 注册表可以正确加载所有模板
- [ ] 按分类查询正确
- [ ] 按标签查询正确
- [ ] 搜索功能正常
- [ ] 过滤器支持各种组合条件
- [ ] 统计信息准确
- [ ] 支持注册表刷新

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/core/template/registry.ts` | 模板注册表 |

---

## 七、后续模块

- [2003](./2003-variable-resolver.md) - 变量解析器
- [3001](./3001-prompt-builder.md) - 交互表单构建器
