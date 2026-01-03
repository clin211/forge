import { ValidatorFn } from '../types';

/**
 * Validator registry
 */
export class ValidatorRegistry {
  private validators: Map<string, ValidatorFn> = new Map();

  constructor() {
    this.registerBuiltins();
  }

  /**
   * Register validator
   */
  register(name: string, fn: ValidatorFn): void {
    this.validators.set(name, fn);
  }

  /**
   * Get validator
   */
  get(name: string): ValidatorFn | undefined {
    return this.validators.get(name);
  }

  /**
   * Check if validator exists
   */
  has(name: string): boolean {
    return this.validators.has(name);
  }

  /**
   * List all validators
   */
  list(): string[] {
    return Array.from(this.validators.keys());
  }

  /**
   * Register built-in validators
   */
  private registerBuiltins(): void {
    // Required
    this.register('required', (input: any) => {
      if (typeof input === 'string') {
        return input.trim().length > 0 || '该字段不能为空';
      }
      return input != null || '该字段不能为空';
    });

    // Email
    this.register('email', (input: string) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(input) || '请输入有效的邮箱地址';
    });

    // URL
    this.register('url', (input: string) => {
      try {
        new URL(input);
        return true;
      } catch {
        return '请输入有效的 URL';
      }
    });

    // Go module path
    this.register('modulePath', (input: string) => {
      const moduleRegex = /^([a-z0-9-]+\.)+[a-z0-9-]+(\/[a-z0-9-]+)+$/;
      return moduleRegex.test(input) || '请输入有效的 Go module 路径 (如: github.com/org/repo)';
    });

    // Project name
    this.register('projectName', (input: string) => {
      const nameRegex = /^[a-z0-9-]+$/;
      return nameRegex.test(input) || '项目名称只能包含小写字母、数字和连字符';
    });

    // Semantic version
    this.register('semver', (input: string) => {
      const semverRegex = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?(\+[a-zA-Z0-9.]+)?$/;
      return semverRegex.test(input) || '请输入有效的语义化版本号 (如: 1.0.0)';
    });

    // Port number
    this.register('port', (input: string) => {
      const port = parseInt(input, 10);
      if (isNaN(port)) return '请输入有效的数字';
      if (port < 1 || port > 65535) return '端口号必须在 1-65535 之间';
      return true;
    });

    // Min length (factory)
    this.register('min', (input: any) => {
      if (typeof input !== 'string') return '输入必须是字符串';
      return true; // Actual min checking done by custom validator
    });

    // Max length (factory)
    this.register('max', (input: any) => {
      if (typeof input !== 'string') return '输入必须是字符串';
      return true; // Actual max checking done by custom validator
    });
  }
}

/**
 * Global validator registry
 */
export const validatorRegistry = new ValidatorRegistry();

/**
 * Get validator function
 */
export function getValidator(nameOrFn: string | ValidatorFn): ValidatorFn {
  if (typeof nameOrFn === 'function') {
    return nameOrFn;
  }

  const validator = validatorRegistry.get(nameOrFn);
  if (!validator) {
    throw new Error(`未找到校验器: ${nameOrFn}`);
  }

  return validator;
}
