import chalk from 'chalk';

/**
 * Log level
 */
export enum LogLevel {
  SILENT = 0,
  ERROR = 1,
  WARN = 2,
  INFO = 3,
  SUCCESS = 4,
  DEBUG = 5,
}

/**
 * Logger configuration
 */
export interface LoggerConfig {
  level?: LogLevel;
  prefix?: string;
  timestamp?: boolean;
}

/**
 * Logger utility
 */
export class Logger {
  private level: LogLevel;
  private prefix?: string;
  private timestamp: boolean;
  colors: any; // chalk instance

  constructor(config: LoggerConfig = {}) {
    this.level = config.level ?? LogLevel.INFO;
    this.prefix = config.prefix;
    this.timestamp = config.timestamp ?? false;
  }

  /**
   * Format prefix
   */
  private formatPrefix(): string {
    const parts: string[] = [];

    if (this.timestamp) {
      parts.push(chalk.gray(`[${new Date().toLocaleTimeString()}]`));
    }

    if (this.prefix) {
      parts.push(chalk.cyan(`[${this.prefix}]`));
    }

    return parts.join(' ');
  }

  /**
   * Output log
   */
  private log(message: string, ...args: any[]): void {
    const prefix = this.formatPrefix();
    const fullMessage = prefix ? `${prefix} ${message}` : message;
    console.log(fullMessage, ...args);
  }

  /**
   * Success message
   */
  success(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.SUCCESS) {
      this.log(chalk.green('✔'), chalk.green(message), ...args);
    }
  }

  /**
   * Info message
   */
  info(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.INFO) {
      this.log(chalk.blue('ℹ'), chalk.blue(message), ...args);
    }
  }

  /**
   * Warning
   */
  warn(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.WARN) {
      this.log(chalk.yellow('⚠'), chalk.yellow(message), ...args);
    }
  }

  /**
   * Error
   */
  error(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.ERROR) {
      this.log(chalk.red('✖'), chalk.red(message), ...args);
    }
  }

  /**
   * Debug
   */
  debug(message: string, ...args: any[]): void {
    if (this.level >= LogLevel.DEBUG) {
      this.log(chalk.gray('◆'), chalk.gray(message), ...args);
    }
  }

  /**
   * Separator line
   */
  separator(char: string = '─', length: number = 50): void {
    console.log(chalk.gray(char.repeat(length)));
  }

  /**
   * Empty line
   */
  newline(): void {
    console.log('');
  }

  /**
   * Title
   */
  title(text: string): void {
    this.newline();
    this.separator('=', 60);
    console.log(chalk.bold.white(text));
    this.separator('=', 60);
    this.newline();
  }

  /**
   * Subtitle
   */
  subtitle(text: string): void {
    this.newline();
    console.log(chalk.bold.white(text));
    this.separator();
  }

  /**
   * List
   */
  list(items: string[], indent: number = 2): void {
    items.forEach(item => {
      console.log(' '.repeat(indent) + chalk.white('•') + ' ' + chalk.white(item));
    });
  }

  /**
   * Set log level
   */
  setLevel(level: LogLevel): void {
    this.level = level;
  }
}

/**
 * Global logger instance
 */
export const logger = new Logger();

/**
 * Export chalk for colored output
 */
logger.colors = chalk;

/**
 * Create logger with prefix
 */
export function createLogger(prefix: string): Logger {
  return new Logger({ prefix });
}
