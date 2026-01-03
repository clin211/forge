import { exec } from 'child_process';
import { promisify } from 'util';
import { logger } from '../../utils';

const execAsync = promisify(exec);

/**
 * Run commands
 */
export async function runCommands(
  commands: string[],
  variables: Record<string, string>,
  cwd: string
): Promise<string[]> {
  const results: string[] = [];

  for (const cmd of commands) {
    const rendered = renderCommand(cmd, variables);
    await runCommand(rendered, cwd);
    results.push(rendered);
  }

  return results;
}

/**
 * Render command
 */
function renderCommand(cmd: string, variables: Record<string, string>): string {
  let result = cmd;
  for (const [key, val] of Object.entries(variables)) {
    result = result.split(`{{${key}}}`).join(val);
    result = result.split(`{{ ${key} }}`).join(val);
  }
  return result;
}

/**
 * Run single command
 */
async function runCommand(cmd: string, cwd: string): Promise<void> {
  try {
    logger.debug(`执行命令: ${cmd}`);
    await execAsync(cmd, { cwd });
  } catch (error) {
    // Command failure doesn't throw error, just log
    logger.warn(`命令执行失败: ${cmd}`);
  }
}
