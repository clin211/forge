import path from 'path';
import fs from 'fs-extra';
import { exec } from 'child_process';
import { promisify } from 'util';
import { HookContext, HookResult, HooksConfig, HookConfig, HookFn } from '../types';
import { logger } from '../utils';

const execAsync = promisify(exec);

/**
 * Hook type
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
 * Hook executor
 */
export class HookExecutor {
  /**
   * Execute hook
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
      // File hook
      if (hookConfig.file) {
        return await this.executeFileHook(hookConfig.file, hookName, context);
      }

      // Script hook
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
   * Execute file hook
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

    // Load and execute hook function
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
   * Execute script hook
   */
  private async executeScriptHook(
    script: string,
    hookName: HookType,
    context: HookContext
  ): Promise<HookResult> {
    const start = Date.now();

    // Replace variables in script
    let renderedScript = script;
    for (const [key, value] of Object.entries(context.variables)) {
      renderedScript = renderedScript.split(`{{${key}}}`).join(value);
      renderedScript = renderedScript.split(`{{ ${key} }}`).join(value);
    }

    // Execute script in work directory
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
   * Convert context to environment variables
   */
  private contextToEnv(context: HookContext): Record<string, string> {
    const env: Record<string, string> = {};

    for (const [key, value] of Object.entries(context.variables)) {
      const envKey = `FORGE_VAR_${key.toUpperCase()}`;
      env[envKey] = value;
    }

    return env;
  }
}

/**
 * Global hook executor
 */
export const hookExecutor = new HookExecutor();

/**
 * Execute hooks (convenience function)
 */
export async function executeHooks(
  hookConfig: HooksConfig[HookType] | HookConfig[] | undefined,
  context: HookContext
): Promise<HookResult[]> {
  if (!hookConfig) {
    return [];
  }

  // Handle array of hooks
  if (Array.isArray(hookConfig)) {
    const results: HookResult[] = [];
    for (const h of hookConfig) {
      const result = await executeSingleHook(h, context);
      results.push(result);
    }
    return results;
  }

  // Single hook config
  const result = await executeSingleHook(hookConfig, context);
  return [result];
}

/**
 * Execute single hook
 */
async function executeSingleHook(
  hook: HookConfig,
  context: HookContext
): Promise<HookResult> {
  try {
    // File-based hook
    if (hook.file) {
      return await executeFileHook(hook.file, context);
    }

    // Script-based hook
    if (hook.script) {
      return await executeScriptHook(hook.script, context);
    }

    return {
      hook: 'unknown',
      status: 'skipped',
    };
  } catch (error) {
    return {
      hook: hook.file || hook.script || 'unknown',
      status: 'failed',
      error: error as Error,
    };
  }
}

/**
 * Execute file-based hook
 */
async function executeFileHook(
  file: string,
  context: HookContext
): Promise<HookResult> {
  const hookPath = path.join(context.template.path, 'hooks', file);

  if (!(await fs.pathExists(hookPath))) {
    logger.debug(`钩子文件不存在: ${hookPath}`);
    return {
      hook: file,
      status: 'skipped',
    };
  }

  // Determine hook type by extension
  const ext = path.extname(file);

  if (ext === '.js' || ext === '.mjs') {
    return await executeJsHook(hookPath, context);
  } else if (ext === '.sh') {
    return await executeShellHook(hookPath, context);
  } else {
    logger.debug(`不支持的钩子类型: ${ext}`);
    return {
      hook: file,
      status: 'skipped',
    };
  }
}

/**
 * Execute JavaScript hook
 */
async function executeJsHook(
  hookPath: string,
  context: HookContext
): Promise<HookResult> {
  try {
    const hookFn = require(hookPath);
    if (typeof hookFn === 'function') {
      await hookFn(context);
    }
    return {
      hook: hookPath,
      status: 'success',
    };
  } catch (error) {
    return {
      hook: hookPath,
      status: 'failed',
      error: error as Error,
    };
  }
}

/**
 * Execute shell hook
 */
async function executeShellHook(
  hookPath: string,
  context: HookContext
): Promise<HookResult> {
  try {
    await execAsync(`chmod +x "${hookPath}"`);
    await execAsync(`"${hookPath}"`, {
      cwd: context.workDir || process.cwd(),
      env: { ...process.env, ...context.variables },
    });
    return {
      hook: hookPath,
      status: 'success',
    };
  } catch (error) {
    return {
      hook: hookPath,
      status: 'failed',
      error: error as Error,
    };
  }
}

/**
 * Execute script hook
 */
async function executeScriptHook(
  script: string,
  context: HookContext
): Promise<HookResult> {
  try {
    await execAsync(script, {
      cwd: context.workDir || process.cwd(),
      env: { ...process.env, ...context.variables },
    });
    return {
      hook: script,
      status: 'success',
    };
  } catch (error) {
    return {
      hook: script,
      status: 'failed',
      error: error as Error,
    };
  }
}
