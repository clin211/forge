# Forge - 可扩展项目脚手架技术方案

## 一、项目概述

### 1.1 目标

创建一个可扩展的多模板 CLI 工具，支持：

- 基于 `gin-enterprise-template` 模板（内部命名 `web-gin-proto`）生成 Go 项目
- 插件化架构，轻松添加新模板
- 每个模板定义自己的交互参数和替换规则
- 动态生成配置表单，用户体验友好

### 1.2 核心价值

- **可扩展**：插件化模板架构，新增模板无需修改核心代码
- **类型安全**：模板元数据采用 JSON Schema 定义，参数类型校验
- **用户友好**：根据模板动态生成交互表单
- **易于维护**：模板与 CLI 解耦，模板独立迭代

---

## 二、技术选型

### 2.1 CLI 框架

- **Commander.js**：命令定义与参数解析
- **Inquirer**：交互式命令行界面
- **Chalk**：终端输出美化
- **Listr2**：任务进度展示

### 2.2 核心库

- **fs-extra**：增强文件系统操作
- **glob**：文件模式匹配
- **handlebars**：模板变量替换
- **zod**：运行时类型校验

### 2.3 配置管理

- **cosmiconfig**：配置文件加载
- **JSON Schema**：模板元数据定义

---

## 三、模板元数据规范

### 3.1 模板目录结构

```tree
src/templates/
├── web-gin-proto/           # Gin 企业级模板
│   ├── meta.json            # 模板元数据（必须）
│   ├── template/            # 模板文件
│   │   ├── cmd/
│   │   ├── internal/
│   │   ├── go.mod
│   │   └── ...
│   └── hooks/               # 钩子脚本（可选）
│       ├── pre-create.js
│       └── post-create.js
└── [其他模板]/
```

### 3.2 meta.json 规范

```json
{
  "$schema": "../schema/template-meta.json",
  "name": "web-gin-proto",
  "displayName": "Gin 企业级项目模板",
  "description": "基于 Gin 框架的 Go 企业级项目脚手架，包含完整的分层架构、配置管理、日志、中间件等",
  "version": "1.0.0",
  "author": "Your Name",
  "tags": ["go", "gin", "api", "rest"],
  "category": "backend",
  "priority": 100,

  // 交互式输入参数定义
  "prompts": [
    {
      "name": "moduleName",
      "type": "input",
      "message": "Go Module 路径",
      "default": "github.com/your-org/{{ projectName }}",
      "validate": "modulePath",
      "transform": "trim"
    },
    {
      "name": "author",
      "type": "input",
      "message": "作者名称",
      "default": "{{ gitUser }}",
      "transform": "trim"
    }
  ],

  // 模板变量计算规则
  "variables": {
    "SERVICE_NAME": "{{ projectName }}-apiserver",
    "DB_NAME": "{{ projectName | snakecase }}_db",
    "REGISTRY": "{{ moduleName | orgpart }}"
  },

  // 文件替换规则
  "replacements": [
    {
      "pattern": "**/*.go",
      "rules": [
        { "from": "github.com/clin211/gin-enterprise-template", "to": "{{ moduleName }}" },
        { "from": "gin-enterprise-template-apiserver", "to": "{{ SERVICE_NAME }}" }
      ]
    },
    {
      "pattern": "go.mod",
      "rules": [
        { "from": "/^module .*$/m", "to": "module {{ moduleName }}", "useRegex": true }
      ]
    },
    {
      "pattern": "Makefile",
      "rules": [
        { "from": "github.com/clin211/gin-enterprise-template", "to": "{{ moduleName }}" },
        { "from": "ROOT_PACKAGE=.*", "to": "ROOT_PACKAGE={{ moduleName }}", "useRegex": true }
      ]
    },
    {
      "pattern": "docker-compose.env.yml",
      "rules": [
        { "from": "cs-pedia", "to": "{{ DB_NAME }}" },
        { "from": "gin-enterprise-template_net", "to": "{{ projectName }}_net" }
      ]
    },
    {
      "pattern": "configs/configs.yaml",
      "rules": [
        { "from": "cs-pedia", "to": "{{ DB_NAME }}" }
      ]
    }
  ],

  // 文件/目录重命名
  "renames": [
    {
      "from": "cmd/gin-enterprise-template-apiserver",
      "to": "cmd/{{ SERVICE_NAME }}"
    }
  ],

  // 生成后操作
  "postCreate": {
    "commands": [
      "go mod tidy"
    ],
    "messages": [
      "项目已创建完成！",
      "进入项目目录: cd {{ projectName }}",
      "运行开发服务器: make run"
    ]
  }
}
```

### 3.3 交互参数类型

