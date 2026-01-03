import path from 'path';
import fs from 'fs-extra';
import { logger } from './utils/logger';
import { CONFIG_FILE, DIRS } from './constants';

/**
 * Template entry in config
 */
export interface TemplateEntry {
  name: string;           // Template name (e.g., "web-gin-proto")
  source: string;         // Git URL or local path
  version?: string;       // Optional version/branch
  addedAt: string;        // ISO timestamp
  updatedAt?: string;     // ISO timestamp
  description?: string;   // Optional description
}

/**
 * Forge global configuration (~/.forge/configs.json)
 */
export interface ForgeConfig {
  // User added templates (keyed by name for deduplication)
  templates?: Record<string, TemplateEntry>;
  // Default template to use
  defaultTemplate?: string;
  // Template registry URL
  registry?: string;
  // User preferences
  preferences?: {
    autoUpdate?: boolean;
    checkUpdateInterval?: number;  // hours
  };
}

/**
 * Loaded config result
 */
export interface LoadedConfig {
  config: ForgeConfig;
  filepath: string;
  isEmpty?: boolean;
}

const DEFAULT_CONFIG: ForgeConfig = {
  templates: {},
  defaultTemplate: undefined,
  registry: undefined,
  preferences: {
    autoUpdate: true,
    checkUpdateInterval: 24,
  },
};

/**
 * Configuration file manager
 * Manages ~/.forge/configs.json for storing user templates and preferences
 */
class ConfigManager {
  private readonly configPath: string;
  private cachedConfig: LoadedConfig | null = null;

  constructor() {
    // Use ~/.forge/configs.json
    this.configPath = CONFIG_FILE;
  }

  /**
   * Get configuration file path
   */
  getConfigPath(): string {
    return this.configPath;
  }

  /**
   * Get user forge directory
   */
  getUserForgeDir(): string {
    return DIRS.USER_FORGE_DIR;
  }

  /**
   * Get user templates cache directory
   */
  getUserTemplatesDir(): string {
    return DIRS.USER_TEMPLATES;
  }

  /**
   * Load configuration from ~/.forge/configs.json
   */
  async load(): Promise<LoadedConfig> {
    if (this.cachedConfig) {
      return this.cachedConfig;
    }

    try {
      const exists = await fs.pathExists(this.configPath);

      if (!exists) {
        // Create default config
        await this.save(DEFAULT_CONFIG);
        this.cachedConfig = {
          config: { ...DEFAULT_CONFIG },
          filepath: this.configPath,
          isEmpty: true,
        };
        return this.cachedConfig;
      }

      const content = await fs.readFile(this.configPath, 'utf-8');
      const config = JSON.parse(content);

      this.cachedConfig = {
        config: { ...DEFAULT_CONFIG, ...config },
        filepath: this.configPath,
        isEmpty: Object.keys(config).length === 0,
      };

      return this.cachedConfig;
    } catch (error) {
      logger.warn(`配置文件读取失败，使用默认配置: ${error}`);
      this.cachedConfig = {
        config: { ...DEFAULT_CONFIG },
        filepath: this.configPath,
        isEmpty: true,
      };
      return this.cachedConfig;
    }
  }

  /**
   * Synchronous load (for cases where async is not available)
   */
  loadSync(): LoadedConfig {
    if (this.cachedConfig) {
      return this.cachedConfig;
    }

    try {
      const exists = fs.existsSync(this.configPath);

      if (!exists) {
        return {
          config: { ...DEFAULT_CONFIG },
          filepath: this.configPath,
          isEmpty: true,
        };
      }

      const content = fs.readFileSync(this.configPath, 'utf-8');
      const config = JSON.parse(content);

      this.cachedConfig = {
        config: { ...DEFAULT_CONFIG, ...config },
        filepath: this.configPath,
        isEmpty: Object.keys(config).length === 0,
      };

      return this.cachedConfig;
    } catch (error) {
      return {
        config: { ...DEFAULT_CONFIG },
        filepath: this.configPath,
        isEmpty: true,
      };
    }
  }

  /**
   * Save configuration to ~/.forge/configs.json
   */
  async save(config: ForgeConfig): Promise<void> {
    try {
      // Ensure directory exists
      const dir = path.dirname(this.configPath);
      await fs.ensureDir(dir);

      // Write config with pretty format
      await fs.writeFile(
        this.configPath,
        JSON.stringify(config, null, 2),
        'utf-8'
      );

      // Update cache
      this.cachedConfig = {
        config,
        filepath: this.configPath,
        isEmpty: false,
      };

      logger.debug(`配置已保存到: ${this.configPath}`);
    } catch (error) {
      throw new Error(`配置保存失败: ${error}`);
    }
  }

  /**
   * Clear configuration cache
   */
  clearCache(): void {
    this.cachedConfig = null;
  }

  /**
   * Add a template to configuration
   */
  async addTemplate(entry: TemplateEntry): Promise<void> {
    const loaded = await this.load();
    const config = loaded.config;

    if (!config.templates) {
      config.templates = {};
    }

    config.templates[entry.name] = {
      ...entry,
      addedAt: entry.addedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.save(config);
  }

  /**
   * Remove a template from configuration
   */
  async removeTemplate(name: string): Promise<boolean> {
    const loaded = await this.load();
    const config = loaded.config;

    if (!config.templates || !config.templates[name]) {
      return false;
    }

    delete config.templates[name];
    await this.save(config);
    return true;
  }

  /**
   * Get a template entry by name
   */
  async getTemplate(name: string): Promise<TemplateEntry | undefined> {
    const loaded = await this.load();
    return loaded.config.templates?.[name];
  }

  /**
   * Get all template entries
   */
  async getAllTemplates(): Promise<TemplateEntry[]> {
    const loaded = await this.load();
    const templates = loaded.config.templates || {};
    return Object.values(templates).sort((a, b) =>
      a.addedAt.localeCompare(b.addedAt)
    );
  }

  /**
   * Check if a template exists
   */
  async hasTemplate(name: string): Promise<boolean> {
    const entry = await this.getTemplate(name);
    return entry !== undefined;
  }
}

export const configManager = new ConfigManager();
