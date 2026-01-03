# 1004 - 工具函数库

## 一、模块概述

### 1.1 功能描述
实现项目中需要用到的各种工具函数，包括字符串处理、文件操作、Git 操作、日志等。

### 1.2 依赖关系
- 前置依赖：[1001](./1001-project-init.md), [1002](./1002-type-definitions.md)
- 被依赖：几乎所有其他模块

---

## 二、模块结构

```
src/utils/
├── index.ts                     # 工具导出
├── strings.ts                   # 字符串工具
├── files.ts                     # 文件工具
├── git.ts                       # Git 工具
├── logger.ts                    # 日志工具
├── template.ts                  # 模板渲染
└── system.ts                    # 系统信息
```

---

## 三、实现步骤

### 3.1 字符串工具 (src/utils/strings.ts)

```typescript
/**
 * 字符串工具函数
 */

/**
 * 转换为 kebab-case
 * @example "HelloWorld" -> "hello-world"
 */
export function toKebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

/**
 * 转换为 snake_case
 * @example "HelloWorld" -> "hello_world"
 */
export function toSnakeCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
}

/**
 * 转换为 PascalCase
 * @example "hello-world" -> "HelloWorld"
 */
export function toPascalCase(str: string): string {
  return str
    .replace(/[-_\s](.)/g, (_, c) => c.toUpperCase())
    .replace(/^(.)/, (_, c) => c.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * 转换为 camelCase
 * @example "HelloWorld" -> "helloWorld"
 */
export function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/**
 * 提取 Go module 的组织部分
 * @example "github.com/org/repo" -> "org"
 */
export function extractOrgPart(modulePath: string): string {
  const parts = modulePath.split('/');
  if (parts.length >= 2) {
    return parts[1];
  }
  return parts[0];
}

/**
 * 提取 Go module 的名称部分
 * @example "github.com/org/repo" -> "repo"
 */
export function extractNamePart(modulePath: string): string {
  const parts = modulePath.split('/');
  return parts[parts.length - 1];
}

/**
 * 首字母大写
 */
export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * 首字母小写
 */
export function uncapitalize(str: string): string {
  return str.charAt(0).toLowerCase() + str.slice(1);
}

/**
 * 截断字符串
 */
export function truncate(str: string, length: number, suffix: string = '...'): string {
  if (str.length <= length) {
    return str;
  }
  return str.slice(0, length - suffix.length) + suffix;
}

/**
 * 移除前缀
 */
export function removePrefix(str: string, prefix: string): string {
  if (str.startsWith(prefix)) {
    return str.slice(prefix.length);
  }
  return str;
}

/**
 * 移除后缀
 */
export function removeSuffix(str: string, suffix: string): string {
  if (str.endsWith(suffix)) {
    return str.slice(0, -suffix.length);
  }
  return str;
}

/**
 * 生成随机字符串
 */
export function randomString(length: number = 8): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * 检查是否为有效的项目名
 */
export function isValidProjectName(name: string): boolean {
  return /^[a-z0-9-]+$/.test(name);
}

/**
 * 清理文件名（移除非法字符）
 */
export function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}
```

### 3.2 文件工具 (src/utils/files.ts)

