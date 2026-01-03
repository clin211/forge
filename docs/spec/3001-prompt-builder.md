# 3001 - 交互表单构建器

## 一、模块概述

### 1.1 功能描述
根据模板元数据动态构建交互式表单，收集用户输入，支持各种输入类型和验证规则。

### 1.2 依赖关系
- 前置依赖：[1002](./1002-type-definitions.md), [1004](./1004-utils.md), [2003](./2003-variable-resolver.md)
- 被依赖：4001 生成引擎, 5001 CLI 层

---

## 二、模块结构

```
src/prompts/
├── index.ts                     # 提示系统导出
├── builder.ts                   # 表单构建器
├── validators.ts                # 内置校验器
├── filters.ts                   # 内置过滤器
└── evaluators.ts                # 条件表达式求值
```

---

## 三、实现步骤

### 3.1 条件表达式求值 (src/prompts/evaluators.ts)

```typescript
import { PromptAnswers } from '../types';

/**
 * 条件表达式求值器
 */
export class ExpressionEvaluator {
  /**
   * 评估条件表达式
   * 支持语法：
   * - variable == value
   * - variable != value
   * - variable
   * - !variable
   */
  evaluate(condition: string, answers: PromptAnswers): boolean {
    const trimmed = condition.trim();

    // 否定
    if (trimmed.startsWith('!')) {
      const varName = trimmed.slice(1).trim();
      return !this.getValue(varName, answers);
    }

    // 相等比较
    const eqMatch = trimmed.match(/^(\w+)\s*==\s*(.+)$/);
    if (eqMatch) {
      const [, varName, value] = eqMatch;
      return this.getValue(varName, answers) == this.parseValue(value);
    }

    // 不等比较
    const neMatch = trimmed.match(/^(\w+)\s*!=\s*(.+)$/);
    if (neMatch) {
      const [, varName, value] = neMatch;
      return this.getValue(varName, answers) != this.parseValue(value);
    }

    // 直接变量
    return !!this.getValue(trimmed, answers);
  }

  /**
   * 获取变量值
   */
  private getValue(varName: string, answers: PromptAnswers): any {
    return answers[varName];
  }

  /**
   * 解析值
   */
  private parseValue(value: string): any {
    // 布尔值
    if (value === 'true') return true;
    if (value === 'false') return false;

    // 数字
    if (/^\d+$/.test(value)) return parseInt(value, 10);
    if (/^\d+\.\d+$/.test(value)) return parseFloat(value);

    // 字符串（去除引号）
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1);
    }

    return value;
  }
}

/**
 * 全局求值器实例
 */
export const evaluator = new ExpressionEvaluator();
```

### 3.2 内置校验器 (src/prompts/validators.ts)

