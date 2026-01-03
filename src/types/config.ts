/**
 * Forge configuration
 */
export interface ForgeConfig {
  templates?: string[];
  defaultTemplate?: string;
  presets?: Record<string, PresetConfig>;
  registry?: string;
  verbosity?: 'silent' | 'normal' | 'verbose';
}

/**
 * Preset configuration
 */
export interface PresetConfig {
  template: string;
  answers: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

/**
 * CLI options
 */
export interface CliOptions {
  name?: string;
  template?: string;
  preset?: string;
  config?: string;
  force?: boolean;
  offline?: boolean;
  verbose?: boolean;
  yes?: boolean;
}

/**
 * Create options
 */
export interface CreateOptions extends CliOptions {
  name: string;
  template: string;
  outputPath?: string;
  answers?: Record<string, any>;
}

/**
 * Template list options
 */
export interface TemplateListOptions {
  category?: string;
  tag?: string;
  json?: boolean;
}

/**
 * Template info options
 */
export interface TemplateInfoOptions {
  name: string;
  json?: boolean;
}