| 类型 | 说明 | 示例 |
|------|------|------|
| `input` | 文本输入 | 项目名称、模块路径 |
| `confirm` | 确认选择 | 是否启用某个功能 |
| `checkbox` | 多选框 | 选择功能模块 |
| `list` | 单选列表 | 选择框架版本 |
| `password` | 密码输入 | 敏感信息 |

### 3.4 内置辅助函数

```javascript
// 字符串转换
{{ projectName | kebabcase }}   // my-project
{{ projectName | snakecase }}    // my_project
{{ projectName | pascalcase }}   // MyProject
{{ projectName | camelcase }}    // myProject

// 路径解析
{{ moduleName | orgpart }}       // github.com/org/repo -> org
{{ moduleName | namepart }}      // github.com/org/repo -> repo

// 系统信息
{{ gitUser }}                    // git config user.name
{{ gitEmail }}                   // git config user.email
{{ OS }}                         // 操作系统类型
{{ arch }}                       // 系统架构
```

---

## 四、项目结构

```tree
forge/
├── package.json
├── tsconfig.json
├── README.md
├── bin/
│   └── forge.js                  # CLI 入口
├── src/
│   ├── index.ts                  # 主入口
│   ├── cli/
│   │   ├── index.ts              # CLI 命令定义
│   │   ├── create.ts             # create 命令
│   │   └── template.ts           # template 管理命令
│   ├── core/
│   │   ├── template/             # 模板系统核心
│   │   │   ├── loader.ts         # 模板加载器
│   │   │   ├── registry.ts       # 模板注册表
│   │   │   ├── resolver.ts       # 参数解析器
│   │   │   └── validator.ts      # 元数据校验器
│   │   ├── generator/
│   │   │   ├── engine.ts         # 生成引擎
│   │   │   ├── replacer.ts       # 内容替换
│   │   │   ├── renamer.ts        # 文件重命名
│   │   │   └── filter.ts         # 条件文件过滤
│   │   └── hooks.ts              # 钩子系统
│   ├── prompts/
│   │   ├── builder.ts            # 交互表单构建器
│   │   ├── validators.ts         # 内置校验器
│   │   └── filters.ts            # 内置过滤器
│   ├── utils/
│   │   ├── logger.ts             # 日志工具
│   │   ├── git.ts                # Git 操作
│   │   ├── strings.ts            # 字符串工具
│   │   └── template.ts           # 模板渲染
│   └── schemas/
│       ├── template-meta.json    # 模板元数据 JSON Schema
│       └── template-registry.ts  # TypeScript 类型定义
└── templates/                    # 内置模板目录
    ├── web-gin-proto/            # Gin 模板
    │   ├── meta.json
    │   ├── template/
    │   └── hooks/
    └── [其他模板]/
```

---

## 五、核心流程设计

### 5.1 创建项目流程

```typescript
// 核心流程
async function createProject(source: string, options: CreateOptions): Promise<void> {
  // 1. 加载并注册模板
  const templates = await loadTemplates()

  // 2. 选择模板
  const selectedTemplate = await selectTemplate(templates, options)

  // 3. 加载模板元数据
  const meta = await loadTemplateMeta(selectedTemplate)

  // 4. 交互式收集参数
  const answers = await collectPrompts(meta, options)

  // 5. 解析所有变量
  const variables = await resolveVariables(meta, answers)

  // 6. 执行 pre-create 钩子
  await executeHooks(meta.hooks?.preCreate, { variables, answers })

  // 7. 复制并过滤模板文件
  await copyTemplateFiles(selectedTemplate, meta, variables)

  // 8. 执行内容替换
  await performReplacements(selectedTemplate, meta, variables)

  // 9. 执行文件重命名
  await renameFiles(meta, variables)

  // 10. 执行 post-create 钩子
  await executeHooks(meta.hooks?.postCreate, { variables, answers })

  // 11. 运行后置命令
  await runPostCreateCommands(meta, variables)

  // 12. 显示成功信息
  printSuccessInfo(meta, variables)
}
```

### 5.2 模板加载器

