import { Template } from './template';
import { PromptAnswers } from './prompt';

/**
 * Hook type
 */
export type HookType =
  | 'preCreate'
  | 'postCreate'
  | 'preCopy'
  | 'postCopy'
  | 'preReplace'
  | 'postReplace'
  | 'preRename'
  | 'postRename';

/**
 * Hook function
 */
export type HookFn<T = any> = (context: T) => void | Promise<void>;

/**
 * Hooks configuration
 */
export interface HooksConfig {
  preCreate?: HookConfig;
  postCreate?: HookConfig;
  preCopy?: HookConfig;
  postCopy?: HookConfig;
  preReplace?: HookConfig;
  postReplace?: HookConfig;
  preRename?: HookConfig;
  postRename?: HookConfig;
}

/**
 * Single hook configuration
 */
export interface HookConfig {
  file?: string;
  script?: string;
}

/**
 * Hook context
 */
export interface HookContext {
  template: Template;
  variables: Record<string, string>;
  answers: PromptAnswers;
  outputPath: string;
  workDir: string;
}

/**
 * Hook execution result
 */
export interface HookResult {
  hook: string;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
  output?: string;
}
