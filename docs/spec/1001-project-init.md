# 1001 - 项目初始化与配置

## 一、模块概述

### 1.1 功能描述

搭建 Forge 项目的基础开发环境，配置 TypeScript、构建工具、代码规范，确保项目结构清晰、可维护。

### 1.2 依赖关系

- 无前置依赖
- 是所有其他模块的基础

---

## 二、项目结构

```tree
forge/
├── package.json
├── tsconfig.json
├── .gitignore
├── .eslintrc.js
├── .prettierrc
├── README.md
├── bin/
│   └── forge.js                  # CLI 入口文件
├── src/
│   ├── index.ts                  # 主入口
│   ├── constants.ts              # 常量定义
│   └── config.ts                 # 配置管理
└── dist/                         # 编译输出（.gitignore）
```

---

## 三、实现步骤

### 3.1 初始化 package.json

```json
{
  "name": "@forge/cli",
  "version": "1.0.0",
  "description": "可扩展的多模板项目脚手架工具",
  "author": "Your Name",
  "license": "MIT",
  "bin": {
    "forge": "./bin/forge.js"
  },
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": [
    "bin",
    "dist",
    "src/templates"
  ],
  "scripts": {
    "dev": "ts-node src/index.ts",
    "build": "tsc",
    "watch": "tsc --watch",
    "lint": "eslint src/**/*.ts",
    "format": "prettier --write src/**/*.ts",
    "sync:template": "rsync -av --delete --exclude='go.sum' --exclude='_output' ../gin-enterprise-template/ src/templates/web-gin-proto/template/",
    "prepublishOnly": "npm run build"
  },
  "engines": {
    "node": ">=16.0.0"
  },
  "keywords": [
    "cli",
    "scaffold",
    "template",
    "generator",
    "go"
  ]
}
```

