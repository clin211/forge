import { Template } from './template';
import { PromptAnswers } from './prompt';

/**
 * Generate options
 */
export interface GenerateOptions {
  name: string;
  template: string;
  outputPath?: string;
  answers?: Record<string, any>;
  force?: boolean;
  offline?: boolean;
}

/**
 * Generate context
 */
export interface GenerateContext {
  template: Template;
  variables: Record<string, string>;
  answers: PromptAnswers;
  outputPath: string;
  workDir: string;
}

/**
 * Generate result
 */
export interface GenerateResult {
  success: boolean;
  outputPath: string;
  filesCreated: string[];
  filesModified: string[];
  filesRenamed: string[];
  commandsRun: string[];
  errors?: Error[];
}

/**
 * File operation result
 */
export interface FileOperation {
  action: 'copy' | 'replace' | 'rename' | 'delete';
  path: string;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
}

/**
 * Progress callback
 */
export type ProgressCallback = (progress: GenerateProgress) => void;

/**
 * Generate progress
 */
export interface GenerateProgress {
  step: string;
  current: number;
  total: number;
  message: string;
}

/**
 * Generate task
 */
export interface GenerateTask {
  name: string;
  task: (ctx: GenerateContext) => Promise<void>;
  skip?: (ctx: GenerateContext) => boolean;
}
