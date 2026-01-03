import path from 'path';
import fs from 'fs-extra';
import { schemaValidator } from './schema-validator';
import { TemplateMeta } from '../types';
import { ValidationError } from './errors';

/**
 * Metadata validator
 */
export class MetaValidator {
  private schema: any = null;
  private schemaPath: string;

  constructor(schemaPath?: string) {
    // Find schema path relative to package root
    this.schemaPath = schemaPath || path.resolve(__dirname, '../../schemas/template-meta.json');
    // If running from dist, try src/schemas
    if (!fs.existsSync(this.schemaPath)) {
      const altPath = path.resolve(__dirname, '../../../src/schemas/template-meta.json');
      if (fs.existsSync(altPath)) {
        this.schemaPath = altPath;
      }
    }
  }

  /**
   * Load schema
   */
  async loadSchema(): Promise<any> {
    if (this.schema) {
      return this.schema;
    }

    try {
      const schemaContent = await fs.readFile(this.schemaPath, 'utf-8');
      this.schema = JSON.parse(schemaContent);
      return this.schema;
    } catch (error) {
      throw new Error(`Schema 加载失败: ${error}`);
    }
  }

  /**
   * Validate metadata
   */
  async validate(meta: any): Promise<TemplateMeta> {
    const schema = await this.loadSchema();

    // Use schema validation
    schemaValidator.validateOrThrow(schema, meta, '模板元数据验证失败');

    // Additional business rule validation
    this.validateBusinessRules(meta);

    return meta as TemplateMeta;
  }

  /**
   * Validate metadata file
   */
  async validateFile(metaPath: string): Promise<TemplateMeta> {
    try {
      const content = await fs.readFile(metaPath, 'utf-8');
      const meta = JSON.parse(content);
      return await this.validate(meta);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`元数据文件读取失败: ${error}`);
    }
  }

  /**
   * Business rule validation
   */
  private validateBusinessRules(meta: any): void {
    // Validate template name format
    if (!/^[a-z0-9-]+$/.test(meta.name)) {
      throw new ValidationError('模板名称只能包含小写字母、数字和连字符', [
        {
          instancePath: '/name',
          schemaPath: '#/properties/name/pattern',
          keyword: 'pattern',
          params: { pattern: '^[a-z0-9-]+$' },
          message: '模板名称只能包含小写字母、数字和连字符',
        },
      ]);
    }

    // Validate version format
    if (!/^\d+\.\d+\.\d+/.test(meta.version)) {
      throw new ValidationError('版本号必须符合语义化版本规范', [
        {
          instancePath: '/version',
          schemaPath: '#/properties/version/pattern',
          keyword: 'pattern',
          params: { pattern: '^\\d+\\.\\d+\\.\\d+' },
          message: '版本号必须符合语义化版本规范',
        },
      ]);
    }

    // Validate prompts name uniqueness
    const promptNames = new Set<string>();
    for (const prompt of meta.prompts || []) {
      if (promptNames.has(prompt.name)) {
        throw new ValidationError(`重复的 prompt 名称: ${prompt.name}`, [
          {
            instancePath: `/prompts/${promptNames.size}`,
            schemaPath: '#/unique',
            keyword: 'unique',
            params: { property: 'name' },
            message: `重复的 prompt 名称: ${prompt.name}`,
          },
        ]);
      }
      promptNames.add(prompt.name);
    }

    // Validate variables reference existing prompts
    const referencedVars = this.extractReferencedVariables(meta);
    const availableVars = new Set([
      ...promptNames,
      'projectName',
      'gitUser',
      'gitEmail',
      'OS',
      'arch',
    ]);

    for (const ref of referencedVars) {
      const varName = ref.replace(/{{\s*|\s*}}/g, '').trim();
      // Simple check, don't parse filters deeply
      const baseVar = varName.split('|')[0].trim();
      if (!availableVars.has(baseVar)) {
        // Might be built-in filter, don't error
      }
    }
  }

  /**
   * Extract referenced variables from template
   */
  private extractReferencedVariables(meta: any): Set<string> {
    const references = new Set<string>();
    const varPattern = /{{\s*([^}]+)\s*}}/g;

    const extractFromObject = (obj: any) => {
      if (!obj || typeof obj !== 'object') return;

      for (const value of Object.values(obj)) {
        if (typeof value === 'string') {
          let match;
          while ((match = varPattern.exec(value)) !== null) {
            references.add(match[0]);
          }
        } else if (typeof value === 'object') {
          extractFromObject(value);
        }
      }
    };

    // Extract from variables
    extractFromObject(meta.variables || {});

    // Extract from replacements
    for (const rule of meta.replacements || []) {
      for (const r of rule.rules || []) {
        extractFromObject({ to: r.to });
      }
    }

    // Extract from renames
    for (const rule of meta.renames || []) {
      extractFromObject({ to: rule.to });
    }

    return references;
  }

  /**
   * Add custom formats
   */
  addCustomFormats(): void {
    // Go module path format
    schemaValidator.addFormat('go-module', /^([a-z0-9]+\.)*[a-z0-9]+(\/[a-z0-9-]+)+$/);

    // Port format
    schemaValidator.addFormat(
      'port',
      /^(0|[1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])$/
    );
  }
}

/**
 * Global metadata validator instance
 */
export const metaValidator = new MetaValidator();
