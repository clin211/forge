# 2001 - 模板加载器

## 一、模块概述

### 1.1 功能描述

负责从不同来源（内置目录、用户目录、Git 仓库）加载模板，读取并解析模板元数据。

### 1.2 依赖关系

- 前置依赖：[1001](./1001-project-init.md), [1002](./1002-type-definitions.md), [1003](./1003-json-schema-validator.md), [1004](./1004-utils.md)
- 被依赖：2002 模板注册表, 3000 交互系统, 4000 生成引擎

---

## 二、模块结构

```tree
src/core/template/
├── index.ts                     # 模板系统导出
├── loader.ts                    # 模板加载器
├── source.ts                    # 模板来源处理
└── cache.ts                     # 模板缓存
```

---

## 三、实现步骤

### 3.1 模板来源处理 (src/core/template/source.ts)

```typescript
import path from 'path';
import { pathExists, readFile } from '../../utils/files';
import { TemplateSource } from '../../types';

/**
 * 模板来源类型
 */
export enum SourceType {
  BUILTIN = 'builtin',
  USER = 'user',
  GIT = 'git',
  NPM = 'npm',
}

/**
 * 模板来源解析器
 */
export class SourceResolver {
  private builtinDir: string;
  private userDir: string;

  constructor(builtinDir: string, userDir: string) {
    this.builtinDir = builtinDir;
    this.userDir = userDir;
  }

  /**
   * 解析模板来源
   */
  async resolve(source: string): Promise<TemplateSource> {
    // 检查是否为内置模板
    const builtinPath = path.join(this.builtinDir, source);
    if (await pathExists(builtinPath)) {
      return {
        type: SourceType.BUILTIN,
        path: builtinPath,
      };
    }

    // 检查是否为用户模板
    const userPath = path.join(this.userDir, source);
    if (await pathExists(userPath)) {
      return {
        type: SourceType.USER,
        path: userPath,
      };
    }

    // 检查是否为 Git 仓库
    if (this.isGitUrl(source)) {
      return {
        type: SourceType.GIT,
        url: source,
      };
    }

    // 检查是否为 npm 包
    if (this.isNpmPackage(source)) {
      return {
        type: SourceType.NPM,
        url: source,
      };
    }

    throw new Error(`无法解析模板来源: ${source}`);
  }

  /**
   * 判断是否为 Git URL
   */
  private isGitUrl(source: string): boolean {
    const gitPatterns = [
      /^https?:\/\/.*\.git$/,
      /^git@.*:.*\.git$/,
      /^git:\/\/.*/,
      /^github\.com\/.*/,
      /^gitlab\.com\/.*/,
    ];

    return gitPatterns.some(pattern => pattern.test(source));
  }

  /**
   * 判断是否为 npm 包
   */
  private isNpmPackage(source: string): boolean {
    return /^(@[a-z0-9-]+\/)?[a-z0-9-]+/.test(source) && !this.isGitUrl(source);
  }

  /**
   * 获取模板目录路径
   */
  async resolvePath(source: string): Promise<string> {
    const resolved = await this.resolve(source);

    if (resolved.path) {
      return resolved.path;
    }

    // 对于 Git 和 npm 包，需要先下载
    throw new Error(`远程模板暂不支持: ${resolved.type}`);
  }

  /**
   * 列出所有可用的模板名称
   */
  async listAvailable(): Promise<string[]> {
    const templates: string[] = [];

    // 列出内置模板
    try {
      const fs = require('fs-extra');
      const builtinDirs = await fs.readdir(this.builtinDir);
      for (const dir of builtinDirs) {
        const metaPath = path.join(this.builtinDir, dir, 'meta.json');
        if (await pathExists(metaPath)) {
          templates.push(dir);
        }
      }
    } catch {
      // 目录不存在，忽略
    }

    // 列出用户模板
    try {
      const fs = require('fs-extra');
      const userDirs = await fs.readdir(this.userDir);
      for (const dir of userDirs) {
        const metaPath = path.join(this.userDir, dir, 'meta.json');
        if (await pathExists(metaPath)) {
          if (!templates.includes(dir)) {
            templates.push(dir);
          }
        }
      }
    } catch {
      // 目录不存在，忽略
    }

    return templates;
  }
}
```

### 3.2 模板缓存 (src/core/template/cache.ts)

```typescript
import { Template } from '../../types';

/**
 * 模板缓存
 */
export class TemplateCache {
  private cache: Map<string, Template> = new Map();
  private timestamp: Map<string, number> = new Map();
  private ttl: number;

  constructor(ttl: number = 5 * 60 * 1000) {
    // 默认缓存 5 分钟
    this.ttl = ttl;
  }

  /**
   * 获取缓存
   */
  get(key: string): Template | undefined {
    const cached = this.cache.get(key);
    const timestamp = this.timestamp.get(key);

    if (!cached || !timestamp) {
      return undefined;
    }

    // 检查是否过期
    if (Date.now() - timestamp > this.ttl) {
      this.delete(key);
      return undefined;
    }

    return cached;
  }

  /**
   * 设置缓存
   */
  set(key: string, template: Template): void {
    this.cache.set(key, template);
    this.timestamp.set(key, Date.now());
  }

  /**
   * 删除缓存
   */
  delete(key: string): boolean {
    this.timestamp.delete(key);
    return this.cache.delete(key);
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
    this.timestamp.clear();
  }

  /**
   * 检查是否存在
   */
  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  /**
   * 获取所有缓存键
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 清理过期缓存
   */
  cleanup(): number {
    let removed = 0;
    const now = Date.now();

    for (const [key, timestamp] of this.timestamp.entries()) {
      if (now - timestamp > this.ttl) {
        this.delete(key);
        removed++;
      }
    }

    return removed;
  }
}
```