```typescript
import { ValidatorFn } from '../types';

/**
 * 校验器注册表
 */
export class ValidatorRegistry {
  private validators: Map<string, ValidatorFn> = new Map();

  constructor() {
    this.registerBuiltins();
  }

  /**
   * 注册校验器
   */
  register(name: string, fn: ValidatorFn): void {
    this.validators.set(name, fn);
  }

  /**
   * 获取校验器
   */
  get(name: string): ValidatorFn | undefined {
    return this.validators.get(name);
  }

  /**
   * 检查校验器是否存在
   */
  has(name: string): boolean {
    return this.validators.has(name);
  }

  /**
   * 注册内置校验器
   */
  private registerBuiltins(): void {
    // 必填
    this.register('required', (input: any) => {
      if (typeof input === 'string') {
        return input.trim().length > 0 || '该字段不能为空';
      }
      return input != null || '该字段不能为空';
    });

    // 邮箱
    this.register('email', (input: string) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(input) || '请输入有效的邮箱地址';
    });

    // URL
    this.register('url', (input: string) => {
      try {
        new URL(input);
        return true;
      } catch {
        return '请输入有效的 URL';
      }
    });

    // Go module 路径
    this.register('modulePath', (input: string) => {
      const moduleRegex = /^([a-z0-9-]+\.)+[a-z0-9-]+(\/[a-z0-9-]+)+$/;
      return moduleRegex.test(input) || '请输入有效的 Go module 路径 (如: github.com/org/repo)';
    });

    // 项目名称
    this.register('projectName', (input: string) => {
      const nameRegex = /^[a-z0-9-]+$/;
      return nameRegex.test(input) || '项目名称只能包含小写字母、数字和连字符';
    });

    // 语义化版本
    this.register('semver', (input: string) => {
      const semverRegex = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?(\+[a-zA-Z0-9.]+)?$/;
      return semverRegex.test(input) || '请输入有效的语义化版本号 (如: 1.0.0)';
    });

    // 端口号
    this.register('port', (input: string) => {
      const port = parseInt(input, 10);
      if (isNaN(port)) return '请输入有效的数字';
      if (port < 1 || port > 65535) return '端口号必须在 1-65535 之间';
      return true;
    });

    // 最小长度
    this.register('min', (min: number) => (input: string) => {
      if (typeof input !== 'string') return '输入必须是字符串';
      return input.length >= min || `至少需要 ${min} 个字符`;
    });

    // 最大长度
    this.register('max', (max: number) => (input: string) => {
      if (typeof input !== 'string') return '输入必须是字符串';
      return input.length <= max || `最多 ${max} 个字符`;
    });
  }
}

/**
 * 全局校验器注册表
 */
export const validatorRegistry = new ValidatorRegistry();

/**
 * 获取校验器函数
 */
export function getValidator(nameOrFn: string | ValidatorFn): ValidatorFn {
  if (typeof nameOrFn === 'function') {
    return nameOrFn;
  }

  const validator = validatorRegistry.get(nameOrFn);
  if (!validator) {
    throw new Error(`未找到校验器: ${nameOrFn}`);
  }

  return validator;
}
```

### 3.3 内置过滤器 (src/prompts/filters.ts)

```typescript
import { FilterFn } from '../types';
import {
  toKebabCase,
  toSnakeCase,
  toPascalCase,
  toCamelCase,
  trim as stringTrim,
  lowercase,
  uppercase,
} from '../utils';

/**
 * 过滤器注册表
 */
export class FilterRegistry {
  private filters: Map<string, FilterFn> = new Map();

  constructor() {
    this.registerBuiltins();
  }

  /**
   * 注册过滤器
   */
  register(name: string, fn: FilterFn): void {
    this.filters.set(name, fn);
  }

  /**
   * 获取过滤器
   */
  get(name: string): FilterFn | undefined {
    return this.filters.get(name);
  }

  /**
   * 检查过滤器是否存在
   */
  has(name: string): boolean {
    return this.filters.has(name);
  }

  /**
   * 注册内置过滤器
   */
  private registerBuiltins(): void {
    // 去除首尾空格
    this.register('trim', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.trim();
    });

    // 转小写
    this.register('lowercase', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.toLowerCase();
    });

    // 转大写
    this.register('uppercase', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.toUpperCase();
    });

    // kebab-case
    this.register('kebabcase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toKebabCase(input);
    });

    // snake_case
    this.register('snakecase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toSnakeCase(input);
    });

    // PascalCase
    this.register('pascalcase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toPascalCase(input);
    });

    // camelCase
    this.register('camelcase', (input: string) => {
      if (typeof input !== 'string') return input;
      return toCamelCase(input);
    });

    // 去除所有空格
    this.register('nospace', (input: string) => {
      if (typeof input !== 'string') return input;
      return input.replace(/\s+/g, '');
    });
  }
}

/**
 * 全局过滤器注册表
 */
export const filterRegistry = new FilterRegistry();

/**
 * 获取过滤器函数
 */
export function getFilter(nameOrFn: string | FilterFn): FilterFn {
  if (typeof nameOrFn === 'function') {
    return nameOrFn;
  }

  const filter = filterRegistry.get(nameOrFn);
  if (!filter) {
    throw new Error(`未找到过滤器: ${nameOrFn}`);
  }

  return filter;
}
```

### 3.4 表单构建器 (src/prompts/builder.ts)

