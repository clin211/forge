import path from 'path';
import fs from 'fs-extra';
import { Template, ReplacementRule } from '../../types';
import { logger } from '../../utils';
import { globFiles } from '../../utils/files';

/**
 * Replace result
 */
export interface ReplaceResult {
  file: string;
  replacements: number;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
}

/**
 * Content replacer
 */
export class ContentReplacer {
  /**
   * Execute all replacement rules
   */
  async replace(
    template: Template,
    variables: Record<string, string>,
    targetDir: string
  ): Promise<ReplaceResult[]> {
    const results: ReplaceResult[] = [];

    for (const rule of template.meta.replacements) {
      const ruleResults = await this.applyRule(rule, variables, targetDir, template.path);
      results.push(...ruleResults);
    }

    return results;
  }

  /**
   * Apply single replacement rule
   */
  private async applyRule(
    rule: ReplacementRule,
    variables: Record<string, string>,
    targetDir: string,
    templateDir: string
  ): Promise<ReplaceResult[]> {
    // Find matching files
    // Support multiple patterns separated by comma or use the single pattern
    const patterns = rule.pattern.includes(',')
      ? rule.pattern.split(',').map((p: string) => p.trim())
      : [rule.pattern];

    // Collect all unique files
    const fileSet = new Set<string>();
    for (const pattern of patterns) {
      const files = await globFiles(pattern, { cwd: targetDir });
      for (const file of files) {
        fileSet.add(file);
      }
    }

    const results: ReplaceResult[] = [];

    for (const file of fileSet) {
      // Skip protobuf generated files - they contain encoded descriptors
      // that should not be modified by string replacement
      if (file.endsWith('.pb.go') || file.endsWith('.pb.gw.go')) {
        continue;
      }

      const result = await this.replaceFile(
        path.join(targetDir, file),
        rule.rules,
        variables,
        rule.useRegex
      );
      results.push(result);
    }

    return results;
  }

  /**
   * Replace single file
   */
  private async replaceFile(
    filePath: string,
    rules: any[],
    variables: Record<string, string>,
    useRegex: boolean = false
  ): Promise<ReplaceResult> {
    try {
      let content = await fs.readFile(filePath, 'utf-8');
      let replaced = 0;

      for (const rule of rules) {
        const from = this.renderValue(rule.from, variables);
        const to = this.renderValue(rule.to, variables);
        const ruleUseRegex = rule.useRegex ?? useRegex;

        if (ruleUseRegex) {
          const flags = rule.flags || 'g';
          const regex = new RegExp(from, flags);
          const matches = content.match(regex);
          if (matches) {
            replaced += matches.length;
          }
          content = content.replace(regex, to);
        } else {
          const count = (content.match(new RegExp(this.escapeRegex(from), 'g')) || []).length;
          replaced += count;
          content = content.split(from).join(to);
        }
      }

      if (replaced > 0) {
        await fs.writeFile(filePath, content, 'utf-8');
        logger.debug(`替换 ${replaced} 处: ${filePath}`);
      }

      return {
        file: filePath,
        replacements: replaced,
        status: 'success',
      };
    } catch (error) {
      return {
        file: filePath,
        replacements: 0,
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

  /**
   * Escape regex special characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
