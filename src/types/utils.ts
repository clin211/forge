/**
 * Deep partial
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Value or Promise
 */
export type MaybePromise<T> = T | Promise<T>;

/**
 * Optional Promise
 */
export type Async<T> = T | Promise<T>;

/**
 * Error type
 */
export class ForgeError extends Error {
  code: string;
  details?: any;

  constructor(message: string, code: string, details?: any) {
    super(message);
    this.name = 'ForgeError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Error code
 */
export enum ErrorCode {
  // Template errors
  TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND',
  TEMPLATE_INVALID = 'TEMPLATE_INVALID',
  TEMPLATE_LOAD_FAILED = 'TEMPLATE_LOAD_FAILED',

  // Configuration errors
  CONFIG_INVALID = 'CONFIG_INVALID',
  CONFIG_LOAD_FAILED = 'CONFIG_LOAD_FAILED',

  // Generation errors
  GENERATE_FAILED = 'GENERATE_FAILED',
  FILE_COPY_FAILED = 'FILE_COPY_FAILED',
  FILE_REPLACE_FAILED = 'FILE_REPLACE_FAILED',
  FILE_RENAME_FAILED = 'FILE_RENAME_FAILED',

  // Hook errors
  HOOK_EXEC_FAILED = 'HOOK_EXEC_FAILED',

  // Validation errors
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  INVALID_INPUT = 'INVALID_INPUT',

  // System errors
  PROJECT_EXISTS = 'PROJECT_EXISTS',
  DIRECTORY_NOT_EMPTY = 'DIRECTORY_NOT_EMPTY',
  GIT_NOT_FOUND = 'GIT_NOT_FOUND',
}

/**
 * Result type
 */
export type Result<T, E = Error> = {
  success: true;
  data: T;
} | {
  success: false;
  error: E;
};