```typescript
// core/template/loader.ts
interface Template {
  id: string
  name: string
  displayName: string
  description: string
  version: string
  tags: string[]
  category: string
  priority: number
  path: string
  meta: TemplateMeta
}

class TemplateLoader {
  private builtinDir: string
  private userDir: string

  async loadAll(): Promise<Template[]> {
    const templates: Template[] = []

    // 加载内置模板
    templates.push(...await this.loadBuiltinTemplates())

    // 加载用户自定义模板
    templates.push(...await this.loadUserTemplates())

    // 按优先级排序
    return templates.sort((a, b) => b.priority - a.priority)
  }

  private async loadBuiltinTemplates(): Promise<Template[]> {
    const dirs = await fs.readdir(this.builtinDir)
    const templates: Template[] = []

    for (const dir of dirs) {
      const metaPath = path.join(this.builtinDir, dir, 'meta.json')
      if (await fs.pathExists(metaPath)) {
        const meta = await this.loadMeta(metaPath)
        templates.push({
          id: meta.name,
          name: meta.name,
          displayName: meta.displayName,
          description: meta.description,
          version: meta.version,
          tags: meta.tags,
          category: meta.category,
          priority: meta.priority,
          path: path.join(this.builtinDir, dir),
          meta,
        })
      }
    }

    return templates
  }

  private async loadMeta(metaPath: string): Promise<TemplateMeta> {
    const content = await fs.readFile(metaPath, 'utf-8')
    const meta = JSON.parse(content)

    // 使用 JSON Schema 校验
    await this.validateMeta(meta)

    return meta
  }

  private async validateMeta(meta: any): Promise<void> {
    const schema = await this.loadSchema()
    const validator = new Ajv()
    const validate = validator.compile(schema)

    if (!validate(meta)) {
      throw new Error(`Invalid template meta: ${JSON.stringify(validate.errors)}`)
    }
  }
}
```

### 5.3 交互式参数收集

```typescript
// prompts/builder.ts
import inquirer from 'inquirer'

interface PromptContext {
  projectName?: string
  gitUser?: string
  gitEmail?: string
  OS?: string
  arch?: string
}

class PromptBuilder {
  async collect(
    meta: TemplateMeta,
    options: CreateOptions,
    context: PromptContext
  ): Promise<Record<string, any>> {
    const answers: Record<string, any> = { ...options }

    // 预设上下文变量
    const ctx = {
      projectName: options.name,
      gitUser: await getGitUser(),
      gitEmail: await getGitEmail(),
      OS: process.platform,
      arch: process.arch,
    }

    // 构建问题列表
    const questions = meta.prompts
      .filter(p => !answers[p.name])  // 跳过已提供的参数
      .map(p => this.buildQuestion(p, ctx, answers))

    // 交互式收集
    const responses = await inquirer.prompt(questions)

    return { ...answers, ...responses }
  }

  private buildQuestion(
    prompt: PromptConfig,
    context: PromptContext,
    answers: Record<string, any>
  ): inquirer.Question {
    // 渲染默认值（支持模板语法）
    const defaultVal = this.renderTemplate(prompt.default || '', { ...context, ...answers })

    const question: inquirer.Question = {
      name: prompt.name,
      type: prompt.type,
      message: prompt.message,
      default: defaultVal,
    }

    // 添加校验器
    if (prompt.validate) {
      question.validate = this.getValidator(prompt.validate)
    }

    // 添加过滤器
    if (prompt.transform) {
      question.filter = this.getFilter(prompt.transform)
    }

    // 处理特殊类型
    if (prompt.type === 'checkbox' || prompt.type === 'list') {
      question.choices = this.renderChoices(prompt.choices, context, answers)
    }

    // 条件显示
    if (prompt.when) {
      question.when = (answers) => this.evaluateCondition(prompt.when!, answers)
    }

    return question
  }

  private renderTemplate(template: string, context: Record<string, any>): string {
    return Handlebars.compile(template)(context)
  }
}
```

### 5.4 变量解析器

```typescript
// core/template/resolver.ts
interface VariableContext {
  answers: Record<string, any>      // 用户输入的答案
  projectName: string
  gitUser: string
  gitEmail: string
  OS: string
  arch: string
}

class VariableResolver {
  async resolve(
    meta: TemplateMeta,
    context: VariableContext
  ): Promise<Record<string, string>> {
    const variables: Record<string, string> = {
      projectName: context.projectName,
      gitUser: context.gitUser,
      gitEmail: context.gitEmail,
      OS: context.OS,
      arch: context.arch,
    }

    // 合并用户答案
    Object.assign(variables, context.answers)

    // 解析模板中定义的变量
    for (const [key, value] of Object.entries(meta.variables || {})) {
      variables[key] = await this.evaluateTemplate(value, variables)
    }

    return variables
  }

  private async evaluateTemplate(
    template: string,
    context: Record<string, any>
  ): Promise<string> {
    // 注册自定义过滤器
    Handlebars.registerHelper('kebabcase', (str: string) => toKebabCase(str))
    Handlebars.registerHelper('snakecase', (str: string) => toSnakeCase(str))
    Handlebars.registerHelper('pascalcase', (str: string) => toPascalCase(str))
    Handlebars.registerHelper('camelcase', (str: string) => toCamelCase(str))
    Handlebars.registerHelper('orgpart', (str: string) => extractOrgPart(str))
    Handlebars.registerHelper('namepart', (str: string) => extractNamePart(str))

    const compiled = Handlebars.compile(template)
    return compiled(context)
  }
}
```

