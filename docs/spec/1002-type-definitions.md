# 1002 - 核心类型定义

## 一、模块概述

### 1.1 功能描述
定义 Forge 项目的所有核心 TypeScript 类型和接口，为整个系统提供类型安全保障。

### 1.2 依赖关系
- 前置依赖：[1001](./1001-project-init.md)
- 被依赖：所有其他模块

---

## 二、类型结构

```
src/types/
├── index.ts                     # 类型导出
├── template.ts                  # 模板相关类型
├── prompt.ts                    # 交互提示类型
├── generator.ts                 # 生成器类型
├── hooks.ts                     # 钩子类型
└── config.ts                    # 配置类型
```

---

## 三、类型定义

### 3.1 模板相关类型 (src/types/template.ts)

```typescript
/**
 * 模板元数据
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
}

/**
 * 模板实例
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
 * 模板来源
 */
export interface TemplateSource {
  type: 'builtin' | 'user' | 'git' | 'npm';
  path?: string;
  url?: string;
  version?: string;
}

/**
 * 模板注册表
 */
export interface TemplateRegistry {
  templates: Map<string, Template>;
  byCategory: Map<string, Template[]>;
  byTag: Map<string, Template[]>;
}

/**
 * 替换规则
 */
export interface ReplacementRule {
  pattern: string;
  rules: Replacement[];
  useRegex?: boolean;
}

/**
 * 单个替换
 */
export interface Replacement {
  from: string;
  to: string;
  useRegex?: boolean;
  flags?: string;
}

/**
 * 重命名规则
 */
export interface RenameRule {
  from: string;
  to: string;
}

/**
 * 条件文件规则
 */
export interface ConditionalFileRule {
  condition: string;
  files: string[];
}

/**
 * 创建后配置
 */
export interface PostCreateConfig {
  commands?: string[];
  messages?: string[];
}
```

### 3.2 交互提示类型 (src/types/prompt.ts)

```typescript
import { Question } from 'inquirer';

/**
 * 提示类型
 */
export type PromptType = 'input' | 'confirm' | 'checkbox' | 'list' | 'password' | 'editor';

/**
 * 提示配置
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
 * 选择项
 */
export interface Choice {
  name: string;
  value: any;
  description?: string;
  disabled?: boolean | string;
}

/**
 * 校验器函数
 */
export type ValidatorFn = (input: any) => boolean | string | Promise<boolean | string>;

/**
 * 过滤器函数
 */
export type FilterFn = (input: any) => any;

/**
 * 转换函数
 */
export type TransformFn = (input: any) => any;

/**
 * 内置校验器名称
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
 * 内置转换器名称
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
 * 提示上下文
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
 * 提示答案
 */
export type PromptAnswers = Record<string, any>;
```

### 3.3 生成器类型 (src/types/generator.ts)

```typescript
/**
 * 生成选项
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
 * 生成上下文
 */
export interface GenerateContext {
  template: Template;
  variables: Record<string, string>;
  answers: PromptAnswers;
  outputPath: string;
}

/**
 * 生成结果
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
 * 文件操作结果
 */
export interface FileOperation {
  action: 'copy' | 'replace' | 'rename' | 'delete';
  path: string;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
}

/**
 * 进度回调
 */
export type ProgressCallback = (progress: GenerateProgress) => void;

/**
 * 生成进度
 */
export interface GenerateProgress {
  step: string;
  current: number;
  total: number;
  message: string;
}

/**
 * 生成任务
 */
export interface GenerateTask {
  name: string;
  task: (ctx: GenerateContext) => Promise<void>;
  skip?: (ctx: GenerateContext) => boolean;
}
```

### 3.4 钩子类型 (src/types/hooks.ts)

```typescript
/**
 * 钩子类型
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
 * 钩子函数
 */
export type HookFn<T = any> = (context: T) => void | Promise<void>;

/**
 * 钩子配置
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
 * 单个钩子配置
 */
export interface HookConfig {
  file?: string;
  script?: string;
}

/**
 * 钩子上下文
 */
export interface HookContext {
  template: Template;
  variables: Record<string, string>;
  answers: PromptAnswers;
  outputPath: string;
  workDir: string;
}

/**
 * 钩子执行结果
 */
export interface HookResult {
  hook: string;
  status: 'success' | 'skipped' | 'failed';
  error?: Error;
  output?: string;
}
```

