import { CreateOptions } from '../../types';

/**
 * Options processor
 */
export class OptionsProcessor {
  /**
   * Process create options
   */
  static processCreateOptions(args: Record<string, any>): CreateOptions {
    const options: CreateOptions = {
      name: args.name ?? '',
      template: args.template,
      preset: args.preset,
      force: args.force || false,
      offline: args.offline || false,
      yes: args.yes || false,
      verbose: args.verbose || false,
    };

    // Extract other options as answers
    for (const [key, value] of Object.entries(args)) {
      if (key.startsWith('enable-') || key.startsWith('with-') || key.startsWith('without-')) {
        if (!options.answers) {
          options.answers = {};
        }
        const promptKey = key.replace(/^(enable|with|without)-/, '');
        options.answers[promptKey] = value;
      }
    }

    return options;
  }

  /**
   * Validate create options
   */
  static validateCreateOptions(options: CreateOptions): void {
    if (!options.name || options.name.trim() === '') {
      throw new Error('项目名称不能为空');
    }

    // Validate project name format
    if (!/^[a-z0-9-]+$/.test(options.name)) {
      throw new Error('项目名称只能包含小写字母、数字和连字符');
    }
  }

  /**
   * Merge default options
   */
  static withDefaults(options: Partial<CreateOptions>): CreateOptions {
    return {
      force: false,
      offline: false,
      yes: false,
      verbose: false,
      name: options.name || '',
      template: options.template || '',
      ...options,
    };
  }
}