### 5.5 条件文件过滤

```typescript
// core/generator/filter.ts
class FileFilter {
  async filterFiles(
    templateDir: string,
    meta: TemplateMeta,
    variables: Record<string, string>
  ): Promise<string[]> {
    const files = await glob('**/*', {
      cwd: path.join(templateDir, 'template'),
      dot: true,
      nodir: true,
    })

    // 应用条件文件规则
    const includedFiles = new Set<string>()

    for (const rule of meta.conditionalFiles || []) {
      const shouldInclude = await this.evaluateCondition(rule.condition, variables)
      if (shouldInclude) {
        for (const pattern of rule.files) {
          const matched = await glob(pattern, { cwd: templateDir, nodir: true })
          matched.forEach(f => includedFiles.add(f))
        }
      }
    }

    // 如果没有条件规则，包含所有文件
    if (!meta.conditionalFiles || meta.conditionalFiles.length === 0) {
      return files
    }

    // 返回包含的文件
    return files.filter(f => this.isIncluded(f, includedFiles, meta))
  }

  private isIncluded(
    file: string,
    includedFiles: Set<string>,
    meta: TemplateMeta
  ): boolean {
    // 检查是否在包含列表中
    if (includedFiles.has(file)) {
      return true
    }

    // 检查是否有条件规则匹配
    for (const rule of meta.conditionalFiles || []) {
      for (const pattern of rule.files) {
        if (minimatch(file, pattern)) {
          return includedFiles.has(file)
        }
      }
    }

    // 默认包含（如果没有规则匹配）
    return true
  }
}
```

---

## 六、命令接口设计

### 6.1 基本用法

```bash
# 交互式创建（会先选择模板）
forge create

# 指定项目名创建
forge create my-api

# 指定模板创建
forge create my-api --template web-gin-proto

# 提供部分参数（跳过交互）
forge create my-api \
  --template web-gin-proto \
  --module github.com/myorg/my-api \
  --author "My Name" \
  --enable-redis

# 查看可用模板
forge template list

# 查看模板详情
forge template info web-gin-proto
```

### 6.2 模板选择界面

```bash
$ forge create my-api

? 选择项目模板:
  Gin 企业级项目模板
    基于 Gin 框架的 Go 企业级项目，包含完整的分层架构...

  Next.js 全栈模板
    React + Next.js + tRPC 全栈项目模板...

? Go Module 路径: (github.com/your-org/my-api)
? 作者名称: (Your Name)
```

---

## 七、部署与发布

### 7.1 本地开发

```bash
cd forge
pnpm install

# 同步内置模板
pnpm run sync:template

# 开发模式
pnpm run dev

# 本地链接
pnpm link
```

### 7.2 package.json

```json
{
  "name": "@your-org/forge",
  "version": "1.0.0",
  "bin": {
    "forge": "./bin/forge.js"
  },
  "scripts": {
    "dev": "ts-node src/index.ts",
    "build": "tsc",
    "sync:template": "rsync -av --delete --exclude='go.sum' --exclude='_output' ../gin-enterprise-template/ src/templates/web-gin-proto/template/"
  },
  "files": [
    "bin",
    "dist",
    "src/templates"
  ]
}
```

---

## 八、后续扩展

### 8.1 远程模板支持

```bash
# 从 Git 仓库拉取模板
forge create my-api --template https://github.com/org/template.git

# 拉取并缓存
forge template pull https://github.com/org/template.git

# 更新已缓存的模板
forge template update web-gin-proto
```

### 8.2 模板市场

- 发布模板到 npm registry
- `forge template search` 搜索可用模板
- `forge template install` 安装第三方模板

### 8.3 配置预设

```bash
# 保存当前配置为预设
forge preset save my-config --template web-gin-proto

# 使用预设创建
forge create my-api --preset my-config
```

---

## 九、技术方案总结

| 维度 | 方案 | 理由 |
|------|------|------|
| **架构** | 插件化模板系统 | 易扩展、低耦合 |
| **元数据** | JSON Schema | 标准化、可校验 |
| **参数收集** | 动态表单生成 | 每个模板独立定义 |
| **变量解析** | Handlebars + 自定义过滤器 | 灵活可扩展 |
| **条件文件** | 声明式规则 | 按需包含功能模块 |

### 核心优势

1. **真正的多模板支持**：每个模板完全独立，可由第三方维护
2. **动态交互**：根据模板元数据自动生成配置表单
3. **类型安全**：JSON Schema 确保元数据正确性
4. **易于扩展**：新增模板无需修改核心代码