### 3.5 配置类型 (src/types/config.ts)

```typescript
/**
 * Forge 配置
 */
export interface ForgeConfig {
  templates?: string[];
  defaultTemplate?: string;
  presets?: Record<string, PresetConfig>;
  registry?: string;
  verbosity?: 'silent' | 'normal' | 'verbose';
}

/**
 * 预设配置
 */
export interface PresetConfig {
  template: string;
  answers: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

/**
 * CLI 选项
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
 * 创建选项
 */
export interface CreateOptions extends CliOptions {
  name: string;
  outputPath?: string;
}

/**
 * 模板列表选项
 */
export interface TemplateListOptions {
  category?: string;
  tag?: string;
  json?: boolean;
}

/**
 * 模板信息选项
 */
export interface TemplateInfoOptions {
  name: string;
  json?: boolean;
}
```

### 3.6 工具类型 (src/types/utils.ts)

```typescript
/**
 * 深度可选
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * 值或Promise
 */
export type MaybePromise<T> = T | Promise<T>;

/**
 * 可选Promise
 */
export type Async<T> = T | Promise<T>;

/**
 * 错误类型
 */
export class ForgeError extends Error {
  code: string;
  details?: any;

  constructor(message: string, code: string, details?: any) {
    super(message);
    this.name = 'ForgeError';
    this.code = code;
    this.details = details;
  }
}

/**
 * 错误代码
 */
export enum ErrorCode {
  // 模板错误
  TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND',
  TEMPLATE_INVALID = 'TEMPLATE_INVALID',
  TEMPLATE_LOAD_FAILED = 'TEMPLATE_LOAD_FAILED',

  // 配置错误
  CONFIG_INVALID = 'CONFIG_INVALID',
  CONFIG_LOAD_FAILED = 'CONFIG_LOAD_FAILED',

  // 生成错误
  GENERATE_FAILED = 'GENERATE_FAILED',
  FILE_COPY_FAILED = 'FILE_COPY_FAILED',
  FILE_REPLACE_FAILED = 'FILE_REPLACE_FAILED',
  FILE_RENAME_FAILED = 'FILE_RENAME_FAILED',

  // 钩子错误
  HOOK_EXEC_FAILED = 'HOOK_EXEC_FAILED',

  // 验证错误
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  INVALID_INPUT = 'INVALID_INPUT',

  // 系统错误
  PROJECT_EXISTS = 'PROJECT_EXISTS',
  DIRECTORY_NOT_EMPTY = 'DIRECTORY_NOT_EMPTY',
  GIT_NOT_FOUND = 'GIT_NOT_FOUND',
}

/**
 * 结果类型
 */
export type Result<T, E = Error> = {
  success: true;
  data: T;
} | {
  success: false;
  error: E;
};
```

### 3.7 类型导出 (src/types/index.ts)

```typescript
// 模板相关
export * from './template';

// 提示相关
export * from './prompt';

// 生成器相关
export * from './generator';

// 钩子相关
export * from './hooks';

// 配置相关
export * from './config';

// 工具类型
export * from './utils';
```

---

## 四、JSON Schema 定义

### 4.1 创建 Schema 目录

```bash
mkdir -p src/schemas
```

