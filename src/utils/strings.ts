/**
 * String utility functions
 */

/**
 * Convert to kebab-case
 * @example "HelloWorld" -> "hello-world"
 */
export function toKebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

/**
 * Convert to snake_case
 * @example "HelloWorld" -> "hello_world"
 */
export function toSnakeCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
}

/**
 * Convert to PascalCase
 * @example "hello-world" -> "HelloWorld"
 */
export function toPascalCase(str: string): string {
  return str
    .replace(/[-_\s](.)/g, (_, c) => c.toUpperCase())
    .replace(/^(.)/, (_, c) => c.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * Convert to camelCase
 * @example "HelloWorld" -> "helloWorld"
 */
export function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/**
 * Extract org part from Go module path
 * @example "github.com/org/repo" -> "org"
 */
export function extractOrgPart(modulePath: string): string {
  const parts = modulePath.split('/');
  if (parts.length >= 2) {
    return parts[1];
  }
  return parts[0];
}

/**
 * Extract name part from Go module path
 * @example "github.com/org/repo" -> "repo"
 */
export function extractNamePart(modulePath: string): string {
  const parts = modulePath.split('/');
  return parts[parts.length - 1];
}

/**
 * Capitalize first letter
 */
export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Uncapitalize first letter
 */
export function uncapitalize(str: string): string {
  return str.charAt(0).toLowerCase() + str.slice(1);
}

/**
 * Truncate string
 */
export function truncate(str: string, length: number, suffix: string = '...'): string {
  if (str.length <= length) {
    return str;
  }
  return str.slice(0, length - suffix.length) + suffix;
}

/**
 * Remove prefix
 */
export function removePrefix(str: string, prefix: string): string {
  if (str.startsWith(prefix)) {
    return str.slice(prefix.length);
  }
  return str;
}

/**
 * Remove suffix
 */
export function removeSuffix(str: string, suffix: string): string {
  if (str.endsWith(suffix)) {
    return str.slice(0, -suffix.length);
  }
  return str;
}

/**
 * Generate random string
 */
export function randomString(length: number = 8): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Check if valid project name
 */
export function isValidProjectName(name: string): boolean {
  return /^[a-z0-9-]+$/.test(name);
}

/**
 * Sanitize filename (remove illegal characters)
 */
export function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Trim whitespace
 */
export function trim(str: string): string {
  return str.trim();
}

/**
 * Convert to lowercase
 */
export function lowercase(str: string): string {
  return str.toLowerCase();
}

/**
 * Convert to uppercase
 */
export function uppercase(str: string): string {
  return str.toUpperCase();
}
