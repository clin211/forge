import Ajv, { ValidateFunction, Schema } from 'ajv';
import addFormats from 'ajv-formats';
import { ValidationError, ValidationResult } from './errors';

/**
 * Schema validator
 */
export class SchemaValidator {
  private ajv: Ajv;
  private cache: Map<string, ValidateFunction> = new Map();

  constructor() {
    this.ajv = new Ajv({
      allErrors: true,
      verbose: true,
      strict: false,
      strictSchema: false,
      validateFormats: true,
      addUsedSchema: false,
    });

    // Add format support
    addFormats(this.ajv);
  }

  /**
   * Compile schema
   */
  compile(name: string, schema: Schema): ValidateFunction {
    if (this.cache.has(name)) {
      return this.cache.get(name)!;
    }

    const validate = this.ajv.compile(schema);
    this.cache.set(name, validate);

    return validate;
  }

  /**
   * Validate data
   */
  validate(schema: Schema | ValidateFunction, data: any): ValidationResult {
    let validateFn: ValidateFunction;

    if (typeof schema === 'function') {
      validateFn = schema;
    } else {
      validateFn = this.ajv.compile(schema);
    }

    const valid = validateFn(data);

    if (valid) {
      return { valid: true };
    }

    return {
      valid: false,
      errors: validateFn.errors || [],
    };
  }

  /**
   * Validate and throw error
   */
  validateOrThrow(schema: Schema | ValidateFunction, data: any, message?: string): void {
    const result = this.validate(schema, data);

    if (!result.valid) {
      throw new ValidationError(message || '数据验证失败', result.errors!);
    }
  }

  /**
   * Add custom format
   */
  addFormat(name: string, format: string | RegExp): void {
    this.ajv.addFormat(name, format);
  }

  /**
   * Add custom keyword
   */
  addKeyword(keyword: string, definition: any): void {
    this.ajv.addKeyword(keyword, definition);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}

/**
 * Global validator instance
 */
export const schemaValidator = new SchemaValidator();
