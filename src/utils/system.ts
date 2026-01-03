import os from 'os';

/**
 * Get operating system type
 */
export function getOS(): string {
  return process.platform;
}

/**
 * Get system architecture
 */
export function getArch(): string {
  return process.arch;
}

/**
 * Get CPU core count
 */
export function getCpuCount(): number {
  return os.cpus().length;
}

/**
 * Get memory information
 */
export function getMemoryInfo(): { total: number; free: number } {
  return {
    total: os.totalmem(),
    free: os.freemem(),
  };
}

/**
 * Get user home directory
 */
export function getHomeDir(): string {
  return os.homedir();
}

/**
 * Get temp directory
 */
export function getTempDir(): string {
  return os.tmpdir();
}

/**
 * Get user info
 */
export function getUserInfo(): { username: string; homedir: string } {
  return {
    username: os.userInfo().username,
    homedir: os.homedir(),
  };
}

/**
 * Get current working directory
 */
export function getCwd(): string {
  return process.cwd();
}

/**
 * Check if Windows
 */
export function isWindows(): boolean {
  return process.platform === 'win32';
}

/**
 * Check if macOS
 */
export function isMac(): boolean {
  return process.platform === 'darwin';
}

/**
 * Check if Linux
 */
export function isLinux(): boolean {
  return process.platform === 'linux';
}
