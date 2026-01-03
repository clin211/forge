import path from 'path';
import fs from 'fs-extra';
import { execSync } from 'child_process';
import { TemplateSource } from '../../types';
import { DIRS } from '../../constants';
import { pathExists } from '../../utils/files';
import { logger } from '../../utils/logger';

/**
 * Template source type
 */
export enum SourceType {
  GIT = 'git',
  LOCAL = 'local',
  CACHED = 'cached',
}

/**
 * Git template source info
 */
export interface GitSourceInfo {
  url: string;
  branch?: string;
  commit?: string;
}

/**
 * Template source resolver
 * Supports cloning from GitHub and loading from local cache
 */
export class SourceResolver {
  private userDir: string;

  constructor(userDir?: string) {
    this.userDir = userDir || DIRS.USER_TEMPLATES;
  }

  /**
   * Ensure templates directory exists
   */
  private async ensureDir(): Promise<void> {
    await fs.ensureDir(this.userDir);
  }

  /**
   * Parse Git URL to extract template name
   */
  private parseGitName(url: string): string {
    // Remove .git suffix
    let cleanUrl = url.replace(/\.git$/, '');

    // Extract name from URL
    // https://github.com/clin211/gin-enterprise-template -> gin-enterprise-template
    // git@github.com:clin211/gin-enterprise-template -> gin-enterprise-template
    const parts = cleanUrl.split(/[\/:]/);
    const name = parts[parts.length - 1];

    return name;
  }

  /**
   * Check if string is a Git URL
   */
  private isGitUrl(source: string): boolean {
    const gitPatterns = [
      /^https?:\/\/.*\.git$/,
      /^git@.*:.*\.git$/,
      /^git:\/\/.*/,
      /^github\.com\/.*/,
      /^gitlab\.com\/.*/,
      // Also accept GitHub URLs without .git
      /^https?:\/\/github\.com\/[^\/]+\/[^\/]+$/,
    ];

    return gitPatterns.some((pattern) => pattern.test(source));
  }

  /**
   * Parse Git URL with optional branch
   * Supports: url#branch or url@branch format
   */
  private parseGitUrl(source: string): { url: string; branch?: string } {
    let url = source;
    let branch: string | undefined;

    // Check for url#branch or url@branch
    const hashMatch = source.match(/^(.+?)#(.+)$/);
    const atMatch = source.match(/^(.+?)@(.+)$/);

    if (hashMatch) {
      url = hashMatch[1];
      branch = hashMatch[2];
    } else if (atMatch) {
      url = atMatch[1];
      branch = atMatch[2];
    }

    // Ensure URL ends with .git for cloning
    if (!url.endsWith('.git') && !url.includes('github.com')) {
      url += '.git';
    }

    return { url, branch };
  }

  /**
   * Clone template from Git
   */
  async cloneFromGit(
    gitUrl: string,
    name?: string
  ): Promise<{ name: string; path: string; sourceInfo: GitSourceInfo }> {
    await this.ensureDir();

    const { url, branch } = this.parseGitUrl(gitUrl);
    const templateName = name || this.parseGitName(url);
    const targetPath = path.join(this.userDir, templateName);

    // Check if template already exists
    if (await pathExists(targetPath)) {
      throw new Error(`模板 "${templateName}" 已存在，请先删除或使用 "forge template update ${templateName}" 更新`);
    }

    logger.info(`正在克隆模板: ${url}`);

    try {
      // Build git clone command
      const args = ['clone', '--depth', '1'];

      if (branch) {
        args.push('--branch', branch);
      }

      args.push(url, targetPath);

      // Execute git clone
      execSync(`git ${args.join(' ')}`, {
        stdio: 'inherit',
        cwd: this.userDir,
      });

      logger.info(`模板已克隆到: ${targetPath}`);

      return {
        name: templateName,
        path: targetPath,
        sourceInfo: { url, branch },
      };
    } catch (error) {
      // Clean up partial clone
      if (await pathExists(targetPath)) {
        await fs.remove(targetPath);
      }
      throw new Error(`克隆模板失败: ${error}`);
    }
  }

  /**
   * Update an existing template from Git
   */
  async updateTemplate(name: string): Promise<void> {
    const targetPath = path.join(this.userDir, name);

    if (!(await pathExists(targetPath))) {
      throw new Error(`模板 "${name}" 不存在`);
    }

    logger.info(`正在更新模板: ${name}`);

    try {
      // Fetch and pull latest changes
      execSync('git fetch --depth=1 origin && git reset --hard origin/HEAD', {
        stdio: 'inherit',
        cwd: targetPath,
      });

      logger.info(`模板已更新: ${name}`);
    } catch (error) {
      throw new Error(`更新模板失败: ${error}`);
    }
  }

  /**
   * Remove a template
   */
  async removeTemplate(name: string): Promise<void> {
    const targetPath = path.join(this.userDir, name);

    if (!(await pathExists(targetPath))) {
      throw new Error(`模板 "${name}" 不存在`);
    }

    await fs.remove(targetPath);
    logger.info(`模板已删除: ${name}`);
  }

  /**
   * Resolve template source
   */
  async resolve(source: string): Promise<TemplateSource> {
    // Check if it's a Git URL
    if (this.isGitUrl(source)) {
      return {
        type: SourceType.GIT,
        url: source,
      };
    }

    // Check if it's an existing cached template
    const cachedPath = path.join(this.userDir, source);
    if (await pathExists(cachedPath)) {
      const metaPath = path.join(cachedPath, 'meta.json');
      if (await pathExists(metaPath)) {
        return {
          type: SourceType.CACHED,
          path: cachedPath,
        };
      }
    }

    // Check if it's a local path
    if (await pathExists(source)) {
      return {
        type: SourceType.LOCAL,
        path: path.resolve(source),
      };
    }

    throw new Error(`无法解析模板来源: ${source}`);
  }

  /**
   * Get template directory path
   */
  async resolvePath(source: string): Promise<string> {
    const resolved = await this.resolve(source);

    if (resolved.path) {
      return resolved.path;
    }

    // For Git sources, need to clone first
    if (resolved.type === SourceType.GIT) {
      const cloned = await this.cloneFromGit(resolved.url!);
      return cloned.path;
    }

    throw new Error(`无法获取模板路径: ${source}`);
  }

  /**
   * List all available template names (from cache)
   */
  async listAvailable(): Promise<string[]> {
    await this.ensureDir();

    const templates: string[] = [];

    try {
      const dirs = await fs.readdir(this.userDir);
      for (const dir of dirs) {
        // Skip hidden files
        if (dir.startsWith('.')) continue;

        const metaPath = path.join(this.userDir, dir, 'meta.json');
        if (await pathExists(metaPath)) {
          templates.push(dir);
        }
      }
    } catch {
      // Directory doesn't exist yet
    }

    return templates;
  }

  /**
   * Get user templates directory
   */
  getUserDir(): string {
    return this.userDir;
  }
}
