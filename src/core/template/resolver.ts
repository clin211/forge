import { TemplateMeta, PromptAnswers } from '../../types';
import { renderTemplate } from '../../utils/template';
import { getGitUser, getGitEmail, getOS, getArch } from '../../utils';

/**
 * Variable context
 */
export interface VariableContext {
  projectName: string;
  gitUser: string;
  gitEmail: string;
  OS: string;
  arch: string;
  answers: PromptAnswers;
}

/**
 * Variable resolver
 */
export class VariableResolver {
  /**
   * Resolve all variables
   */
  async resolve(meta: TemplateMeta, context: VariableContext): Promise<Record<string, string>> {
    const variables: Record<string, string> = {};

    // 1. Add base context variables
    variables.projectName = context.projectName;
    variables.gitUser = context.gitUser;
    variables.gitEmail = context.gitEmail;
    variables.OS = context.OS;
    variables.arch = context.arch;

    // 2. Add user answers
    for (const [key, value] of Object.entries(context.answers)) {
      if (typeof value === 'string') {
        variables[key] = value;
      } else if (typeof value === 'boolean') {
        variables[key] = String(value);
      } else if (Array.isArray(value)) {
        variables[key] = value.join(',');
      } else {
        variables[key] = String(value);
      }
    }

    // 3. Resolve template-defined variables
    if (meta.variables) {
      for (const [key, template] of Object.entries(meta.variables)) {
        try {
          variables[key] = await this.evaluateTemplate(template, variables);
        } catch (error) {
          throw new Error(`变量解析失败 [${key}]: ${error}`);
        }
      }
    }

    // 4. Validate variable reference integrity
    this.validateVariables(variables, meta);

    return variables;
  }

  /**
   * Evaluate template expression
   */
  private async evaluateTemplate(
    template: string,
    context: Record<string, string>
  ): Promise<string> {
    return renderTemplate(template, context);
  }

  /**
   * Validate variable reference integrity
   */
  private validateVariables(variables: Record<string, string>, meta: TemplateMeta): void {
    // Check for unresolved variable references
    const unresolvedPattern = /{{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*}}/g;

    for (const [key, value] of Object.entries(variables)) {
      const unresolved: string[] = [];
      let match;

      while ((match = unresolvedPattern.exec(value)) !== null) {
        const varName = match[1];
        if (!(varName in variables)) {
          unresolved.push(varName);
        }
      }

      if (unresolved.length > 0) {
        throw new Error(`变量 [${key}] 包含未解析的引用: ${unresolved.join(', ')}`);
      }
    }
  }

  /**
   * Get default context
   */
  static async createDefaultContext(projectName: string): Promise<VariableContext> {
    const [gitUser, gitEmail] = await Promise.all([getGitUser(), getGitEmail()]);

    return {
      projectName,
      gitUser,
      gitEmail,
      OS: getOS(),
      arch: getArch(),
      answers: {},
    };
  }

  /**
   * Merge context
   */
  static mergeContext(base: VariableContext, answers: PromptAnswers): VariableContext {
    return {
      ...base,
      answers: { ...base.answers, ...answers },
    };
  }

  /**
   * Preview variables (without full validation)
   */
  async preview(
    meta: TemplateMeta,
    context: Partial<VariableContext>
  ): Promise<Record<string, string>> {
    const fullContext: VariableContext = {
      projectName: context.projectName || '{{projectName}}',
      gitUser: context.gitUser || '{{gitUser}}',
      gitEmail: context.gitEmail || '{{gitEmail}}',
      OS: context.OS || getOS(),
      arch: context.arch || getArch(),
      answers: context.answers || {},
    };

    return this.resolve(meta, fullContext);
  }

  /**
   * Get variable list
   */
  listVariables(meta: TemplateMeta): string[] {
    const variables = new Set<string>([
      'projectName',
      'gitUser',
      'gitEmail',
      'OS',
      'arch',
    ]);

    // Add variable names from prompts
    for (const prompt of meta.prompts) {
      variables.add(prompt.name);
    }

    // Add custom variables
    if (meta.variables) {
      for (const key of Object.keys(meta.variables)) {
        variables.add(key);
      }
    }

    return Array.from(variables);
  }

  /**
   * Extract variables used in template
   */
  extractVariables(template: string): Set<string> {
    const variables = new Set<string>();
    const pattern = /{{\s*([a-zA-Z_][a-zA-Z0-9_]*)/g;

    let match;
    while ((match = pattern.exec(template)) !== null) {
      // Filter out filter syntax
      const varName = match[1].split('|')[0].trim();
      variables.add(varName);
    }

    return variables;
  }

  /**
   * Check circular dependencies
   */
  checkCircularDependencies(meta: TemplateMeta): {
    hasCycle: boolean;
    cycles: string[][];
  } {
    const graph = new Map<string, string[]>();
    const allVars = this.listVariables(meta);

    // Build dependency graph
    if (meta.variables) {
      for (const [key, template] of Object.entries(meta.variables)) {
        const deps = this.extractVariables(template);
        graph.set(key, Array.from(deps));
      }
    }

    // Detect cycles
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (node: string, path: string[]): boolean => {
      if (recursionStack.has(node)) {
        const cycleStart = path.indexOf(node);
        cycles.push([...path.slice(cycleStart), node]);
        return true;
      }

      if (visited.has(node)) {
        return false;
      }

      visited.add(node);
      recursionStack.add(node);

      const deps = graph.get(node) || [];
      for (const dep of deps) {
        if (allVars.includes(dep)) {
          if (dfs(dep, [...path, node])) {
            return true;
          }
        }
      }

      recursionStack.delete(node);
      return false;
    };

    for (const varName of allVars) {
      if (!visited.has(varName)) {
        dfs(varName, []);
      }
    }

    return {
      hasCycle: cycles.length > 0,
      cycles,
    };
  }
}

/**
 * Create variable resolver
 */
export function createVariableResolver(): VariableResolver {
  return new VariableResolver();
}
