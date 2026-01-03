import { FilterFn } from '../types';
import {
  toKebabCase,
  toSnakeCase,
  toPascalCase,
  toCamelCase,
  trim as stringTrim,
  lowercase,
  uppercase,
} from '../utils';

/**
 * Filter registry
 */
export class FilterRegistry {
  private filters: Map<string, FilterFn> = new Map();

  constructor() {
    this.registerBuiltins();
  }

  /**
   * Register filter
   */
  register(name: string, fn: FilterFn): void {
    this.filters.set(name, fn);
  }

  /**
   * Get filter
   */
  get(name: string): FilterFn | undefined {
    return this.filters.get(name);
  }

  /**
   * Check if filter exists
   */
  has(name: string): boolean {
    return this.filters.has(name);
  }

  /**
   * List all filters
   */
  list(): string[] {
    return Array.from(this.filters.keys());
  }

  /**
   * Register built-in filters
   */
  private registerBuiltins(): void {
    // Trim whitespace
    this.register('trim', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.trim();
    });

    // Convert to lowercase
    this.register('lowercase', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.toLowerCase();
    });

    // Convert to uppercase
    this.register('uppercase', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.toUpperCase();
    });

    // kebab-case
    this.register('kebabcase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toKebabCase(input);
    });

    // snake_case
    this.register('snakecase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toSnakeCase(input);
    });

    // PascalCase
    this.register('pascalcase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toPascalCase(input);
    });

    // camelCase
    this.register('camelcase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toCamelCase(input);
    });

    // Remove all spaces
    this.register('nospace', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.replace(/\s+/g, '');
    });
  }
}

/**
 * Global filter registry
 */
export const filterRegistry = new FilterRegistry();

/**
 * Get filter function
 */
export function getFilter(nameOrFn: string | FilterFn): FilterFn {
  if (typeof nameOrFn === 'function') {
    return nameOrFn;
  }

  const filter = filterRegistry.get(nameOrFn);
  if (!filter) {
    throw new Error(`未找到过滤器: ${nameOrFn}`);
  }

  return filter;
}