### 3.3 模板加载器 (src/core/template/loader.ts)

```typescript
import path from 'path';
import { Template, TemplateMeta } from '../../types';
import { metaValidator } from '../../validators';
import { logger } from '../../utils';
import { SourceResolver } from './source';
import { TemplateCache } from './cache';

/**
 * 模板加载器配置
 */
export interface TemplateLoaderConfig {
  builtinDir?: string;
  userDir?: string;
  cacheEnabled?: boolean;
  cacheTTL?: number;
}

/**
 * 模板加载器
 */
export class TemplateLoader {
  private resolver: SourceResolver;
  private cache: TemplateCache;
  private config: Required<TemplateLoaderConfig>;

  constructor(config: TemplateLoaderConfig = {}) {
    this.config = {
      builtinDir: config.builtinDir || path.resolve(__dirname, '../../../templates'),
      userDir: config.userDir || path.join(process.env.HOME || '', '.forge', 'templates'),
      cacheEnabled: config.cacheEnabled ?? true,
      cacheTTL: config.cacheTTL ?? 5 * 60 * 1000,
    };

    this.resolver = new SourceResolver(this.config.builtinDir, this.config.userDir);
    this.cache = new TemplateCache(this.config.cacheTTL);
  }

  /**
   * 加载单个模板
   */
  async load(name: string): Promise<Template> {
    // 检查缓存
    if (this.config.cacheEnabled && this.cache.has(name)) {
      logger.debug(`使用缓存的模板: ${name}`);
      return this.cache.get(name)!;
    }

    logger.debug(`加载模板: ${name}`);

    // 解析模板路径
    const templatePath = await this.resolver.resolvePath(name);
    const metaPath = path.join(templatePath, 'meta.json');

    // 加载并验证元数据
    const meta = await metaValidator.validateFile(metaPath);

    // 确定是否为内置模板
    const isBuiltin = templatePath.startsWith(this.config.builtinDir);

    // 构建模板对象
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
      isBuiltin,
    };

    // 缓存模板
    if (this.config.cacheEnabled) {
      this.cache.set(name, template);
    }

    logger.debug(`模板加载成功: ${name} (${meta.displayName})`);

    return template;
  }

  /**
   * 加载所有模板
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

    // 按优先级排序
    templates.sort((a, b) => b.priority - a.priority);

    logger.debug(`共加载 ${templates.length} 个模板`);

    return templates;
  }

  /**
   * 按名称获取模板
   */
  async getByName(name: string): Promise<Template | undefined> {
    try {
      return await this.load(name);
    } catch {
      return undefined;
    }
  }

  /**
   * 按分类获取模板
   */
  async getByCategory(category: string): Promise<Template[]> {
    const templates = await this.loadAll();
    return templates.filter(t => t.category === category);
  }

  /**
   * 按标签获取模板
   */
  async getByTag(tag: string): Promise<Template[]> {
    const templates = await this.loadAll();
    return templates.filter(t => t.tags.includes(tag));
  }

  /**
   * 搜索模板
   */
  async search(keyword: string): Promise<Template[]> {
    const templates = await this.loadAll();
    const lowerKeyword = keyword.toLowerCase();

    return templates.filter(t => {
      return (
        t.name.includes(lowerKeyword) ||
        t.displayName.toLowerCase().includes(lowerKeyword) ||
        t.description.toLowerCase().includes(lowerKeyword) ||
        t.tags.some(tag => tag.includes(lowerKeyword))
      );
    });
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.cache.clear();
    logger.debug('模板缓存已清除');
  }

  /**
   * 获取配置
   */
  getConfig(): Required<TemplateLoaderConfig> {
    return { ...this.config };
  }
}

/**
 * 创建默认模板加载器
 */
export function createTemplateLoader(config?: TemplateLoaderConfig): TemplateLoader {
  return new TemplateLoader(config);
}
```

### 3.4 模板系统导出 (src/core/template/index.ts)

```typescript
export * from './loader';
export * from './source';
export * from './cache';

// 便捷导出
export { TemplateLoader, createTemplateLoader } from './loader';
export { SourceResolver, SourceType } from './source';
export { TemplateCache } from './cache';
```

---

## 四、使用示例

### 4.1 加载单个模板

```typescript
import { createTemplateLoader } from './core/template';

const loader = createTemplateLoader();

try {
  const template = await loader.load('web-gin-proto');
  console.log('模板信息:', template.displayName);
  console.log('版本:', template.version);
} catch (error) {
  console.error('加载失败:', error);
}
```

### 4.2 加载所有模板

```typescript
import { createTemplateLoader } from './core/template';

const loader = createTemplateLoader();
const templates = await loader.loadAll();

console.log('可用模板:');
templates.forEach(t => {
  console.log(`- ${t.name}: ${t.displayName}`);
});
```

### 4.3 搜索模板

```typescript
import { createTemplateLoader } from './core/template';

const loader = createTemplateLoader();
const results = await loader.search('gin');

console.log('搜索结果:');
results.forEach(t => {
  console.log(`- ${t.name}: ${t.description}`);
});
```

---

## 五、验收标准

- [ ] 可以从内置目录加载模板
- [ ] 可以从用户目录加载模板
- [ ] 可以正确解析和验证元数据
- [ ] 缓存机制正常工作
- [ ] 支持按分类、标签搜索
- [ ] 加载失败时给出清晰的错误信息

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/core/template/index.ts` | 模板系统导出 |
| `src/core/template/loader.ts` | 模板加载器 |
| `src/core/template/source.ts` | 模板来源处理 |
| `src/core/template/cache.ts` | 模板缓存 |

---

## 七、后续模块

- [2002](./2002-template-registry.md) - 模板注册表
- [2003](./2003-variable-resolver.md) - 变量解析器