```typescript
import path from 'path';
import fs from 'fs-extra';
import glob from 'glob';

/**
 * 确保目录存在
 */
export async function ensureDir(dir: string): Promise<void> {
  await fs.ensureDir(dir);
}

/**
 * 检查路径是否存在
 */
export async function pathExists(filePath: string): Promise<boolean> {
  return fs.pathExists(filePath);
}

/**
 * 检查是否为空目录
 */
export async function isDirEmpty(dir: string): Promise<boolean> {
  try {
    const files = await fs.readdir(dir);
    return files.length === 0;
  } catch {
    return true;
  }
}

/**
 * 复制文件
 */
export async function copyFile(
  src: string,
  dest: string,
  options?: { overwrite?: boolean }
): Promise<void> {
  await fs.copy(src, dest, {
    overwrite: options?.overwrite ?? false,
  });
}

/**
 * 复制目录
 */
export async function copyDir(
  src: string,
  dest: string,
  options?: { overwrite?: boolean; filter?: (src: string, dest: string) => boolean }
): Promise<void> {
  await fs.copy(src, dest, {
    overwrite: options?.overwrite ?? false,
    filter: options?.filter,
  });
}

/**
 * 读取 JSON 文件
 */
export async function readJSON<T = any>(filePath: string): Promise<T> {
  return fs.readJSON(filePath);
}

/**
 * 写入 JSON 文件
 */
export async function writeJSON<T = any>(
  filePath: string,
  data: T,
  options?: { spaces?: number }
): Promise<void> {
  await fs.writeJSON(filePath, data, { spaces: options?.spaces ?? 2 });
}

/**
 * 读取文件
 */
export async function readFile(filePath: string): Promise<string> {
  return fs.readFile(filePath, 'utf-8');
}

/**
 * 写入文件
 */
export async function writeFile(
  filePath: string,
  content: string,
  options?: { ensureDir?: boolean }
): Promise<void> {
  if (options?.ensureDir) {
    await fs.ensureDir(path.dirname(filePath));
  }
  await fs.writeFile(filePath, content, 'utf-8');
}

/**
 * 删除文件或目录
 */
export async function remove(filePath: string): Promise<void> {
  await fs.remove(filePath);
}

/**
 * 使用 glob 查找文件
 */
export function globFiles(
  pattern: string,
  options: {
    cwd?: string;
    dot?: boolean;
    nodir?: boolean;
    absolute?: boolean;
  } = {}
): Promise<string[]> {
  return new Promise((resolve, reject) => {
    glob(pattern, {
      cwd: options.cwd,
      dot: options.dot ?? false,
      nodir: options.nodir ?? true,
      absolute: options.absolute ?? false,
    }, (err, files) => {
      if (err) {
        reject(err);
      } else {
        resolve(files);
      }
    });
  });
}

/**
 * 获取相对路径
 */
export function getRelativePath(from: string, to: string): string {
  return path.relative(from, to);
}

/**
 * 路径连接
 */
export function joinPath(...paths: string[]): string {
  return path.join(...paths);
}

/**
 * 路径解析
 */
export function resolvePath(...paths: string[]): string {
  return path.resolve(...paths);
}

/**
 * 获取目录名
 */
export function getDirName(filePath: string): string {
  return path.dirname(filePath);
}

/**
 * 获取文件名
 */
export function getBaseName(filePath: string, ext?: string): string {
  return path.basename(filePath, ext);
}

/**
 * 获取扩展名
 */
export function getExtName(filePath: string): string {
  return path.extname(filePath);
}

/**
 * 规范化路径
 */
export function normalizePath(filePath: string): string {
  return path.normalize(filePath);
}
```

### 3.3 Git 工具 (src/utils/git.ts)

```typescript
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Git 操作工具
 */

/**
 * 获取 git 用户名
 */
export async function getGitUser(): Promise<string> {
  try {
    const { stdout } = await execAsync('git config --get user.name');
    return stdout.trim();
  } catch {
    return 'Unknown User';
  }
}

/**
 * 获取 git 邮箱
 */
export async function getGitEmail(): Promise<string> {
  try {
    const { stdout } = await execAsync('git config --get user.email');
    return stdout.trim();
  } catch {
    return 'unknown@example.com';
  }
}

/**
 * 初始化 git 仓库
 */
export async function initGitRepo(cwd: string): Promise<void> {
  await execAsync('git init', { cwd });
}

/**
 * 检查是否在 git 仓库中
 */
export async function isGitRepo(cwd: string = process.cwd()): Promise<boolean> {
  try {
    await execAsync('git rev-parse --is-inside-work-tree', { cwd });
    return true;
  } catch {
    return false;
  }
}

/**
 * 获取 git 远程仓库 URL
 */
export async function getGitRemoteUrl(cwd: string = process.cwd()): Promise<string | null> {
  try {
    const { stdout } = await execAsync('git config --get remote.origin.url', { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * 执行 git commit
 */
export async function gitCommit(
  message: string,
  cwd: string,
  options?: { allowEmpty?: boolean }
): Promise<void> {
  const args = options?.allowEmpty ? '--allow-empty' : '';
  await execAsync(`git add . && git commit -m "${message}" ${args}`, { cwd });
}

/**
 * 获取当前分支名
 */
export async function getCurrentBranch(cwd: string = process.cwd()): Promise<string> {
  try {
    const { stdout } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd });
    return stdout.trim();
  } catch {
    return 'main';
  }
}
```

### 3.4 日志工具 (src/utils/logger.ts)

