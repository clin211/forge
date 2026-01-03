import inquirer from 'inquirer';
import type { Question } from 'inquirer';
import { TemplateMeta, PromptConfig, PromptAnswers, PromptContext } from '../types';
import { renderTemplate } from '../utils/template';
import { evaluator } from './evaluators';
import { getValidator } from './validators';
import { getFilter } from './filters';

/**
 * Build options
 */
export interface BuildOptions {
  skipMissing?: boolean;
  defaults?: Record<string, any>;
}

/**
 * Prompt builder
 */
export class PromptBuilder {
  /**
   * Build and execute interactive form
   */
  async collect(
    meta: TemplateMeta,
    context: PromptContext,
    options: BuildOptions = {}
  ): Promise<PromptAnswers> {
    const answers: PromptAnswers = { ...options.defaults };

    // Build questions list
    const questions = this.buildQuestions(meta, context, answers, options);

    if (questions.length === 0) {
      return answers;
    }

    // Execute interactive collection
    const responses = await inquirer.prompt(questions);

    return { ...answers, ...responses };
  }

  /**
   * Build questions list
   */
  private buildQuestions(
    meta: TemplateMeta,
    context: PromptContext,
    currentAnswers: PromptAnswers,
    options: BuildOptions
  ): Question[] {
    const questions: Question[] = [];

    for (const prompt of meta.prompts) {
      // Skip already provided answers
      if (prompt.name in currentAnswers) {
        continue;
      }

      // Check condition
      if (prompt.when) {
        if (!this.evaluateWhen(prompt.when, currentAnswers)) {
          continue;
        }
      }

      const question = this.buildQuestion(prompt, context, currentAnswers, options);
      questions.push(question as Question);
    }

    return questions;
  }

  /**
   * Build single question
   */
  private buildQuestion(
    prompt: PromptConfig,
    context: PromptContext,
    currentAnswers: PromptAnswers,
    options: BuildOptions
  ): Record<string, any> {
    // Render default value
    const defaultVal = this.renderDefault(prompt.default, context, currentAnswers);

    // Basic question config
    const question: Record<string, any> = {
      name: prompt.name,
      type: this.mapPromptType(prompt.type),
      message: this.renderTemplate(prompt.message, context, currentAnswers),
      default: defaultVal,
    };

    // Add validator
    if (prompt.validate) {
      question.validate = this.getValidator(prompt.validate);
    }

    // Add filter
    if (prompt.transform) {
      question.filter = this.getFilter(prompt.transform);
    }

    // Handle choice types
    if (prompt.type === 'list' || prompt.type === 'checkbox') {
      if (prompt.choices) {
        question.choices = this.renderChoices(prompt.choices, context, currentAnswers);
      }
    }

    // Add conditional display (dynamic)
    const originalWhen = prompt.when;
    if (originalWhen) {
      question.when = (answers: any) => {
        return evaluator.evaluate(originalWhen, { ...currentAnswers, ...answers });
      };
    }

    return question;
  }

  /**
   * Map prompt type
   */
  private mapPromptType(type: string): any {
    const validTypes = ['input', 'confirm', 'checkbox', 'list', 'password', 'editor'];
    return validTypes.includes(type) ? type : 'input';
  }

  /**
   * Render default value
   */
  private renderDefault(
    defaultVal: any,
    context: PromptContext,
    answers: PromptAnswers
  ): any {
    if (defaultVal === undefined || defaultVal === null) {
      return undefined;
    }

    if (typeof defaultVal === 'boolean') {
      return defaultVal;
    }

    if (typeof defaultVal === 'string') {
      return this.renderTemplate(defaultVal, context, answers);
    }

    if (Array.isArray(defaultVal)) {
      return defaultVal.map((v) => {
        if (typeof v === 'string') {
          return this.renderTemplate(v, context, answers);
        }
        return v;
      });
    }

    return defaultVal;
  }

  /**
   * Render template string
   */
  private renderTemplate(
    template: string,
    context: PromptContext,
    answers: PromptAnswers
  ): string {
    const fullContext = { ...context, ...answers };
    return renderTemplate(template, fullContext);
  }

  /**
   * Render choices
   */
  private renderChoices(
    choices: any[],
    context: PromptContext,
    answers: PromptAnswers
  ): any[] {
    return choices.map((choice) => {
      if (typeof choice === 'string') {
        return {
          name: this.renderTemplate(choice, context, answers),
          value: this.renderTemplate(choice, context, answers),
        };
      }

      if (choice.value !== undefined) {
        return {
          name: this.renderTemplate(choice.name || choice.value, context, answers),
          value: choice.value,
          description: choice.description,
          disabled: choice.disabled,
        };
      }

      return choice;
    });
  }

  /**
   * Evaluate when condition
   */
  private evaluateWhen(condition: string, answers: PromptAnswers): boolean {
    return evaluator.evaluate(condition, answers);
  }

  /**
   * Get validator function
   */
  private getValidator(nameOrFn: string | Function): any {
    if (typeof nameOrFn === 'function') {
      return nameOrFn;
    }

    const validator = getValidator(nameOrFn);
    return (input: any) => validator(input);
  }

  /**
   * Get filter function
   */
  private getFilter(nameOrFn: string | Function): any {
    if (typeof nameOrFn === 'function') {
      return nameOrFn;
    }

    const filter = getFilter(nameOrFn);
    return (input: any) => filter(input);
  }
}

/**
 * Create prompt builder
 */
export function createPromptBuilder(): PromptBuilder {
  return new PromptBuilder();
}
