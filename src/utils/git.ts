import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Git utility functions
 */

/**
 * Get git username
 */
export async function getGitUser(): Promise<string> {
  try {
    const { stdout } = await execAsync('git config --get user.name');
    return stdout.trim();
  } catch {
    return 'Unknown User';
  }
}

/**
 * Get git email
 */
export async function getGitEmail(): Promise<string> {
  try {
    const { stdout } = await execAsync('git config --get user.email');
    return stdout.trim();
  } catch {
    return 'unknown@example.com';
  }
}

/**
 * Initialize git repository
 */
export async function initGitRepo(cwd: string): Promise<void> {
  await execAsync('git init', { cwd });
}

/**
 * Check if in git repository
 */
export async function isGitRepo(cwd: string = process.cwd()): Promise<boolean> {
  try {
    await execAsync('git rev-parse --is-inside-work-tree', { cwd });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get git remote URL
 */
export async function getGitRemoteUrl(cwd: string = process.cwd()): Promise<string | null> {
  try {
    const { stdout } = await execAsync('git config --get remote.origin.url', { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Execute git commit
 */
export async function gitCommit(
  message: string,
  cwd: string,
  options?: { allowEmpty?: boolean }
): Promise<void> {
  const args = options?.allowEmpty ? '--allow-empty' : '';
  await execAsync(`git add . && git commit -m "${message}" ${args}`, { cwd });
}

/**
 * Get current branch name
 */
export async function getCurrentBranch(cwd: string = process.cwd()): Promise<string> {
  try {
    const { stdout } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd });
    return stdout.trim();
  } catch {
    return 'main';
  }
}
