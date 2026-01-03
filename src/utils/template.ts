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
 * Register custom helpers
 */
export function registerHelpers(): void {
  // String conversions
  Handlebars.registerHelper('kebabcase', (str: string) => toKebabCase(str));
  Handlebars.registerHelper('snakecase', (str: string) => toSnakeCase(str));
  Handlebars.registerHelper('pascalcase', (str: string) => toPascalCase(str));
  Handlebars.registerHelper('camelcase', (str: string) => toCamelCase(str));

  // Path parsing
  Handlebars.registerHelper('orgpart', (str: string) => extractOrgPart(str));
  Handlebars.registerHelper('namepart', (str: string) => extractNamePart(str));

  // Conditional logic
  Handlebars.registerHelper('eq', (a: any, b: any) => a === b);
  Handlebars.registerHelper('ne', (a: any, b: any) => a !== b);
  Handlebars.registerHelper('gt', (a: any, b: any) => a > b);
  Handlebars.registerHelper('lt', (a: any, b: any) => a < b);
  Handlebars.registerHelper('gte', (a: any, b: any) => a >= b);
  Handlebars.registerHelper('lte', (a: any, b: any) => a <= b);

  // Logical operations
  Handlebars.registerHelper('and', (...args: any[]) => {
    // Last arg is options, exclude it
    return args.slice(0, -1).every(Boolean);
  });
  Handlebars.registerHelper('or', (...args: any[]) => {
    return args.slice(0, -1).some(Boolean);
  });
  Handlebars.registerHelper('not', (value: any) => !value);

  // Default value
  Handlebars.registerHelper('default', (value: any, defaultValue: any) => {
    return value ?? defaultValue;
  });
}

// Register all helpers on initialization
registerHelpers();

/**
 * Render template
 */
export function renderTemplate(template: string, context: Record<string, any>): string {
  const compiled = Handlebars.compile(template);
  return compiled(context);
}

/**
 * Batch render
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
 * Check if template contains variables
 */
export function hasVariables(template: string): boolean {
  return /{{.+?}}/.test(template);
}
