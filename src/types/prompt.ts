import { Question } from 'inquirer';

/**
 * Prompt type
 */
export type PromptType = 'input' | 'confirm' | 'checkbox' | 'list' | 'password' | 'editor';

/**
 * Prompt configuration
 */
export interface PromptConfig {
  name: string;
  type: PromptType;
  message: string;
  default?: string | boolean | string[];
  validate?: string | ValidatorFn;
  transform?: string | TransformFn;
  choices?: Choice[];
  when?: string;
  filter?: string | FilterFn;
}

/**
 * Choice
 */
export interface Choice {
  name: string;
  value: any;
  description?: string;
  disabled?: boolean | string;
}

/**
 * Validator function
 */
export type ValidatorFn = (input: any) => boolean | string | Promise<boolean | string>;

/**
 * Filter function
 */
export type FilterFn = (input: any) => any;

/**
 * Transform function
 */
export type TransformFn = (input: any) => any;

/**
 * Built-in validator name
 */
export type BuiltInValidator =
  | 'required'
  | 'email'
  | 'url'
  | 'modulePath'
  | 'projectName'
  | 'semver'
  | 'port';

/**
 * Built-in transform name
 */
export type BuiltInTransform =
  | 'trim'
  | 'lowercase'
  | 'uppercase'
  | 'snakecase'
  | 'kebabcase'
  | 'camelcase'
  | 'pascalcase';

/**
 * Prompt context
 */
export interface PromptContext {
  projectName?: string;
  gitUser?: string;
  gitEmail?: string;
  OS?: string;
  arch?: string;
  [key: string]: any;
}

/**
 * Prompt answers
 */
export type PromptAnswers = Record<string, any>;
