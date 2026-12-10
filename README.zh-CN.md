# dsh-model-agents-md

[English](README.md) | 简体中文

[![npm version](https://img.shields.io/npm/v/dsh-model-agents-md?label=npm&color=orange)](https://www.npmjs.com/package/dsh-model-agents-md) [![downloads total](https://img.shields.io/npm/dt/dsh-model-agents-md?label=downloads%20total&color=green)](https://www.npmjs.com/package/dsh-model-agents-md) [![release](https://img.shields.io/github/v/release/lanshan114514/dsh-model-agents-md?label=release&color=orange)](https://github.com/lanshan114514/dsh-model-agents-md/releases) [![stars](https://img.shields.io/github/stars/lanshan114514/dsh-model-agents-md?label=stars)](https://github.com/lanshan114514/dsh-model-agents-md/stargazers) [![license](https://img.shields.io/github/license/lanshan114514/dsh-model-agents-md?label=license&color=yellow)](https://github.com/lanshan114514/dsh-model-agents-md/blob/main/LICENSE) [![DSH plugin](https://img.shields.io/badge/DSH-plugin-blue)](https://github.com/deepseek-ai/deepseek-harness)

一个纯 Host 侧的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）插件，按当前会话的 `provider` 与 `model` 动态向系统提示词注入专属指令文件。

## 背景与动机

DeepSeek Harness 内置的 `@deepseek-ai/dsh-agent-instructions` 会将全局 `~/.dsh/AGENTS.md` 与工作区内的 `AGENTS.md` 无差别加载给所有模型。

在多模型混用场景下（例如同时使用 DeepSeek、Claude、Gemini、GPT），通常会希望把通用的工作流与安全规范保留在 `~/.dsh/AGENTS.md`，而把只针对特定模型的语言风格、人设或行为约束单独抽离出来，避免影响到其他模型，也避免给无关模型平白增加上下文 token 开销。

`dsh-model-agents-md` 会在每一步组装系统提示词时实时求值规则：

- 命中规则的模型自动注入对应的专属指令文件。
- 未命中的模型返回空字符串，零注入、零 token 占用。
- 同一会话中途切换模型，下一轮立即生效。

## 核心特性

- **按步骤动态匹配**：通过 `ctx.systemPrompt.section()` 在每次组装系统提示词时读取 `context.modelSelection`，会话中途切换模型无需重启或重开会话。
- **同时覆盖官方通道与聚合商**：`matchProvider` 与 `matchModel` 为“或”关系，均为不区分大小写的子串匹配。默认规则在 `matchProvider` 与 `matchModel` 中都配置了 `deepseek`，因此官方渠道（如 `deepseek-account`、`deepseek-official`）以及第三方聚合商（如 ModelGo 等模型名含 `deepseek` 的渠道）都能生效。
- **支持模型排除**：`excludeModel` 优先级高于正向匹配，可用于排除某系列下的特定型号。
- **多规则叠加与去重**：同时命中多条规则时，按规则顺序以空行（`\n\n`）拼接注入；解析到同一绝对路径的文件会自动去重，只注入一次。
- **按时间戳热重读**：按文件的 `mtimeMs` 与 `size` 缓存内容，修改指令文件后下一轮自动重新读取，无需重启客户端。
- **字面量安全注入**：注册 section 时固定 `interpolate: false`，指令文件中的 `{{...}}` 占位符或模板语法会原样保留，不会被 DSH 变量插值引擎误解析报错。
- **零运行时依赖**：仅使用 Node.js 内置模块（`node:fs`、`node:os`、`node:path`），无构建步骤、无前端代码。

## 环境要求

- DeepSeek Harness `>=0.2.2-rc.5 <0.3.0`
- Node.js `>=22`

## 安装方式

### 方式一：通过 DSH Web / Desktop 界面安装（推荐）

打开左侧边栏 **Plugins**，点击 **Add plugin**，填入以下任一地址：

- **最新 Release 安装包（推荐，稳定）**：

```text
https://github.com/lanshan114514/dsh-model-agents-md/releases/latest/download/dsh-model-agents-md.tgz
```

- **GitHub 仓库地址**：

```text
github:lanshan114514/dsh-model-agents-md
```

> 提示：如果希望后续支持在 DSH 插件管理器中按 Git 方式直接检查和执行更新，可使用锁定完整 40 位 commit hash 的写法：`github:lanshan114514/dsh-model-agents-md#<40位commit>`。

### 方式二：从本地目录安装（开发调试）

将仓库克隆到本地后，在 **Plugins** -> **Add plugin** 中直接填入仓库的本地绝对路径：

```bash
git clone https://github.com/lanshan114514/dsh-model-agents-md.git
```

### 方式三：通过 DSH CLI 安装

使用 `dsh plugin` 命令安装到指定 profile：

```bash
dsh plugin --profile web add https://github.com/lanshan114514/dsh-model-agents-md/releases/latest/download/dsh-model-agents-md.tgz
```

如果要安装到 `desktop` profile，请先完全退出 DeepSeek Harness Desktop，再执行 `dsh plugin --profile desktop add ...`。

## 快速上手

使用默认配置时，无需修改任何 YAML 文件：

1. 安装并启用 `dsh-model-agents-md`。
2. 创建 `~/.dsh/AGENTS.deepseek.md`（若设置了 `DSH_HOME` 环境变量，则放在 `$DSH_HOME/AGENTS.deepseek.md`），写入只给 DeepSeek 使用的指令，例如：

```markdown
# DeepSeek 专属指令

- 结论先行，直接给出结果与下一步动作。
- 避免客套垫话和模板化总结。
```

3. 开始或继续对话：
   - 当当前请求的 `provider` 或 `model` 包含 `deepseek`（不区分大小写）时，插件会自动注入 `AGENTS.deepseek.md`。
   - 切换到 Claude、Gemini、GPT 等非 DeepSeek 模型时，插件不注入任何内容。
   - 随时编辑并保存 `AGENTS.deepseek.md`，下一轮请求会自动热重读最新内容。

如果目标文件不存在或内容为空，插件会静默跳过，不会报错或中断对话。

## 自定义配置

插件在 `cordis.patch.yml` 中自带的默认配置如下：

```yaml
- insert:
    - id: model-agents-md
      name: 'dsh-model-agents-md'
      config:
        rules:
          - matchProvider:
              - deepseek
            matchModel:
              - deepseek
            excludeModel: []
            file: AGENTS.deepseek.md
```

如需增加、修改规则或调整注入顺序，可在当前 profile 的 `cordis.patch.yml` 中添加针对 `id: model-agents-md` 的覆写条目（通常位于 `~/.dsh/profiles/desktop/cordis.patch.yml` 或 `~/.dsh/profiles/web/cordis.patch.yml`）。

> 注意：在 DeepSeek Harness 中，patch 覆写会**整体替换**该行的 `config`。如果在添加新规则的同时仍需保留默认的 DeepSeek 规则，请将其一并写在 `rules` 列表中。

### 配置示例

```yaml
- id: model-agents-md
  name: dsh-model-agents-md
  config:
    order: 10150
    rules:
      - matchProvider: [deepseek]
        matchModel: [deepseek]
        excludeModel: [v4-pro]
        file: AGENTS.deepseek.md
      - matchProvider: []
        matchModel: [claude]
        excludeModel: []
        file: AGENTS.claude.md
      - matchProvider: []
        matchModel: [gemini]
        excludeModel: []
        file: ~/prompts/AGENTS.gemini.md
```

### 配置项说明

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `rules` | `Rule[]` | 默认 DeepSeek 规则 | 按顺序求值的规则列表。省略或为空数组时回退到内置 DeepSeek 规则。未提供非空 `file` 字符串的规则会被忽略。 |
| `order` | `number` | `10150` | 传给 `ctx.systemPrompt.section()` 的排序权重。须为有限数值，否则回退到 `10150`。 |

`rules` 中单条规则的字段：

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `matchProvider` | `string[]` | `[]` | 对 `context.modelSelection.provider` 进行不区分大小写的子串匹配。 |
| `matchModel` | `string[]` | `[]` | 对 `context.modelSelection.model` 进行不区分大小写的子串匹配。 |
| `excludeModel` | `string[]` | `[]` | 对 `context.modelSelection.model` 进行不区分大小写的子串匹配；任一命中即排除该规则，优先级高于正向匹配。 |
| `file` | `string` | （必填） | 命中后要注入的 Markdown/文本指令文件路径。 |

## 工作原理

### 1. 规则匹配流程

每次组装系统提示词时，插件读取 `context.modelSelection`：

1. 若 `selection` 缺失，或 `provider` 与 `model` 均为空，则直接返回空字符串。
2. 将 `provider` 和 `model` 统一转为小写。
3. 依次遍历每条规则：
   - 若 `excludeModel` 中任一词项是 `model` 的子串，直接跳过该规则。
   - 若 `matchProvider` 中任一词项是 `provider` 的子串，**或** `matchModel` 中任一词项是 `model` 的子串，则判定命中。
   - 若 `matchProvider` 与 `matchModel` 均为空，则该规则永不命中。

### 2. 文件路径解析规则

命中规则后，`file` 字段按以下规则解析：

| 路径形式 | 解析结果 |
| --- | --- |
| 以 `~/` 或 `~\` 开头 | 相对于当前操作系统用户主目录（`os.homedir()`） |
| 绝对路径（如 `/etc/...` 或 `C:\...`） | 原样使用 |
| 相对路径（如 `AGENTS.deepseek.md`） | 相对于环境变量 `DSH_HOME`；未设置或为空时相对于 `~/.dsh` |

### 3. 缓存、去重与拼接

- **路径去重**：按规则顺序遍历，通过解析后的绝对路径去重，同一文件在单步内最多注入一次。
- **热重读缓存**：读取前调用 `statSync(filePath)` 检查文件状态。仅读取普通文件；若路径不存在或不是普通文件，则清除该路径缓存并返回空。当 `mtimeMs` 与 `size` 均未变化时直接复用缓存。
- **内容拼接**：对非空文件内容做首尾 `trim()` 后，以 `\n\n` 连接输出。

### 4. 注入位置与内置 `AGENTS.md` 的分工

- 插件通过 `export const inject = ['systemPrompt']` 依赖系统提示词服务，并注册名为 `local:model-agents-md` 的 section，默认 `order: 10150`、`interpolate: false`。
- 在 DSH 一方系统提示词排序中，`10150` 位于 Web surface 提示（`10100`）之后、部署 `personaSuffix`（`10200`）之前。
- 本插件与内置的 `@deepseek-ai/dsh-agent-instructions`（将 `~/.dsh/AGENTS.md` 和项目内 `AGENTS.md` 作为 `<system-reminder>` 上下文注入）是互补关系，互不替代：通用规范放在 `AGENTS.md`，模型专属规范交给 `dsh-model-agents-md`。

## 排查与限制

- **指令文件没有生效**：
  - 确认插件在 **Plugins** 中处于已启用状态。
  - 确认目标文件位于实际解析路径（相对路径默认在 `$DSH_HOME/<file>` 或 `~/.dsh/<file>`）且内容非空。
  - 确认当前会话的 `provider` 或 `model` 名称确实包含规则中的子串，且未被 `excludeModel` 排除。
- **修改 `cordis.patch.yml` 后默认 DeepSeek 规则不再生效**：
  - Profile patch 会整体替换该行的 `config`。请确认自定义的 `rules` 数组中仍然保留了 DeepSeek 规则。
- **停用或卸载插件的影响**：
  - 停用或卸载后，后续请求将立即停止注入专属文件；插件不会修改或删除磁盘上的任何 `AGENTS.*.md` 文件。
- **当前限制**：
  - 规则仅支持不区分大小写的子串匹配，暂不支持通配符或正则表达式。
  - 当前未提供 Web 设置界面，自定义规则需通过 `cordis.patch.yml` 配置。

## 开发与测试

### 目录结构

```text
.
├── .github/workflows/
│   ├── ci.yml          # 在 Node.js 22 / 24 上运行单元测试
│   └── release.yml     # 推送 v* 标签时执行测试、打包并发布 GitHub Release
├── locale/
│   ├── en.json         # DSH 插件管理器英文显示元数据
│   └── zh.json         # DSH 插件管理器中文显示元数据
├── test/
│   └── plugin.test.js  # 基于 node:test 的单元测试
├── CHANGELOG.md
├── cordis.patch.yml    # 向 Loader 插入 model-agents-md 的 bundle patch
├── icon.svg            # DSH 插件管理器图标
├── index.js            # Host 插件主逻辑
├── LICENSE
├── package.json
├── README.md
└── README.zh-CN.md
```

### 运行测试与打包检查

```bash
# 运行单元测试（使用 Node.js 内置测试运行器）
npm test

# 预览 npm pack 将打入安装包的文件清单
npm run pack:check
```

## 许可证

[MIT](LICENSE)
