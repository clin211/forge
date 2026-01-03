import path from 'path';
import { Template, ConditionalFileRule } from '../../types';
import { globFiles } from '../../utils/files';
import { evaluator } from '../../prompts/evaluators';

/**
 * File filter
 */
export class FileFilter {
  /**
   * Filter files that should be included
   */
  async filterFiles(
    template: Template,
    variables: Record<string, string>,
    answers: Record<string, any>,
    templateSourceDir: string
  ): Promise<Set<string>> {
    const included = new Set<string>();

    // If no conditional rules, include all files
    if (!template.meta.conditionalFiles || template.meta.conditionalFiles.length === 0) {
      const allFiles = await globFiles('**/*', {
        cwd: templateSourceDir,
        dot: true,
        nodir: true,
      });
      for (const file of allFiles) {
        included.add(file);
      }
      return included;
    }

    // Apply conditional rules
    for (const rule of template.meta.conditionalFiles) {
      const shouldInclude = this.evaluateCondition(rule.condition, answers);
      if (shouldInclude) {
        for (const pattern of rule.files) {
          const matches = await globFiles(pattern, {
            cwd: templateSourceDir,
            nodir: true,
          });
          for (const file of matches) {
            included.add(file);
          }
        }
      }
    }

    // Add base files (not in any conditional rule)
    await this.addBaseFiles(templateSourceDir, included);

    return included;
  }

  /**
   * Evaluate condition
   */
  private evaluateCondition(condition: string, answers: Record<string, any>): boolean {
    return evaluator.evaluate(condition, answers);
  }

  /**
   * Add base files
   */
  private async addBaseFiles(templateSourceDir: string, included: Set<string>): Promise<void> {
    const allFiles = await globFiles('**/*', {
      cwd: templateSourceDir,
      dot: true,
      nodir: true,
    });

    // Add files not covered by conditional rules
    for (const file of allFiles) {
      if (!included.has(file)) {
        included.add(file);
      }
    }
  }

  /**
   * Check if file should be included
   */
  shouldInclude(file: string, included: Set<string>): boolean {
    // Empty string means the root directory, always include it
    if (file === '' || file === '.') {
      return true;
    }
    // Check if file is directly included
    if (included.has(file)) {
      return true;
    }
    // Check if this is a parent directory of any included file
    // This ensures directories are copied so their contents can be copied too
    for (const includedFile of included) {
      if (includedFile.startsWith(file + '/')) {
        return true;
      }
    }
    return false;
  }
}
