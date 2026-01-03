import { PromptAnswers } from '../types';

/**
 * Expression evaluator
 */
export class ExpressionEvaluator {
  /**
   * Evaluate condition expression
   * Supported syntax:
   * - variable == value
   * - variable != value
   * - variable
   * - !variable
   */
  evaluate(condition: string, answers: PromptAnswers): boolean {
    const trimmed = condition.trim();

    // Negation
    if (trimmed.startsWith('!')) {
      const varName = trimmed.slice(1).trim();
      return !this.getValue(varName, answers);
    }

    // Equality comparison
    const eqMatch = trimmed.match(/^(\w+)\s*==\s*(.+)$/);
    if (eqMatch) {
      const [, varName, value] = eqMatch;
      return this.getValue(varName, answers) == this.parseValue(value);
    }

    // Inequality comparison
    const neMatch = trimmed.match(/^(\w+)\s*!=\s*(.+)$/);
    if (neMatch) {
      const [, varName, value] = neMatch;
      return this.getValue(varName, answers) != this.parseValue(value);
    }

    // Direct variable
    return !!this.getValue(trimmed, answers);
  }

  /**
   * Get variable value
   */
  private getValue(varName: string, answers: PromptAnswers): any {
    return answers[varName];
  }

  /**
   * Parse value
   */
  private parseValue(value: string): any {
    // Boolean
    if (value === 'true') return true;
    if (value === 'false') return false;

    // Number
    if (/^\d+$/.test(value)) return parseInt(value, 10);
    if (/^\d+\.\d+$/.test(value)) return parseFloat(value);

    // String (remove quotes)
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      return value.slice(1, -1);
    }

    return value;
  }
}

/**
 * Global evaluator instance
 */
export const evaluator = new ExpressionEvaluator();