```typescript
import inquirer from 'inquirer';
import { Question } from 'inquirer';
import { TemplateMeta, PromptConfig, PromptAnswers, PromptContext } from '../types';
import { renderTemplate } from '../utils/template';
import { evaluator } from './evaluators';
import { getValidator } from './validators';
import { getFilter } from './filters';

/**
 * 构建选项
 */
export interface BuildOptions {
  skipMissing?: boolean;
  defaults?: Record<string, any>;
}

/**
 * 提示构建器
 */
export class PromptBuilder {
  /**
   * 构建并执行交互式表单
   */
  async collect(
    meta: TemplateMeta,
    context: PromptContext,
    options: BuildOptions = {}
  ): Promise<PromptAnswers> {
    const answers: PromptAnswers = { ...options.defaults };

    // 构建问题列表
    const questions = this.buildQuestions(meta, context, answers, options);

    if (questions.length === 0) {
      return answers;
    }

    // 执行交互式收集
    const responses = await inquirer.prompt(questions);

    return { ...answers, ...responses };
  }

  /**
   * 构建问题列表
   */
  private buildQuestions(
    meta: TemplateMeta,
    context: PromptContext,
    currentAnswers: PromptAnswers,
    options: BuildOptions
  ): Question[] {
    const questions: Question[] = [];

    for (const prompt of meta.prompts) {
      // 跳过已提供的答案
      if (prompt.name in currentAnswers) {
        continue;
      }

      // 检查条件
      if (prompt.when) {
        if (!this.evaluateWhen(prompt.when, currentAnswers)) {
          continue;
        }
      }

      const question = this.buildQuestion(prompt, context, currentAnswers, options);
      questions.push(question);
    }

    return questions;
  }

  /**
   * 构建单个问题
   */
  private buildQuestion(
    prompt: PromptConfig,
    context: PromptContext,
    currentAnswers: PromptAnswers,
    options: BuildOptions
  ): Question {
    // 渲染默认值
    const defaultVal = this.renderDefault(prompt.default, context, currentAnswers);

    // 基础问题配置
    const question: Question = {
      name: prompt.name,
      type: this.mapPromptType(prompt.type),
      message: this.renderTemplate(prompt.message, context, currentAnswers),
      default: defaultVal,
    };

    // 添加校验器
    if (prompt.validate) {
      question.validate = this.getValidator(prompt.validate);
    }

    // 添加过滤器
    if (prompt.transform) {
      question.filter = this.getFilter(prompt.transform);
    }

    // 处理选择类型
    if (prompt.type === 'list' || prompt.type === 'checkbox') {
      if (prompt.choices) {
        question.choices = this.renderChoices(prompt.choices, context, currentAnswers);
      }
    }

    // 添加条件显示（动态）
    const originalWhen = prompt.when;
    if (originalWhen) {
      question.when = (answers: any) => {
        return evaluator.evaluate(originalWhen, { ...currentAnswers, ...answers });
      };
    }

    return question;
  }

  /**
   * 映射提示类型
   */
  private mapPromptType(type: string): inquirer.QuestionType {
    const typeMap: Record<string, inquirer.QuestionType> = {
      input: 'input',
      confirm: 'confirm',
      checkbox: 'checkbox',
      list: 'list',
      password: 'password',
      editor: 'editor',
    };

    return typeMap[type] || 'input';
  }

  /**
   * 渲染默认值
   */
  private renderDefault(
    defaultVal: any,
    context: PromptContext,
    answers: PromptAnswers
  ): any {
    if (defaultVal === undefined || defaultVal === null) {
      return undefined;
    }

    if (typeof defaultVal === 'boolean') {
      return defaultVal;
    }

    if (typeof defaultVal === 'string') {
      return this.renderTemplate(defaultVal, context, answers);
    }

    if (Array.isArray(defaultVal)) {
      return defaultVal.map(v => {
        if (typeof v === 'string') {
          return this.renderTemplate(v, context, answers);
        }
        return v;
      });
    }

    return defaultVal;
  }

  /**
   * 渲染模板字符串
   */
  private renderTemplate(
    template: string,
    context: PromptContext,
    answers: PromptAnswers
  ): string {
    const fullContext = { ...context, ...answers };
    return renderTemplate(template, fullContext);
  }

  /**
   * 渲染选择项
   */
  private renderChoices(
    choices: any[],
    context: PromptContext,
    answers: PromptAnswers
  ): any[] {
    return choices.map(choice => {
      if (typeof choice === 'string') {
        return {
          name: this.renderTemplate(choice, context, answers),
          value: this.renderTemplate(choice, context, answers),
        };
      }

      if (choice.value !== undefined) {
        return {
          name: this.renderTemplate(choice.name || choice.value, context, answers),
          value: choice.value,
          description: choice.description,
          disabled: choice.disabled,
        };
      }

      return choice;
    });
  }

  /**
   * 评估 when 条件
   */
  private evaluateWhen(condition: string, answers: PromptAnswers): boolean {
    return evaluator.evaluate(condition, answers);
  }

  /**
   * 获取校验器函数
   */
  private getValidator(nameOrFn: string | Function): inquirer.AsyncDynamicQuestionProperty<any> {
    if (typeof nameOrFn === 'function') {
      return nameOrFn as any;
    }

    const validator = getValidator(nameOrFn);
    return (input: any) => validator(input);
  }

  /**
   * 获取过滤器函数
   */
  private getFilter(nameOrFn: string | Function): inquirer.AsyncDynamicQuestionProperty<any> {
    if (typeof nameOrFn === 'function') {
      return nameOrFn as any;
    }

    const filter = getFilter(nameOrFn);
    return (input: any) => filter(input);
  }
}

/**
 * 创建提示构建器
 */
export function createPromptBuilder(): PromptBuilder {
  return new PromptBuilder();
}
```

