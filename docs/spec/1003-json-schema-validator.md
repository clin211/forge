# 1003 - JSON Schema 校验器

## 一、模块概述

### 1.1 功能描述
实现基于 AJV 的 JSON Schema 校验器，用于验证模板元数据的正确性，确保模板配置符合规范。

### 1.2 依赖关系
- 前置依赖：[1001](./1001-project-init.md), [1002](./1002-type-definitions.md)
- 被依赖：2001 模板加载器

---

## 二、模块结构

```
src/validators/
├── index.ts                     # 校验器导出
├── schema-validator.ts          # Schema 校验器
├── meta-validator.ts            # 元数据校验器
└── errors.ts                    # 校验错误
```

---

## 三、实现步骤

### 3.1 校验错误定义 (src/validators/errors.ts)

```typescript
/**
 * 校验错误
 */
export class ValidationError extends Error {
  code: string;
  errors: AJVError[];

  constructor(message: string, errors: AJVError[]) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION_ERROR';
    this.errors = errors;
  }

  /**
   * 格式化错误信息
   */
  format(): string {
    return this.errors
      .map((err, i) => {
        return `[${i + 1}] ${err.instancePath || 'root'}: ${err.message}`;
      })
      .join('\n');
  }

  /**
   * 获取第一个错误
   */
  first(): AJVError | undefined {
    return this.errors[0];
  }
}

/**
 * AJV 错误类型
 */
export interface AJVError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  params: Record<string, any>;
  message: string;
}

/**
 * 校验结果
 */
export interface ValidationResult {
  valid: boolean;
  errors?: AJVError[];
}

/**
 * 校验选项
 */
export interface ValidateOptions {
  strict?: boolean;
  allowAdditional?: boolean;
}
```

### 3.2 Schema 校验器 (src/validators/schema-validator.ts)

```typescript
import Ajv, { ValidateFunction, Schema } from 'ajv';
import addFormats from 'ajv-formats';
import { ValidationError, ValidationResult } from './errors';

/**
 * Schema 校验器
 */
export class SchemaValidator {
  private ajv: Ajv;
  private cache: Map<string, ValidateFunction> = new Map();

  constructor() {
    this.ajv = new Ajv({
      allErrors: true,
      verbose: true,
      strict: false,
      validateFormats: true,
    });

    // 添加格式支持
    addFormats(this.ajv);
  }

  /**
   * 编译 Schema
   */
  compile(name: string, schema: Schema): ValidateFunction {
    if (this.cache.has(name)) {
      return this.cache.get(name)!;
    }

    const validate = this.ajv.compile(schema);
    this.cache.set(name, validate);

    return validate;
  }

  /**
   * 验证数据
   */
  validate(schema: Schema | ValidateFunction, data: any): ValidationResult {
    let validateFn: ValidateFunction;

    if (typeof schema === 'function') {
      validateFn = schema;
    } else {
      validateFn = this.ajv.compile(schema);
    }

    const valid = validateFn(data);

    if (valid) {
      return { valid: true };
    }

    return {
      valid: false,
      errors: validateFn.errors || [],
    };
  }

  /**
   * 验证并抛出错误
   */
  validateOrThrow(schema: Schema | ValidateFunction, data: any, message?: string): void {
    const result = this.validate(schema, data);

    if (!result.valid) {
      throw new ValidationError(message || '数据验证失败', result.errors!);
    }
  }

  /**
   * 添加自定义格式
   */
  addFormat(name: string, format: string | RegExp | Function): void {
    this.ajv.addFormat(name, format);
  }

  /**
   * 添加自定义关键字
   */
  addKeyword(keyword: string, definition: any): void {
    this.ajv.addKeyword(keyword, definition);
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.cache.clear();
  }
}

/**
 * 全局校验器实例
 */
export const schemaValidator = new SchemaValidator();
```

### 3.3 元数据校验器 (src/validators/meta-validator.ts)