### 4.2 模板元数据 Schema (src/schemas/template-meta.json)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "https://forge.dev/schemas/template-meta.json",
  "title": "Template Metadata",
  "description": "Forge 模板元数据定义",
  "type": "object",
  "required": [
    "name",
    "displayName",
    "description",
    "version",
    "author",
    "tags",
    "category",
    "priority",
    "prompts",
    "replacements"
  ],
  "properties": {
    "name": {
      "type": "string",
      "pattern": "^[a-z0-9-]+$",
      "description": "模板唯一标识"
    },
    "displayName": {
      "type": "string",
      "minLength": 1,
      "description": "模板显示名称"
    },
    "description": {
      "type": "string",
      "minLength": 1,
      "description": "模板描述"
    },
    "version": {
      "type": "string",
      "pattern": "^\\d+\\.\\d+\\.\\d+",
      "description": "模板版本（语义化版本）"
    },
    "author": {
      "type": "string",
      "description": "作者"
    },
    "tags": {
      "type": "array",
      "items": { "type": "string" },
      "minItems": 1,
      "description": "标签"
    },
    "category": {
      "type": "string",
      "enum": ["backend", "frontend", "fullstack", "mobile", "cli", "library"],
      "description": "分类"
    },
    "priority": {
      "type": "number",
      "minimum": 0,
      "description": "优先级（数值越大越靠前）"
    },
    "prompts": {
      "type": "array",
      "items": { "$ref": "#/definitions/prompt" },
      "description": "交互式提示"
    },
    "variables": {
      "type": "object",
      "additionalProperties": { "type": "string" },
      "description": "模板变量"
    },
    "replacements": {
      "type": "array",
      "items": { "$ref": "#/definitions/replacementRule" },
      "minItems": 1,
      "description": "替换规则"
    },
    "renames": {
      "type": "array",
      "items": { "$ref": "#/definitions/renameRule" },
      "description": "重命名规则"
    },
    "conditionalFiles": {
      "type": "array",
      "items": { "$ref": "#/definitions/conditionalFileRule" },
      "description": "条件文件规则"
    },
    "postCreate": {
      "type": "object",
      "properties": {
        "commands": {
          "type": "array",
          "items": { "type": "string" }
        },
        "messages": {
          "type": "array",
          "items": { "type": "string" }
        }
      },
      "description": "创建后操作"
    },
    "hooks": {
      "$ref": "#/definitions/hooksConfig"
    }
  },
  "definitions": {
    "prompt": {
      "type": "object",
      "required": ["name", "type", "message"],
      "properties": {
        "name": { "type": "string" },
        "type": {
          "enum": ["input", "confirm", "checkbox", "list", "password"]
        },
        "message": { "type": "string" },
        "default": { "type": ["string", "boolean", "array"] },
        "validate": { "type": "string" },
        "transform": { "type": "string" },
        "choices": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "name": { "type": "string" },
              "value": {},
              "description": { "type": "string" }
            }
          }
        },
        "when": { "type": "string" }
      }
    },
    "replacementRule": {
      "type": "object",
      "required": ["pattern", "rules"],
      "properties": {
        "pattern": { "type": "string" },
        "rules": {
          "type": "array",
          "items": { "$ref": "#/definitions/replacement" }
        },
        "useRegex": { "type": "boolean" }
      }
    },
    "replacement": {
      "type": "object",
      "required": ["from", "to"],
      "properties": {
        "from": { "type": "string" },
        "to": { "type": "string" },
        "useRegex": { "type": "boolean" },
        "flags": { "type": "string" }
      }
    },
    "renameRule": {
      "type": "object",
      "required": ["from", "to"],
      "properties": {
        "from": { "type": "string" },
        "to": { "type": "string" }
      }
    },
    "conditionalFileRule": {
      "type": "object",
      "required": ["condition", "files"],
      "properties": {
        "condition": { "type": "string" },
        "files": {
          "type": "array",
          "items": { "type": "string" }
        }
      }
    },
    "hooksConfig": {
      "type": "object",
      "properties": {
        "preCreate": { "$ref": "#/definitions/hook" },
        "postCreate": { "$ref": "#/definitions/hook" }
      }
    },
    "hook": {
      "type": "object",
      "properties": {
        "file": { "type": "string" },
        "script": { "type": "string" }
      }
    }
  }
}
```

---

## 五、验收标准

- [ ] 所有类型定义编译通过
- [ ] 无 TypeScript 类型错误
- [ ] JSON Schema 可以用于验证 meta.json
- [ ] 类型导出正确，可以正常导入使用

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/types/template.ts` | 模板类型 |
| `src/types/prompt.ts` | 提示类型 |
| `src/types/generator.ts` | 生成器类型 |
| `src/types/hooks.ts` | 钩子类型 |
| `src/types/config.ts` | 配置类型 |
| `src/types/utils.ts` | 工具类型 |
| `src/types/index.ts` | 类型导出 |
| `src/schemas/template-meta.json` | 模板元数据 Schema |

---

## 七、后续模块

- [1003](./1003-json-schema.md) - JSON Schema 校验器
- [1004](./1004-utils.md) - 工具函数库
