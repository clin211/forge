# 2003 - 变量解析器

## 一、模块概述

### 1.1 功能描述
解析模板元数据中定义的变量，处理用户输入和模板语法，生成最终的变量映射表。

### 1.2 依赖关系
- 前置依赖：[1002](./1002-type-definitions.md), [1004](./1004-utils.md)
- 被依赖：3001 交互表单构建器, 4000 生成引擎

---

## 二、模块结构

```
src/core/template/
├── resolver.ts                  # 变量解析器
└── (其他已在前面模块定义)
```

---

## 三、实现步骤

### 3.1 变量解析器 (src/core/template/resolver.ts)

```typescript
import { TemplateMeta, PromptAnswers } from '../../types';
import { renderTemplate } from '../../utils/template';
import { getGitUser, getGitEmail, getOS, getArch } from '../../utils';

/**
 * 变量上下文
 */
export interface VariableContext {
  projectName: string;
  gitUser: string;
  gitEmail: string;
  OS: string;
  arch: string;
  answers: PromptAnswers;
}

/**
 * 解析结果
 */
export interface ResolveResult {
  variables: Record<string, string>;
  errors: Array<{ key: string; error: string }>;
}

/**
 * 变量解析器
 */
export class VariableResolver {
  /**
   * 解析所有变量
   */
  async resolve(
    meta: TemplateMeta,
    context: VariableContext
  ): Promise<Record<string, string>> {
    const variables: Record<string, string> = {};

    // 1. 添加基础上下文变量
    variables.projectName = context.projectName;
    variables.gitUser = context.gitUser;
    variables.gitEmail = context.gitEmail;
    variables.OS = context.OS;
    variables.arch = context.arch;

    // 2. 添加用户答案
    for (const [key, value] of Object.entries(context.answers)) {
      if (typeof value === 'string') {
        variables[key] = value;
      } else if (typeof value === 'boolean') {
        variables[key] = String(value);
      } else if (Array.isArray(value)) {
        variables[key] = value.join(',');
      } else {
        variables[key] = String(value);
      }
    }

    // 3. 解析模板中定义的变量
    if (meta.variables) {
      for (const [key, template] of Object.entries(meta.variables)) {
        try {
          variables[key] = await this.evaluateTemplate(template, variables);
        } catch (error) {
          throw new Error(`变量解析失败 [${key}]: ${error}`);
        }
      }
    }

    // 4. 验证变量引用完整性
    this.validateVariables(variables, meta);

    return variables;
  }

  /**
   * 评估模板表达式
   */
  private async evaluateTemplate(
    template: string,
    context: Record<string, string>
  ): Promise<string> {
    return renderTemplate(template, context);
  }

  /**
   * 验证变量引用完整性
   */
  private validateVariables(
    variables: Record<string, string>,
    meta: TemplateMeta
  ): void {
    // 检查是否有未解析的变量引用
    const unresolvedPattern = /{{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*}}/g;

    for (const [key, value] of Object.entries(variables)) {
      const unresolved: string[] = [];
      let match;

      while ((match = unresolvedPattern.exec(value)) !== null) {
        const varName = match[1];
        if (!(varName in variables)) {
          unresolved.push(varName);
        }
      }

      if (unresolved.length > 0) {
        throw new Error(
          `变量 [${key}] 包含未解析的引用: ${unresolved.join(', ')}`
        );
      }
    }
  }

  /**
   * 获取默认上下文
   */
  static async createDefaultContext(projectName: string): Promise<VariableContext> {
    const [gitUser, gitEmail] = await Promise.all([
      getGitUser(),
      getGitEmail(),
    ]);

    return {
      projectName,
      gitUser,
      gitEmail,
      OS: getOS(),
      arch: getArch(),
      answers: {},
    };
  }

  /**
   * 合并上下文
   */
  static mergeContext(
    base: VariableContext,
    answers: PromptAnswers
  ): VariableContext {
    return {
      ...base,
      answers: { ...base.answers, ...answers },
    };
  }

  /**
   * 预览变量（不进行完整验证）
   */
  async preview(
    meta: TemplateMeta,
    context: Partial<VariableContext>
  ): Promise<Record<string, string>> {
    const fullContext: VariableContext = {
      projectName: context.projectName || '{{projectName}}',
      gitUser: context.gitUser || '{{gitUser}}',
      gitEmail: context.gitEmail || '{{gitEmail}}',
      OS: context.OS || getOS(),
      arch: context.arch || getArch(),
      answers: context.answers || {},
    };

    return this.resolve(meta, fullContext);
  }

  /**
   * 获取变量列表
   */
  listVariables(meta: TemplateMeta): string[] {
    const variables = new Set<string>([
      'projectName',
      'gitUser',
      'gitEmail',
      'OS',
      'arch',
    ]);

    // 添加 prompts 中的变量名
    for (const prompt of meta.prompts) {
      variables.add(prompt.name);
    }

    // 添加自定义变量
    if (meta.variables) {
      for (const key of Object.keys(meta.variables)) {
        variables.add(key);
      }
    }

    return Array.from(variables);
  }

  /**
   * 提取模板中使用的变量
   */
  extractVariables(template: string): Set<string> {
    const variables = new Set<string>();
    const pattern = /{{\s*([a-zA-Z_][a-zA-Z0-9_]*)/g;

    let match;
    while ((match = pattern.exec(template)) !== null) {
      // 过滤掉过滤器语法
      const varName = match[1].split('|')[0].trim();
      variables.add(varName);
    }

    return variables;
  }

  /**
   * 检查变量循环依赖
   */
  checkCircularDependencies(
    meta: TemplateMeta
  ): { hasCycle: boolean; cycles: string[][] } {
    const graph = new Map<string, string[]>();
    const allVars = this.listVariables(meta);

    // 构建依赖图
    if (meta.variables) {
      for (const [key, template] of Object.entries(meta.variables)) {
        const deps = this.extractVariables(template);
        graph.set(key, Array.from(deps));
      }
    }

    // 检测环
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (node: string, path: string[]): boolean => {
      if (recursionStack.has(node)) {
        const cycleStart = path.indexOf(node);
        cycles.push([...path.slice(cycleStart), node]);
        return true;
      }

      if (visited.has(node)) {
        return false;
      }

      visited.add(node);
      recursionStack.add(node);

      const deps = graph.get(node) || [];
      for (const dep of deps) {
        if (allVars.includes(dep)) {
          if (dfs(dep, [...path, node])) {
            return true;
          }
        }
      }

      recursionStack.delete(node);
      return false;
    };

    for (const varName of allVars) {
      if (!visited.has(varName)) {
        dfs(varName, []);
      }
    }

    return {
      hasCycle: cycles.length > 0,
      cycles,
    };
  }
}

/**
 * 创建变量解析器
 */
export function createVariableResolver(): VariableResolver {
  return new VariableResolver();
}
```

