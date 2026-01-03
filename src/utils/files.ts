import path from 'path';
import fs from 'fs-extra';
import { glob } from 'glob';

/**
 * Ensure directory exists
 */
export async function ensureDir(dir: string): Promise<void> {
  await fs.ensureDir(dir);
}

/**
 * Check if path exists
 */
export async function pathExists(filePath: string): Promise<boolean> {
  return fs.pathExists(filePath);
}

/**
 * Check if directory is empty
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
 * Copy file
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
 * Copy directory
 */
export async function copyDir(
  src: string,
  dest: string,
  options?: { overwrite?: boolean; filter?: (src: string) => boolean }
): Promise<void> {
  await fs.copy(src, dest, {
    overwrite: options?.overwrite ?? false,
    filter: options?.filter,
  });
}

/**
 * Read JSON file
 */
export async function readJSON<T = any>(filePath: string): Promise<T> {
  return fs.readJSON(filePath);
}

/**
 * Write JSON file
 */
export async function writeJSON<T = any>(
  filePath: string,
  data: T,
  options?: { spaces?: number }
): Promise<void> {
  await fs.writeJSON(filePath, data, { spaces: options?.spaces ?? 2 });
}

/**
 * Read file
 */
export async function readFile(filePath: string): Promise<string> {
  return fs.readFile(filePath, 'utf-8');
}

/**
 * Write file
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
 * Remove file or directory
 */
export async function remove(filePath: string): Promise<void> {
  await fs.remove(filePath);
}

/**
 * Find files using glob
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
  return glob(pattern, {
    cwd: options.cwd,
    dot: options.dot ?? false,
    nodir: options.nodir ?? true,
    absolute: options.absolute ?? false,
  });
}

/**
 * Get relative path
 */
export function getRelativePath(from: string, to: string): string {
  return path.relative(from, to);
}

/**
 * Join paths
 */
export function joinPath(...paths: string[]): string {
  return path.join(...paths);
}

/**
 * Resolve paths
 */
export function resolvePath(...paths: string[]): string {
  return path.resolve(...paths);
}

/**
 * Get directory name
 */
export function getDirName(filePath: string): string {
  return path.dirname(filePath);
}

/**
 * Get base name
 */
export function getBaseName(filePath: string, ext?: string): string {
  return path.basename(filePath, ext);
}

/**
 * Get extension name
 */
export function getExtName(filePath: string): string {
  return path.extname(filePath);
}

/**
 * Normalize path
 */
export function normalizePath(filePath: string): string {
  return path.normalize(filePath);
}