```typescript
import chalk from 'chalk';

/**
 * 日志级别
 */
export enum LogLevel {
  SILENT = 0,
  ERROR = 1,
  WARN = 2,
  INFO = 3,
  SUCCESS = 4,
  DEBUG = 5,
}

/**
 * 日志配置
 */
export interface LoggerConfig {
  level?: LogLevel;
  prefix?: string;
  timestamp?: boolean;
}

/**
 * 日志工具
 */
export class Logger {
  private level: LogLevel;
  private prefix?: string;
  private timestamp: boolean;

  constructor(config: LoggerConfig = {}) {
    this.level = config.level ?? LogLevel.INFO;
    this.prefix = config.prefix;
    this.timestamp = config.timestamp ?? false;
  }

  /**
   * 格式化前缀
   */
  private formatPrefix(): string {
    const parts: string[] = [];

    if (this.timestamp) {
      parts.push(chalk.gray(`[${new Date().toLocaleTimeString()}]`));
    }

    if (this.prefix) {
      parts.push(chalk.cyan(`[${this.prefix}]`));
    }

    return parts.join(' ');
  }

  /**
   * 输出日志
   */
  private log(message: string, ...args: any[]): void {
    const prefix = this.formatPrefix();
    const fullMessage = prefix ? `${prefix} ${message}` : message;
    console.log(fullMessage, ...args);
  }

  /**
   * 成功信息
   */
  success(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.SUCCESS) {
      this.log(chalk.green('✔'), chalk.green(message), ...args);
    }
  }

  /**
   * 信息
   */
  info(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.INFO) {
      this.log(chalk.blue('ℹ'), chalk.blue(message), ...args);
    }
  }

  /**
   * 警告
   */
  warn(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.WARN) {
      this.log(chalk.yellow('⚠'), chalk.yellow(message), ...args);
    }
  }

  /**
   * 错误
   */
  error(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.ERROR) {
      this.log(chalk.red('✖'), chalk.red(message), ...args);
    }
  }

  /**
   * 调试
   */
  debug(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.DEBUG) {
      this.log(chalk.gray('◆'), chalk.gray(message), ...args);
    }
  }

  /**
   * 分隔线
   */
  separator(char: string = '─', length: number = 50): void {
    console.log(chalk.gray(char.repeat(length)));
  }

  /**
   * 空行
   */
  newline(): void {
    console.log('');
  }

  /**
   * 标题
   */
  title(text: string): void {
    this.newline();
    this.separator('=', 60);
    console.log(chalk.bold.white(text));
    this.separator('=', 60);
    this.newline();
  }

  /**
   * 副标题
   */
  subtitle(text: string): void {
    this.newline();
    console.log(chalk.bold.white(text));
    this.separator();
  }

  /**
   * 列表
   */
  list(items: string[], indent: number = 2): void {
    items.forEach(item => {
      console.log(' '.repeat(indent) + chalk.white('•') + ' ' + chalk.white(item));
    });
  }

  /**
   * 设置日志级别
   */
  setLevel(level: LogLevel): void {
    this.level = level;
  }
}

/**
 * 全局日志实例
 */
export const logger = new Logger();

/**
 * 创建带前缀的日志
 */
export function createLogger(prefix: string): Logger {
  return new Logger({ prefix });
}
```

### 3.5 模板渲染 (src/utils/template.ts)

```typescript
import Handlebars from 'handlebars';
import {
  toKebabCase,
  toSnakeCase,
  toPascalCase,
  toCamelCase,
  extractOrgPart,
  extractNamePart,
} from './strings';

/**
 * 注册自定义过滤器
 */
export function registerHelpers(): void {
  // 字符串转换
  Handlebars.registerHelper('kebabcase', (str: string) => toKebabCase(str));
  Handlebars.registerHelper('snakecase', (str: string) => toSnakeCase(str));
  Handlebars.registerHelper('pascalcase', (str: string) => toPascalCase(str));
  Handlebars.registerHelper('camelcase', (str: string) => toCamelCase(str));

  // 路径解析
  Handlebars.registerHelper('orgpart', (str: string) => extractOrgPart(str));
  Handlebars.registerHelper('namepart', (str: string) => extractNamePart(str));

  // 条件判断
  Handlebars.registerHelper('eq', (a: any, b: any) => a === b);
  Handlebars.registerHelper('ne', (a: any, b: any) => a !== b);
  Handlebars.registerHelper('gt', (a: any, b: any) => a > b);
  Handlebars.registerHelper('lt', (a: any, b: any) => a < b);
  Handlebars.registerHelper('gte', (a: any, b: any) => a >= b);
  Handlebars.registerHelper('lte', (a: any, b: any) => a <= b);

  // 逻辑操作
  Handlebars.registerHelper('and', (...args: any[]) => {
    // 最后一个参数是 options，需要排除
    return args.slice(0, -1).every(Boolean);
  });
  Handlebars.registerHelper('or', (...args: any[]) => {
    return args.slice(0, -1).some(Boolean);
  });
  Handlebars.registerHelper('not', (value: any) => !value);

  // 默认值
  Handlebars.registerHelper('default', (value: any, defaultValue: any) => {
    return value ?? defaultValue;
  });
}

// 初始化时注册所有过滤器
registerHelpers();

/**
 * 渲染模板
 */
export function renderTemplate(template: string, context: Record<string, any>): string {
  const compiled = Handlebars.compile(template);
  return compiled(context);
}

/**
 * 批量渲染
 */
export function renderTemplates(
  templates: Record<string, string>,
  context: Record<string, any>
): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, template] of Object.entries(templates)) {
    result[key] = renderTemplate(template, context);
  }

  return result;
}

/**
 * 检查模板是否包含变量
 */
export function hasVariables(template: string): boolean {
  return /{{.+?}}/.test(template);
}
```

