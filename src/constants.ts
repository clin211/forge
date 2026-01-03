import path from 'path';

// Directory constants
export const DIRS = {
  ROOT: process.cwd(),
  // User forge directory (contains configs, templates, cache)
  USER_FORGE_DIR: path.join(process.env.HOME || '', '.forge'),
  // User templates cache directory
  USER_TEMPLATES: path.join(process.env.HOME || '', '.forge', 'templates'),
  // Cache directory for downloads
  CACHE: path.join(process.env.HOME || '', '.forge', 'cache'),
} as const;

// Derived path for config file
export const CONFIG_FILE = path.join(DIRS.USER_FORGE_DIR, 'configs.json');

// File name constants
export const FILES = {
  META: 'meta.json',
  CONFIG: 'configs.json',
  LOCK: 'forge.lock',
} as const;

// CLI constants
export const CLI = {
  NAME: 'forge',
  VERSION: '1.0.0',
  DESCRIPTION: '可扩展的多模板项目脚手架工具',
} as const;

// Error messages
export const ERRORS = {
  NO_TEMPLATES: '未找到可用的模板，请先使用 "forge template add <url>" 添加模板',
  TEMPLATE_NOT_FOUND: (name: string) => `模板 "${name}" 不存在`,
  INVALID_META: (template: string) => `模板 "${template}" 的元数据无效`,
  PROJECT_EXISTS: (dir: string) => `目录 "${dir}" 已存在`,
  GIT_NOT_FOUND: '未找到 git 配置',
} as const;
