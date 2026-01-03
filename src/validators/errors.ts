/**
 * Validation error
 */
export class ValidationError extends Error {
  code: string;
  errors: AJVError[];

  constructor(message: string, errors: AJVError[]) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION_ERROR';
    this.errors = errors;
  }

  /**
   * Format error messages
   */
  format(): string {
    return this.errors
      .map((err, i) => {
        return `[${i + 1}] ${err.instancePath || 'root'}: ${err.message}`;
      })
      .join('\n');
  }

  /**
   * Get first error
   */
  first(): AJVError | undefined {
    return this.errors[0];
  }
}

/**
 * AJV error type
 */
export interface AJVError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  params: Record<string, any>;
  message?: string;
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors?: AJVError[];
}

/**
 * Validation options
 */
export interface ValidateOptions {
  strict?: boolean;
  allowAdditional?: boolean;
}
