import path from 'path';
import fs from 'fs-extra';
import { Template } from '../../types';
import { logger } from '../../utils';

/**
 * Rename result
 */
export interface RenameResult {
  from: string;
  to: string;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
}

/**
 * File renamer
 */
export class FileRenamer {
  /**
   * Execute all rename rules
   */
  async rename(
    template: Template,
    variables: Record<string, string>,
    targetDir: string
  ): Promise<RenameResult[]> {
    const results: RenameResult[] = [];

    for (const rule of template.meta.renames || []) {
      const result = await this.applyRule(rule, variables, targetDir);
      if (result) {
        results.push(result);
      }
    }

    return results;
  }

  /**
   * Apply single rename rule
   */
  private async applyRule(
    rule: { from: string; to: string },
    variables: Record<string, string>,
    targetDir: string
  ): Promise<RenameResult | null> {
    const fromPath = path.join(targetDir, rule.from);
    const toPath = path.join(targetDir, this.renderValue(rule.to, variables));

    // Check if source exists
    if (!(await fs.pathExists(fromPath))) {
      logger.debug(`跳过不存在的文件: ${fromPath}`);
      return {
        from: fromPath,
        to: toPath,
        status: 'skipped',
      };
    }

    // Check if target already exists
    if (await fs.pathExists(toPath)) {
      logger.debug(`目标已存在，跳过: ${toPath}`);
      return {
        from: fromPath,
        to: toPath,
        status: 'skipped',
      };
    }

    try {
      await fs.move(fromPath, toPath);
      logger.debug(`重命名: ${rule.from} -> ${path.basename(toPath)}`);
      return {
        from: fromPath,
        to: toPath,
        status: 'success',
      };
    } catch (error) {
      return {
        from: fromPath,
        to: toPath,
        status: 'failed',
        error: error as Error,
      };
    }
  }

  /**
   * Render value (replace variables)
   */
  private renderValue(value: string, variables: Record<string, string>): string {
    let result = value;

    for (const [key, val] of Object.entries(variables)) {
      result = result.split(`{{${key}}}`).join(val);
      result = result.split(`{{ ${key} }}`).join(val);
    }

    return result;
  }
}
