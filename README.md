# Forge - 可扩展的多模板项目脚手架工具

<div align="center">

**一个强大的 CLI 工具，支持从 GitHub 拉取模板，插件化架构，轻松扩展自定义模板**

[![CLI Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/your-org/forge)
[![Node](https://img.shields.io/badge/node-%3E%3D16.0.0-brightgreen.svg)](https://nodejs.org)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[功能特性](#功能特性) • [快速开始](#快速开始) • [使用指南](#使用指南) • [开发文档](#开发文档) • [贡献指南](#贡献指南)

</div>

---

## 目录

- [功能特性](#功能特性)
- [快速开始](#快速开始)
- [安装](#安装)
- [使用指南](#使用指南)
  - [添加模板](#添加模板)
  - [创建项目](#创建项目)
  - [模板管理](#模板管理)
  - [配置管理](#配置管理)
- [命令参考](#命令参考)
- [模板系统](#模板系统)
- [开发文档](#开发文档)
- [FAQ](#faq)
- [许可证](#许可证)

---

## 功能特性

### 核心特性

- **🚀 GitHub 集成** - 直接从 GitHub 仓库拉取项目模板
- **🔌 插件化架构** - 模板独立管理，轻松扩展
- **📝 交互式表单** - 根据模板动态生成配置表单
- **🎯 精确替换** - 支持正则表达式和文本替换
- **📂 文件重命名** - 自动根据变量重命名文件和目录
- **🔧 钩子系统** - 在生成周期的各个阶段执行自定义脚本
- **⚡ 高性能** - 基于 TypeScript，快速编译和执行
- **💾 模板缓存** - 本地缓存模板，支持增量更新

### 支持的模板来源

- **Git 仓库** - GitHub, GitLab 等任何 Git 托管平台
- **本地路径** - 从本地目录添加模板
- **模板市场** - 未来支持（计划中）

---

## 快速开始

### 30 秒创建你的第一个项目

```bash
# 安装 Forge
pnpm add -g @forge/cli

# 添加模板（从 GitHub 或本地目录）
forge template add https://github.com/your-org/go-template.git

# 创建项目
forge create my-awesome-api

# 进入项目目录
cd my-awesome-api

# 启动开发服务器
make run
```

> 注意: 使用 Git 仓库作为模板时，仓库根目录必须包含 `meta.json` 文件。

---

## 安装

### 环境要求

- **Node.js** >= 16.0.0
- **Git** - 用于克隆远程模板
- **pnpm** >= 8.0.0 (推荐)

### 全局安装

```bash
# 使用 pnpm (推荐)
pnpm add -g @forge/cli

# 或使用 npm
npm install -g @forge/cli

# 或使用 yarn
yarn global add @forge/cli
```

### 验证安装

```bash
forge --version
# 输出: 1.0.0

forge --help
# 查看帮助信息
```

---

## 使用指南

### 添加模板

在使用 `forge create` 之前，需要先添加模板。

#### 从本地目录添加

```bash
# 添加本地模板目录
forge template add ./path/to/template --name my-template
```

#### 从 GitHub 仓库添加

```bash
# 完整 URL
forge template add https://github.com/user/go-template.git

# 简写形式
forge template add github.com/user/go-template

# 指定分支
forge template add https://github.com/user/repo.git#develop

# 指定模板名称
forge template add https://github.com/user/repo.git --name my-template
```

> 注意: Git 仓库必须包含 `meta.json` 文件才能被识别为有效的 Forge 模板。

### 查看可用模板

```bash
# 列出所有模板
forge template list

# 按分类筛选
forge template list --category backend

# 按标签筛选
forge template list --tag go

# JSON 格式输出
forge template list --json
```

输出示例：
```
可用模板:

backend:
  web-gin-proto - 基于 Gin 框架的 Go 企业级项目脚手架，包含完整的分层架构、配置管理、日志、中间件等
    来源: /Users/forest/code/backend/Go/template/forge/templates/web-gin-proto
```

### 创建项目

#### 交互式创建

```bash
forge create
```

这将启动交互式向导，引导你完成项目创建：
1. **选择模板** - 从可用模板列表中选择
2. **输入项目名称** - 输入你的项目名称
3. **配置参数** - 根据模板要求输入相关配置
4. **生成项目** - 自动生成项目文件

#### 指定项目名称

```bash
forge create my-awesome-api
```

#### 使用指定模板

```bash
forge create my-api --template web-gin-proto
```

#### 使用默认值（跳过交互）

```bash
forge create my-api -t web-gin-proto --yes
```

#### 强制覆盖已存在目录

```bash
forge create my-api --force
```

### 创建选项详解

| 选项 | 简写 | 描述 | 默认值 |
|------|------|------|--------|
| `--template <name>` | `-t` | 使用指定模板 | 第一个可用模板 |
| `--output <path>` | `-o` | 输出目录 | `./<name>` |
| `--preset <name>` | `-p` | 使用预设配置 | - |
| `--force` | `-f` | 强制覆盖已存在目录 | `false` |
| `--offline` | - | 离线模式（不更新模板） | `false` |
| `--yes` | `-y` | 使用默认值跳过交互 | `false` |
| `--verbose` | - | 详细输出 | `false` |
| `--silent` | - | 静默模式 | `false` |
| `--enable-<feature>` | - | 启用指定功能 | - |
| `--without-<feature>` | - | 禁用指定功能 | - |

### 示例

```bash
# 使用 Gin 模板创建 API 项目
forge create my-api -t web-gin-proto

# 指定输出目录
forge create my-api -o ./projects/my-api

# 使用预设配置
forge create my-api -p production

# 启用 Redis 功能
forge create my-api --enable-redis

# 禁用 MongoDB 功能
forge create my-api --without-mongodb

# 组合多个选项
forge create my-api -t web-gin-proto -f -y --enable-redis --enable-mysql
```

---

## 模板管理

### 列出可用模板

```bash
forge template list
```

### 查看模板详情

```bash
forge template info web-gin-proto
```

输出示例：
```
Gin 企业级项目模板 (web-gin-proto)

描述: 基于 Gin 框架的 Go 企业级项目脚手架，包含完整的分层架构、配置管理、日志、中间件等
版本: 1.0.0
作者: Forest
分类: backend
标签: go, gin, api, rest, grpc
路径: /Users/forest/.forge/templates/web-gin-proto
来源: /Users/forest/code/backend/Go/template/forge/templates/web-gin-proto
添加时间: 2025-12-31T14:31:08.132Z
```

### 添加自定义模板

```bash
# 从本地目录添加
forge template add ./my-custom-template

# 指定模板名称
forge template add ./my-custom-template --name my-template

# 从 Git 仓库添加
forge template add https://github.com/user/template.git

# 指定分支
forge template add https://github.com/user/template.git#develop
```

### 更新模板

从原始来源更新已缓存的模板：

```bash
forge template update web-gin-proto
```

### 移除模板

```bash
forge template remove my-custom-template
```

---

## 配置管理

### 配置文件

Forge 使用 `~/.forge/configs.json` 作为全局配置文件，所有 forge 相关的数据都存储在 `~/.forge/` 目录下。

```text
~/.forge/
├── configs.json      # 配置文件
├── templates/        # 模板缓存
│   └── web-gin-proto/
└── cache/            # 下载缓存
```

配置文件格式：

```json
{
  "templates": {
    "web-gin-proto": {
      "name": "web-gin-proto",
      "source": "https://github.com/user/go-template.git",
      "addedAt": "2025-12-31T14:31:08.132Z",
      "updatedAt": "2025-12-31T14:31:08.133Z"
    }
  },
  "defaultTemplate": "web-gin-proto",
  "preferences": {
    "autoUpdate": true,
    "checkUpdateInterval": 24
  }
}
```

---

## 命令参考

### 全局选项

适用于所有命令的选项：

| 选项 | 描述 |
|------|------|
| `-v, --version` | 输出版本号 |
| `-h, --help` | 显示帮助信息 |
| `--verbose` | 详细输出 |
| `--silent` | 静默模式 |

### create 命令

创建新项目。

```bash
forge create [name] [options]
```

**参数:**
- `name` - 项目名称（可选，默认使用当前目录名）

**选项:** 见上文 [创建选项详解](#创建选项详解)

### template 命令

管理项目模板。

```bash
forge template [command] [options]
```

**子命令:**

| 命令 | 描述 |
|------|------|
| `list` | 列出可用模板 |
| `info <name>` | 查看模板详情 |
| `add <url\|path>` | 添加新模板 |
| `remove <name>` | 移除模板 |
| `update <name>` | 更新模板 |

**选项:**

| 选项 | 描述 |
|------|------|
| `-n, --name <name>` | 指定模板名称 |
| `-c, --category <category>` | 按分类筛选 |
| `-t, --tag <tag>` | 按标签筛选 |
| `--json` | 以 JSON 格式输出 |

### config 命令

管理 Forge 配置。

```bash
forge config [key] [value] [options]
```

**选项:**

| 选项 | 描述 |
|------|------|
| `--get` | 获取配置值 |
| `--set` | 设置配置值 |
| `--list` | 列出所有配置 |

---

## 模板系统

### 模板结构

一个完整的模板包含以下结构：

```
template-name/
├── meta.json           # 模板元数据（必需）
├── template/           # 模板文件（必需）
│   ├── cmd/
│   ├── internal/
│   ├── go.mod
│   └── ...
└── hooks/              # 钩子脚本（可选）
    ├── pre-create.js
    └── post-create.js
```

### meta.json 规范

```json
{
  "$schema": "../schema/template-meta.json",
  "name": "web-gin-proto",
  "displayName": "Gin 企业级项目模板",
  "description": "基于 Gin 框架的 Go 企业级项目脚手架",
  "version": "1.0.0",
  "author": "Forest",
  "tags": ["go", "gin", "api", "rest", "grpc"],
  "category": "backend",
  "priority": 100,

  "prompts": [
    {
      "name": "moduleName",
      "type": "input",
      "message": "Go Module 路径",
      "default": "github.com/your-org/{{projectName}}",
      "validate": "modulePath",
      "transform": "trim"
    }
  ],

  "variables": {
    "SERVICE_NAME": "{{serviceName}}",
    "DB_NAME": "{{snakecase projectName}}_db"
  },

  "replacements": [
    {
      "pattern": "**/*.go",
      "rules": [
        { "from": "github.com/old/repo", "to": "{{moduleName}}" }
      ]
    }
  ],

  "renames": [
    {
      "from": "cmd/old-service",
      "to": "cmd/{{SERVICE_NAME}}"
    }
  ],

  "postCreate": {
    "commands": ["go mod tidy"],
    "messages": ["项目创建完成！", "进入项目目录: cd {{projectName}}"]
  }
}
```

### 支持的 Prompt 类型

| 类型 | 说明 | 示例 |
|------|------|------|
| `input` | 文本输入 | 项目名称、模块路径 |
| `confirm` | 确认选择 | 是否启用某个功能 |
| `checkbox` | 多选框 | 选择功能模块 |
| `list` | 单选列表 | 选择框架版本 |
| `password` | 密码输入 | 敏感信息 |

### 内置校验器

| 校验器 | 说明 |
|--------|------|
| `required` | 必填字段 |
| `email` | 邮箱格式 |
| `url` | URL 格式 |
| `modulePath` | Go module 路径 |
| `projectName` | 项目名称格式 |
| `semver` | 语义化版本号 |
| `port` | 端口号 |

### 内置过滤器

| 过滤器 | 说明 | 示例 |
|--------|------|------|
| `trim` | 去除首尾空格 | |
| `lowercase` | 转小写 | |
| `uppercase` | 转大写 | |
| `kebabcase` | kebab-case | my-project |
| `snakecase` | snake_case | my_project |
| `pascalcase` | PascalCase | MyProject |
| `camelcase` | camelCase | myProject |

### 内置变量

以下变量在所有模板中可用：

| 变量 | 说明 | 示例 |
|------|------|------|
| `{{projectName}}` | 项目名称 | my-api |
| `{{gitUser}}` | Git 用户名 | John Doe |
| `{{gitEmail}}` | Git 邮箱 | john@example.com |
| `{{OS}}` | 操作系统 | darwin |
| `{{arch}}` | 系统架构 | x64 |

---

## 钩子系统

### 可用的钩子

| 钩子 | 触发时机 |
|------|----------|
| `preCreate` | 创建项目前 |
| `postCreate` | 创建项目后 |
| `preCopy` | 复制文件前 |
| `postCopy` | 复制文件后 |
| `preReplace` | 内容替换前 |
| `postReplace` | 内容替换后 |
| `preRename` | 文件重命名前 |
| `postRename` | 文件重命名后 |

### JavaScript 钩子示例

```javascript
// hooks/pre-create.js
module.exports = async function (context) {
  const { template, variables, outputPath } = context;

  console.log('准备创建项目...');
  console.log('模板:', template.name);
  console.log('项目名:', variables.projectName);
  console.log('输出目录:', outputPath);
};
```

---

## 开发文档

### 项目结构

```text
forge/
├── package.json           # 项目配置
├── tsconfig.json          # TypeScript 配置
├── README.md              # 项目文档
├── bin/                   # CLI 入口
│   └── forge.js
├── src/                   # 源代码
│   ├── index.ts           # 主入口
│   ├── cli/               # CLI 层
│   │   ├── program.ts
│   │   └── commands/
│   ├── core/              # 核心层
│   │   ├── template/      # 模板系统
│   │   ├── generator/     # 生成引擎
│   │   └── hooks.ts       # 钩子系统
│   ├── prompts/           # 交互系统
│   ├── validators/        # 校验器
│   ├── utils/             # 工具函数
│   ├── types/             # 类型定义
│   └── schemas/           # JSON Schema
└── dist/                  # 编译输出
```

### 开发模式

```bash
# 克隆仓库
git clone https://github.com/your-org/forge.git
cd forge

# 安装依赖
pnpm install

# 开发模式运行
pnpm dev

# 构建项目
pnpm run build

# 本地链接
pnpm link
```

### 调试模式

```bash
# 启用详细输出
forge create my-api --verbose
```

---

## FAQ

### Q: 如何添加自定义模板？

A: 使用 `forge template add` 命令添加本地目录或 Git 仓库作为模板。

```bash
# 本地模板
forge template add ./my-template

# Git 仓库
forge template add https://github.com/user/template.git
```

### Q: 模板存储在哪里？

A: 所有 forge 相关数据都存储在 `~/.forge/` 目录下：
- `~/.forge/configs.json` - 配置文件
- `~/.forge/templates/` - 模板缓存
- `~/.forge/cache/` - 下载缓存

### Q: 如何更新已添加的模板？

A: 使用 `forge template update <name>` 命令从原始来源更新模板。

### Q: 可以直接使用 GitHub 仓库作为模板吗？

A: 可以，但仓库必须包含 `meta.json` 文件才能被识别为有效的 Forge 模板。

### Q: 模板变量如何使用？

A: 在 meta.json 的 `prompts` 中定义变量，在 `variables`、`replacements`、`renames` 中使用 `{{变量名}}` 引用。

### Q: 如何支持条件文件？

A: 在 meta.json 中使用 `conditionalFiles` 字段定义条件规则。

### Q: 钩子失败怎么办？

A: 钩子失败会阻止项目创建。检查钩子文件语法和权限，或使用 `--verbose` 查看详细错误信息。

---

## 贡献指南

欢迎贡献！请查看 [CONTRIBUTING.md](CONTRIBUTING.md) 了解详情。

### 开发流程

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

---

## 许可证

MIT © [Your Name]

---

## 致谢

- [Commander.js](https://commander.js/) - CLI 框架
- [Inquirer.js](https://www.npmjs.com/package/inquirer) - 交互式命令行界面
- [Listr2](https://www.npmjs.com/package/listr2) - 任务进度展示
- [Handlebars](https://www.npmjs.com/package/handlebars) - 模板引擎
- [Chalk](https://www.npmjs.com/package/chalk) - 终端输出美化

---

## 联系方式

- **Issues**: [GitHub Issues](https://github.com/your-org/forge/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/forge/discussions)
- **Email**: your-email@example.com

---

<div align="center">

**Made with ❤️ by [Your Name]**

</div>