### 3.6 系统信息 (src/utils/system.ts)

```typescript
import os from 'os';

/**
 * 获取操作系统类型
 */
export function getOS(): string {
  return process.platform;
}

/**
 * 获取系统架构
 */
export function getArch(): string {
  return process.arch;
}

/**
 * 获取 CPU 核心数
 */
export function getCpuCount(): number {
  return os.cpus().length;
}

/**
 * 获取内存信息
 */
export function getMemoryInfo(): { total: number; free: number } {
  return {
    total: os.totalmem(),
    free: os.freemem(),
  };
}

/**
 * 获取用户主目录
 */
export function getHomeDir(): string {
  return os.homedir();
}

/**
 * 获取临时目录
 */
export function getTempDir(): string {
  return os.tmpdir();
}

/**
 * 获取用户信息
 */
export function getUserInfo(): { username: string; homedir: string } {
  return {
    username: os.userInfo().username,
    homedir: os.homedir(),
  };
}

/**
 * 获取当前工作目录
 */
export function getCwd(): string {
  return process.cwd();
}

/**
 * 检查是否为 Windows
 */
export function isWindows(): boolean {
  return process.platform === 'win32';
}

/**
 * 检查是否为 macOS
 */
export function isMac(): boolean {
  return process.platform === 'darwin';
}

/**
 * 检查是否为 Linux
 */
export function isLinux(): boolean {
  return process.platform === 'linux';
}
```

### 3.7 工具导出 (src/utils/index.ts)

```typescript
export * from './strings';
export * from './files';
export * from './git';
export * from './logger';
export * from './template';
export * from './system';

// 便捷导出
export {
  toKebabCase,
  toSnakeCase,
  toPascalCase,
  toCamelCase,
  extractOrgPart,
  extractNamePart,
} from './strings';

export {
  ensureDir,
  pathExists,
  isDirEmpty,
  readFile,
  writeFile,
  readJSON,
  writeJSON,
  copyFile,
  copyDir,
  remove,
  globFiles,
} from './files';

export {
  getGitUser,
  getGitEmail,
  initGitRepo,
  isGitRepo,
  getGitRemoteUrl,
} from './git';

export { logger, createLogger, Logger, LogLevel } from './logger';

export { renderTemplate, renderTemplates, registerHelpers } from './template';

export {
  getOS,
  getArch,
  getCpuCount,
  getHomeDir,
  getTempDir,
  isWindows,
  isMac,
  isLinux,
} from './system';
```

---

## 四、验收标准

- [ ] 所有字符串转换函数正确工作
- [ ] 文件操作函数正确处理错误
- [ ] Git 工具可以获取用户信息
- [ ] 日志工具可以正确输出带颜色的信息
- [ ] 模板渲染支持所有自定义过滤器
- [ ] 系统信息获取准确

---

## 五、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/utils/strings.ts` | 字符串工具 |
| `src/utils/files.ts` | 文件工具 |
| `src/utils/git.ts` | Git 工具 |
| `src/utils/logger.ts` | 日志工具 |
| `src/utils/template.ts` | 模板渲染 |
| `src/utils/system.ts` | 系统信息 |
| `src/utils/index.ts` | 工具导出 |

---

## 六、后续模块

- [2001](./2001-template-loader.md) - 模板加载器
- [2002](./2002-template-registry.md) - 模板注册表
