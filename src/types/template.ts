/**
 * Template source
 */
export interface TemplateSource {
  type: 'git' | 'local' | 'cached';
  path?: string;
  url?: string;
  version?: string;
}

/**
 * Template metadata
 */
export interface TemplateMeta {
  $schema?: string;
  name: string;
  displayName: string;
  description: string;
  version: string;
  author: string;
  tags: string[];
  category: string;
  priority: number;
  prompts: PromptConfig[];
  variables?: Record<string, string>;
  replacements: ReplacementRule[];
  renames?: RenameRule[];
  conditionalFiles?: ConditionalFileRule[];
  postCreate?: PostCreateConfig;
  hooks?: HooksConfig;
  source?: TemplateSource;
}

/**
 * Template instance
 */
export interface Template {
  id: string;
  name: string;
  displayName: string;
  description: string;
  version: string;
  author: string;
  tags: string[];
  category: string;
  priority: number;
  path: string;
  meta: TemplateMeta;
  isBuiltin: boolean;
}

/**
 * Template registry
 */
export interface TemplateRegistry {
  templates: Map<string, Template>;
  byCategory: Map<string, Template[]>;
  byTag: Map<string, Template[]>;
}

/**
 * Replacement rule
 */
export interface ReplacementRule {
  pattern: string;
  rules: Replacement[];
  useRegex?: boolean;
}

/**
 * Single replacement
 */
export interface Replacement {
  from: string;
  to: string;
  useRegex?: boolean;
  flags?: string;
}

/**
 * Rename rule
 */
export interface RenameRule {
  from: string;
  to: string;
}

/**
 * Conditional file rule
 */
export interface ConditionalFileRule {
  condition: string;
  files: string[];
}

/**
 * Post-create configuration
 */
export interface PostCreateConfig {
  commands?: string[];
  messages?: string[];
}

/**
 * Project metadata (generated in each created project)
 */
export interface ProjectMeta {
  $schema?: string;
  name: string;
  displayName: string;
  description: string;
  version: string;
  author: string;
  moduleName: string;
  serviceName: string;
  databaseName?: string;
  createdAt: string;
  template: {
    name: string;
    version: string;
    source?: string;
  };
}

// Import dependent types
import { PromptConfig } from './prompt';
import { HooksConfig } from './hooks';