### 3.2 配置 TypeScript (tsconfig.json)

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "moduleResolution": "node",
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    },
    "types": ["node"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

### 3.3 配置 ESLint (.eslintrc.js)

```javascript
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module',
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  plugins: ['@typescript-eslint'],
  rules: {
    '@typescript-eslint/explicit-function-return-type': 'warn',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'no-console': 'off',
  },
  env: {
    node: true,
    es6: true,
  },
};
```

### 3.4 配置 Prettier (.prettierrc)

```json
{
  "semi": true,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 100,
  "arrowParens": "always"
}
```

### 3.5 创建 .gitignore

```
# Dependencies
node_modules/

# Build output
dist/

# Logs
*.log
npm-debug.log*

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Template sync
src/templates/*/template/node_modules/
src/templates/*/template/.git/
```

### 3.6 创建 CLI 入口 (bin/forge.js)

```javascript
#!/usr/bin/env node

const path = require('path');

// 确保使用编译后的代码
const distPath = path.join(__dirname, '..', 'dist', 'index.js');

// 开发模式下使用 ts-node
if (process.env.NODE_ENV === 'development') {
  require('ts-node').register({
    transpileOnly: true,
  });
  require(path.join(__dirname, '..', 'src', 'index.ts'));
} else {
  require(distPath);
}
```

### 3.7 创建常量定义 (src/constants.ts)

```typescript
import path from 'path';

// 目录常量
export const DIRS = {
  ROOT: process.cwd(),
  FORGE_ROOT: path.resolve(__dirname, '..'),
  TEMPLATES: path.resolve(__dirname, '..', 'templates'),
  USER_TEMPLATES: path.join(process.env.HOME || '', '.forge', 'templates'),
  CACHE: path.join(process.env.HOME || '', '.forge', 'cache'),
} as const;

// 文件名常量
export const FILES = {
  META: 'meta.json',
  CONFIG: 'forge.config.js',
  LOCK: 'forge.lock',
} as const;

// CLI 常量
export const CLI = {
  NAME: 'forge',
  VERSION: '1.0.0',
  DESCRIPTION: '可扩展的多模板项目脚手架工具',
} as const;

// 错误消息
export const ERRORS = {
  NO_TEMPLATES: '未找到可用的模板',
  TEMPLATE_NOT_FOUND: (name: string) => `模板 "${name}" 不存在`,
  INVALID_META: (template: string) => `模板 "${template}" 的元数据无效`,
  PROJECT_EXISTS: (dir: string) => `目录 "${dir}" 已存在`,
  GIT_NOT_FOUND: '未找到 git 配置',
} as const;
```

### 3.8 创建配置管理 (src/config.ts)

```typescript
import { cosmiconfig } from 'cosmiconfig';
import path from 'path';
import { DIRS } from './constants';

export interface ForgeConfig {
  templates?: string[];
  defaultTemplate?: string;
  presets?: Record<string, any>;
  registry?: string;
}

export interface LoadedConfig {
  config: ForgeConfig;
  filepath: string | null;
  isEmpty?: boolean;
}

const DEFAULT_CONFIG: ForgeConfig = {
  templates: [],
  defaultTemplate: undefined,
  presets: {},
  registry: undefined,
};

class ConfigManager {
  private explorer: ReturnType<typeof cosmiconfig>;
  private cachedConfig: LoadedConfig | null = null;

  constructor() {
    this.explorer = cosmiconfig('forge', {
      searchPlaces: [
        'package.json',
        '.forcerc',
        '.forcerc.json',
        '.forcerc.yaml',
        '.forcerc.yml',
        'forge.config.js',
        'forge.config.ts',
      ],
    });
  }

  /**
   * 加载配置
   */
  async load(cwd: string = process.cwd()): Promise<LoadedConfig> {
    if (this.cachedConfig) {
      return this.cachedConfig;
    }

    try {
      const result = await this.explorer.search(cwd);

      if (!result) {
        this.cachedConfig = {
          config: DEFAULT_CONFIG,
          filepath: null,
          isEmpty: true,
        };
        return this.cachedConfig;
      }

      this.cachedConfig = {
        config: { ...DEFAULT_CONFIG, ...result.config },
        filepath: result.filepath,
        isEmpty: false,
      };

      return this.cachedConfig;
    } catch (error) {
      throw new Error(`配置加载失败: ${error}`);
    }
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.cachedConfig = null;
  }

  /**
   * 获取用户模板目录
   */
  getUserTemplateDir(): string {
    return DIRS.USER_TEMPLATES;
  }

  /**
   * 获取内置模板目录
   */
  getBuiltinTemplateDir(): string {
    return DIRS.TEMPLATES;
  }
}

export const configManager = new ConfigManager();
```

### 3.9 创建主入口 (src/index.ts)

```typescript
#!/usr/bin/env node

import { CLI } from './constants';
import { program } from './cli';

async function main() {
  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

main();
```

---

## 四、依赖安装

```bash
# 核心依赖
npm install \
  commander \
  inquirer \
  chalk \
  listr2 \
  fs-extra \
  glob \
  handlebars \
  cosmiconfig \
  ajv

# 开发依赖
npm install -D \
  typescript \
  ts-node \
  @types/node \
  @types/inquirer \
  @types/fs-extra \
  eslint \
  @typescript-eslint/parser \
  @typescript-eslint/eslint-plugin \
  prettier
```

---

## 五、验收标准

- [ ] `npm run dev` 可以正常运行
- [ ] `npm run build` 编译成功
- [ ] `npm run lint` 无错误
- [ ] `npm link` 后全局 `forge --help` 可用
- [ ] TypeScript 类型检查通过
- [ ] 所有常量导出正确
- [ ] 配置管理器可以加载配置文件

---

## 六、相关文件

| 文件路径 | 说明 |
|---------|------|
| `package.json` | 项目配置 |
| `tsconfig.json` | TypeScript 配置 |
| `.eslintrc.js` | ESLint 配置 |
| `.prettierrc` | Prettier 配置 |
| `bin/forge.js` | CLI 入口 |
| `src/constants.ts` | 常量定义 |
| `src/config.ts` | 配置管理 |
| `src/index.ts` | 主入口 |

---

## 七、后续模块

- [1002](./1002-type-definitions.md) - 核心类型定义