### 3.5 提示系统导出 (src/prompts/index.ts)

```typescript
export * from './builder';
export * from './validators';
export * from './filters';
export * from './evaluators';

// 便捷导出
export { PromptBuilder, createPromptBuilder, BuildOptions } from './builder';
export { ValidatorRegistry, validatorRegistry, getValidator } from './validators';
export { FilterRegistry, filterRegistry, getFilter } from './filters';
export { ExpressionEvaluator, evaluator } from './evaluators';
```

---

## 四、使用示例

### 4.1 基本使用

```typescript
import { createPromptBuilder } from './prompts';
import { TemplateMeta } from './types';

const meta: TemplateMeta = {
  name: 'test',
  displayName: 'Test',
  description: 'Test template',
  version: '1.0.0',
  author: 'Test',
  tags: [],
  category: 'backend',
  priority: 100,
  prompts: [
    {
      name: 'moduleName',
      type: 'input',
      message: 'Go Module 路径',
      default: 'github.com/{{gitUser}}/{{projectName | kebabcase}}',
      validate: 'modulePath',
      transform: 'trim',
    },
    {
      name: 'enableRedis',
      type: 'confirm',
      message: '启用 Redis?',
      default: false,
    },
  ],
  replacements: [],
};

const builder = createPromptBuilder();
const context = {
  projectName: 'my-api',
  gitUser: 'john',
  gitEmail: 'john@example.com',
  OS: 'darwin',
  arch: 'x64',
};

const answers = await builder.collect(meta, context);
console.log('用户输入:', answers);
```

---

## 五、验收标准

- [ ] 支持所有 Inquirer 提示类型
- [ ] 默认值模板渲染正确
- [ ] 校验器正常工作
- [ ] 过滤器正常工作
- [ ] 条件显示（when）正确
- [ ] 选择项渲染正确

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/prompts/index.ts` | 提示系统导出 |
| `src/prompts/builder.ts` | 表单构建器 |
| `src/prompts/validators.ts` | 内置校验器 |
| `src/prompts/filters.ts` | 内置过滤器 |
| `src/prompts/evaluators.ts` | 条件表达式求值 |

---

## 七、后续模块

- [4001](./4001-generator-engine.md) - 生成引擎
- [5001](./5001-cli-framework.md) - CLI 框架
