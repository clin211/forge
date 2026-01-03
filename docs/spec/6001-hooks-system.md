# 6001 - 钩子系统

## 一、模块概述

### 1.1 功能描述
实现模板生命周期钩子系统，支持在项目生成的各个阶段执行自定义脚本。

### 1.2 依赖关系
- 前置依赖：[1002](./1002-type-definitions.md), [1004](./1004-utils.md)
- 被依赖：4001 生成引擎

---

## 二、模块结构

```
src/core/
├── hooks.ts                     # 钩子系统
└── (其他已在前面模块定义)
```

---

## 三、实现步骤

### 3.1 钩子系统 (src/core/hooks.ts)

```typescript
import path from 'path';
import fs from 'fs-extra';
import { exec } from 'child_process';
import { promisify } from 'util';
import { HookContext, HookResult, HooksConfig, HookFn } from '../types';
import { logger } from '../utils/logger';

const execAsync = promisify(exec);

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
 * 钩子执行器
 */
export class HookExecutor {
  /**
   * 执行钩子
   */
  async execute(
    hookConfig: HooksConfig[HookType] | undefined,
    hookName: HookType,
    context: HookContext
  ): Promise<HookResult> {
    if (!hookConfig) {
      return {
        hook: hookName,
        status: 'skipped',
      };
    }

    logger.debug(`执行钩子: ${hookName}`);

    try {
      // 文件钩子
      if (hookConfig.file) {
        return await this.executeFileHook(hookConfig.file, hookName, context);
      }

      // 脚本钩子
      if (hookConfig.script) {
        return await this.executeScriptHook(hookConfig.script, hookName, context);
      }

      return {
        hook: hookName,
        status: 'skipped',
      };
    } catch (error) {
      logger.error(`钩子执行失败: ${hookName}`, error);
      return {
        hook: hookName,
        status: 'failed',
        error: error as Error,
      };
    }
  }

  /**
   * 执行文件钩子
   */
  private async executeFileHook(
    file: string,
    hookName: HookType,
    context: HookContext
  ): Promise<HookResult> {
    const hookPath = path.join(context.template.path, 'hooks', file);

    if (!(await fs.pathExists(hookPath))) {
      logger.warn(`钩子文件不存在: ${hookPath}`);
      return {
        hook: hookName,
        status: 'skipped',
      };
    }

    // 加载并执行钩子函数
    delete require.cache[require.resolve(hookPath)];
    const hookModule = require(hookPath);
    const hookFn: HookFn<HookContext> = hookModule.default || hookModule;

    if (typeof hookFn !== 'function') {
      throw new Error(`钩子文件必须导出函数: ${hookPath}`);
    }

    const start = Date.now();
    await hookFn(context);
    const duration = Date.now() - start;

    logger.debug(`钩子执行完成: ${hookName} (${duration}ms)`);

    return {
      hook: hookName,
      status: 'success',
    };
  }

  /**
   * 执行脚本钩子
   */
  private async executeScriptHook(
    script: string,
    hookName: HookType,
    context: HookContext
  ): Promise<HookResult> {
    const start = Date.now();

    // 替换脚本中的变量
    let renderedScript = script;
    for (const [key, value] of Object.entries(context.variables)) {
      renderedScript = renderedScript.split(`{{${key}}}`).join(value);
      renderedScript = renderedScript.split(`{{ ${key} }}`).join(value);
    }

    // 在工作目录中执行脚本
    const { stdout, stderr } = await execAsync(renderedScript, {
      cwd: context.workDir || context.outputPath,
      env: {
        ...process.env,
        FORGE_TEMPLATE: context.template.name,
        FORGE_PROJECT_NAME: context.variables.projectName,
        FORGE_OUTPUT_DIR: context.outputPath,
        ...this.contextToEnv(context),
      },
    });

    const duration = Date.now() - start;

    if (stdout) {
      logger.debug(`钩子输出: ${stdout}`);
    }

    if (stderr) {
      logger.warn(`钩子错误输出: ${stderr}`);
    }

    logger.debug(`钩子执行完成: ${hookName} (${duration}ms)`);

    return {
      hook: hookName,
      status: 'success',
      output: stdout,
    };
  }

  /**
   * 将上下文转换为环境变量
   */
  private contextToEnv(context: HookContext): Record<string, string> {
    const env: Record<string, string = {};

    for (const [key, value] of Object.entries(context.variables)) {
      const envKey = `FORGE_VAR_${key.toUpperCase()}`;
      env[envKey] = value;
    }

    return env;
  }
}

/**
 * 全局钩子执行器
 */
export const hookExecutor = new HookExecutor();

/**
 * 执行钩子（便捷函数）
 */
export async function executeHooks(
  hookConfig: HooksConfig[HookType] | undefined,
  context: HookContext
): Promise<void> {
  if (!hookConfig) {
    return;
  }

  // 从配置中推断钩子名称
  let hookName: HookType = 'preCreate';
  if (typeof hookConfig === 'object') {
    if (hookConfig.file) {
      const match = hookConfig.file.match(/(pre|post)\w+/);
      if (match) {
        hookName = match[0] as HookType;
      }
    }
  }

  const result = await hookExecutor.execute(hookConfig, hookName, context);

  if (result.status === 'failed') {
    throw new Error(`钩子执行失败: ${result.hook}`);
  }
}
```

### 3.2 钩子示例

#### pre-create.js 示例

```javascript
// hooks/pre-create.js
/**
 * pre-create 钩子
 * 在文件复制前执行
 */
module.exports = async function (context) {
  const { template, variables, answers, outputPath } = context;

  console.log('准备创建项目...');
  console.log('模板:', template.name);
  console.log('项目名:', variables.projectName);
  console.log('输出目录:', outputPath);

  // 自定义逻辑
  // 例如：验证某些条件、创建额外的目录等
};
```

#### post-create.js 示例

```javascript
// hooks/post-create.js
/**
 * post-create 钩子
 * 在项目创建完成后执行
 */
module.exports = async function (context) {
  const { variables, outputPath } = context;

  console.log('项目创建完成！');
  console.log('输出目录:', outputPath);

  // 自定义逻辑
  // 例如：初始化额外的文件、发送通知等
};
```

#### 内联脚本钩子示例

```json
// meta.json
{
  "hooks": {
    "preCreate": {
      "script": "echo '开始创建项目: {{projectName}}'"
    },
    "postCreate": {
      "script": "cd {{outputPath}} && npm install"
    }
  }
}
```

---

## 四、使用示例

### 4.1 在模板中定义钩子

```json
// template/meta.json
{
  "name": "my-template",
  "hooks": {
    "preCreate": {
      "file": "hooks/pre-create.js"
    },
    "postCreate": {
      "script": "echo '项目创建于: {{outputPath}}'"
    }
  }
}
```

### 4.2 在生成引擎中执行钩子

```typescript
import { executeHooks } from './core/hooks';

// 执行 pre-create 钩子
await executeHooks(template.meta.hooks?.preCreate, context);

// ... 执行文件操作 ...

// 执行 post-create 钩子
await executeHooks(template.meta.hooks?.postCreate, context);
```

---

## 五、验收标准

- [ ] 文件钩子正确加载和执行
- [ ] 脚本钩子正确执行
- [ ] 环境变量正确传递
- [ ] 钩子执行失败时正确抛出错误
- [ ] 支持异步钩子函数

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `src/core/hooks.ts` | 钩子系统 |

---

## 七、后续模块

无（这是最后一个核心模块）