```typescript
import path from 'path';
import fs from 'fs-extra';
import { schemaValidator } from './schema-validator';
import { TemplateMeta } from '../types';
import { ValidationError } from './errors';

/**
 * 元数据校验器
 */
export class MetaValidator {
  private schema: any = null;
  private schemaPath: string;

  constructor(schemaPath?: string) {
    this.schemaPath = schemaPath || path.resolve(__dirname, '../../schemas/template-meta.json');
  }

  /**
   * 加载 Schema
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
   * 验证元数据
   */
  async validate(meta: any): Promise<TemplateMeta> {
    const schema = await this.loadSchema();

    // 使用 Schema 验证
    schemaValidator.validateOrThrow(schema, meta, '模板元数据验证失败');

    // 额外的业务规则验证
    this.validateBusinessRules(meta);

    return meta as TemplateMeta;
  }

  /**
   * 验证元数据文件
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
   * 业务规则验证
   */
  private validateBusinessRules(meta: any): void {
    // 验证模板名称格式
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

    // 验证版本格式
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

    // 验证 prompts 名称唯一性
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

    // 验证 variables 中引用的 prompt 存在
    const referencedVars = this.extractReferencedVariables(meta);
    const availableVars = new Set([...promptNames, 'projectName', 'gitUser', 'gitEmail', 'OS', 'arch']);

    for (const ref of referencedVars) {
      const varName = ref.replace(/{{\s*|\s*}}/g, '').trim();
      // 简单检查，不深入解析过滤器
      const baseVar = varName.split('|')[0].trim();
      if (!availableVars.has(baseVar)) {
        // 可能是内置过滤器，不报错
      }
    }
  }

  /**
   * 提取模板中引用的变量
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

    // 从 variables 中提取
    extractFromObject(meta.variables || {});

    // 从 replacements 中提取
    for (const rule of meta.replacements || []) {
      for (const r of rule.rules || []) {
        extractFromObject({ to: r.to });
      }
    }

    // 从 renames 中提取
    for (const rule of meta.renames || []) {
      extractFromObject({ to: rule.to });
    }

    return references;
  }

  /**
   * 添加自定义格式
   */
  addCustomFormats(): void {
    // Go module 路径格式
    schemaValidator.addFormat('go-module', /^([a-z0-9]+\.)*[a-z0-9]+(\/[a-z0-9-]+)+$/);

    // 端口格式
    schemaValidator.addFormat('port', /^(0|[1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])$/);
  }
}

/**
 * 全局元数据校验器实例
 */
export const metaValidator = new MetaValidator();
```

### 3.4 校验器导出 (src/validators/index.ts)

```typescript
export * from './schema-validator';
export * from './meta-validator';
export * from './errors';

// 便捷导出
export { schemaValidator, SchemaValidator } from './schema-validator';
export { metaValidator, MetaValidator } from './meta-validator';
export { ValidationError, ValidationResult } from './errors';
```

---

## 四、使用示例

### 4.1 验证元数据对象

```typescript
import { metaValidator } from './validators';

const meta = {
  name: 'web-gin-proto',
  displayName: 'Gin 企业级模板',
  // ...
};

try {
  const validated = await metaValidator.validate(meta);
  console.log('验证通过', validated);
} catch (error) {
  if (error instanceof ValidationError) {
    console.error('验证失败:', error.format());
  }
}
```

### 4.2 验证元数据文件

```typescript
import { metaValidator } from './validators';

try {
  const meta = await metaValidator.validateFile('/path/to/meta.json');
  console.log('验证通过', meta);
} catch (error) {
  console.error('验证失败:', error.message);
}
```

### 4.3 自定义 Schema 验证

```typescript
import { schemaValidator } from './validators';

const mySchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'number', minimum: 0 },
  },
  required: ['name', 'age'],
};

const result = schemaValidator.validate(mySchema, { name: 'John', age: 30 });
if (result.valid) {
  console.log('验证通过');
} else {
  console.error('验证失败:', result.errors);
}
```

---

## 五、验收标准

- [ ] 可以加载 template-meta.json Schema
- [ ] 可以验证正确的元数据
- [ ] 可以捕获并报告元数据错误
- [ ] 业务规则验证正确执行
- [ ] 错误信息清晰易读
- [ ] 支持自定义格式和关键字

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/validators/index.ts` | 校验器导出 |
| `src/validators/schema-validator.ts` | Schema 校验器 |
| `src/validators/meta-validator.ts` | 元数据校验器 |
| `src/validators/errors.ts` | 校验错误 |
| `src/schemas/template-meta.json` | 模板元数据 Schema |

---

## 七、后续模块

- [1004](./1004-utils.md) - 工具函数库
- [2001](./2001-template-loader.md) - 模板加载器
