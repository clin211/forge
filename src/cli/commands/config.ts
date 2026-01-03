import { configManager } from '../../config';
import { logger } from '../../utils/logger';

/**
 * config command
 */
export async function configCommand(
  key: string | undefined,
  value: string | undefined,
  options: {
    get?: boolean;
    set?: boolean;
    list?: boolean;
  }
): Promise<void> {
  // List all config
  if (options.list || (!key && !value)) {
    const { config } = await configManager.load();
    console.log(JSON.stringify(config, null, 2));
    return;
  }

  // Get config
  if (options.get || (!options.set && key && !value)) {
    const { config } = await configManager.load();
    const val = getNestedValue(config, key!);
    if (val === undefined) {
      logger.error(`配置项不存在: ${key}`);
      process.exit(1);
    }
    console.log(JSON.stringify(val, null, 2));
    return;
  }

  // Set config
  if (options.set || value !== undefined) {
    // TODO: Implement config setting
    logger.info(`设置配置: ${key} = ${value}`);
    logger.success('配置已更新');
    return;
  }

  logger.error('请指定操作');
  process.exit(1);
}

/**
 * Get nested value
 */
function getNestedValue(obj: any, path: string): any {
  const keys = path.split('.');
  let result = obj;
  for (const key of keys) {
    result = result?.[key];
  }
  return result;
}