---

## 四、使用示例

### 4.1 解析变量

```typescript
import { VariableResolver } from './core/template';

const meta = {
  name: 'test',
  prompts: [
    { name: 'moduleName', type: 'input', message: 'Module' },
  ],
  variables: {
    SERVICE_NAME: '{{projectName}}-apiserver',
    DB_NAME: '{{projectName | snakecase}}_db',
  },
  replacements: [],
};

const resolver = new VariableResolver();
const context = await VariableResolver.createDefaultContext('my-api');
context.answers = { moduleName: 'github.com/myorg/my-api' };

const variables = await resolver.resolve(meta, context);
console.log(variables);
// {
//   projectName: 'my-api',
//   moduleName: 'github.com/myorg/my-api',
//   SERVICE_NAME: 'my-api-apiserver',
//   DB_NAME: 'my_api_db',
//   gitUser: 'John Doe',
//   ...
// }
```

### 4.2 检查循环依赖

```typescript
const resolver = new VariableResolver();
const result = resolver.checkCircularDependencies(meta);

if (result.hasCycle) {
  console.error('发现循环依赖:');
  for (const cycle of result.cycles) {
    console.error('  ', cycle.join(' -> '));
  }
}
```

---

## 五、验收标准

- [ ] 可以正确解析基础变量
- [ ] 可以正确解析模板变量
- [ ] 支持所有内置过滤器
- [ ] 可以检测未解析的变量引用
- [ ] 可以检测循环依赖
- [ ] 错误信息清晰准确

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/core/template/resolver.ts` | 变量解析器 |

---

## 七、后续模块

- [3001](./3001-prompt-builder.md) - 交互表单构建器
- [4001](./4001-generator-engine.md) - 生成引擎
