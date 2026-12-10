# dsh-model-agents-md

English | [简体中文](README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/dsh-model-agents-md?label=npm&color=orange)](https://www.npmjs.com/package/dsh-model-agents-md) [![downloads total](https://img.shields.io/npm/dt/dsh-model-agents-md?label=downloads%20total&color=green)](https://www.npmjs.com/package/dsh-model-agents-md) [![release](https://img.shields.io/github/v/release/lanshan114514/dsh-model-agents-md?label=release&color=orange)](https://github.com/lanshan114514/dsh-model-agents-md/releases) [![stars](https://img.shields.io/github/stars/lanshan114514/dsh-model-agents-md?label=stars)](https://github.com/lanshan114514/dsh-model-agents-md/stargazers) [![license](https://img.shields.io/github/license/lanshan114514/dsh-model-agents-md?label=license&color=yellow)](https://github.com/lanshan114514/dsh-model-agents-md/blob/main/LICENSE) [![DSH plugin](https://img.shields.io/badge/DSH-plugin-blue)](https://github.com/deepseek-ai/deepseek-harness)

A Host-only [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin that dynamically injects model-specific `AGENTS.md` instruction files into the system prompt based on the active `provider` and `model`.

## Why

DeepSeek Harness loads global `~/.dsh/AGENTS.md` and workspace `AGENTS.md` files uniformly for every model through its built-in `@deepseek-ai/dsh-agent-instructions` plugin.

When working across multiple models (such as DeepSeek, Claude, Gemini, and GPT), you may want to keep shared workspace and safety rules in `~/.dsh/AGENTS.md` while applying model-specific tone, persona, or behavioral instructions only to the target model—without affecting other models or spending extra system-prompt tokens on them.

`dsh-model-agents-md` solves this by evaluating your rules on every prompt assembly step:

- Matching models receive their configured instruction file(s) automatically.
- Non-matching models receive an empty string (zero injection, zero token overhead).
- Switching models mid-session takes effect on the very next turn.

## Features

- **Per-step dynamic routing**: Reads `context.modelSelection` (`provider` and `model`) on every prompt assembly step; switching models mid-conversation works immediately.
- **Official and third-party provider coverage**: Rules match if either `provider` or `model` contains a configured substring (case-insensitive). The default rule lists `deepseek` for both fields, covering both official DeepSeek providers and third-party aggregators whose model IDs contain `deepseek`.
- **Model exclusion**: `excludeModel` takes precedence over `matchProvider` and `matchModel`, letting you opt out specific variants.
- **Multi-rule composition with deduplication**: Multiple matching rules are joined in rule order separated by blank lines (`\n\n`). Duplicate resolved file paths are injected only once.
- **Automatic hot reload**: Files are cached by `mtimeMs` and byte `size`. Editing an instruction file takes effect on the next turn without restarting DSH.
- **Literal injection**: Registered with `interpolate: false`, so `{{...}}` placeholders or template syntax inside your instruction files are preserved verbatim and never cause prompt variable errors.
- **Zero runtime dependencies**: Pure Node.js ESM (`node:fs`, `node:os`, `node:path`) with no build step and no frontend bundle.

## Requirements

- DeepSeek Harness `>=0.2.2-rc.5 <0.3.0`
- Node.js `>=22`

## Installation

### Option 1: DSH Web / Desktop UI (Recommended)

Open **Plugins** in the left sidebar, click **Add plugin**, and paste one of the following specs:

- **Latest release tarball** (recommended for stable installs):

```text
https://github.com/lanshan114514/dsh-model-agents-md/releases/latest/download/dsh-model-agents-md.tgz
```

- **GitHub repository**:

```text
github:lanshan114514/dsh-model-agents-md
```

> Tip: If you want DSH Plugin Manager to support in-app Git updates later, pin a full 40-character commit SHA (`github:lanshan114514/dsh-model-agents-md#<40-char-sha>`).

### Option 2: Local Directory (Development)

Clone this repository and enter its absolute local path in **Plugins** -> **Add plugin**:

```bash
git clone https://github.com/lanshan114514/dsh-model-agents-md.git
```

### Option 3: DSH CLI

Install into a specific profile with `dsh plugin`:

```bash
dsh plugin --profile web add https://github.com/lanshan114514/dsh-model-agents-md/releases/latest/download/dsh-model-agents-md.tgz
```

For the `desktop` profile, fully quit DeepSeek Harness Desktop before running `dsh plugin --profile desktop add ...`.

## Quick Start

With the default configuration, no YAML edits are required:

1. Install and enable `dsh-model-agents-md`.
2. Create `~/.dsh/AGENTS.deepseek.md` (or `$DSH_HOME/AGENTS.deepseek.md` if `DSH_HOME` is set) and put your DeepSeek-only instructions inside:

```markdown
# DeepSeek-Specific Instructions

- Keep explanations concise and direct.
- Put conclusions before supporting details.
```

3. Start or continue a conversation:
   - Using any model whose `provider` or `model` contains `deepseek` (case-insensitive) injects `AGENTS.deepseek.md`.
   - Switching to a non-DeepSeek model (such as Claude, Gemini, or GPT) injects nothing.
   - Saving edits to `AGENTS.deepseek.md` takes effect automatically on the next turn.

If the target file does not exist or is empty, the plugin silently injects nothing and does not interrupt the session.

## Configuration

The bundle ships with the following default entry in `cordis.patch.yml`:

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

To customize rules or section order, add an override entry targeting `id: model-agents-md` in your profile's `cordis.patch.yml` (typically `~/.dsh/profiles/desktop/cordis.patch.yml` or `~/.dsh/profiles/web/cordis.patch.yml`).

> Note: In DeepSeek Harness, a patch override replaces the entire `config` object of that row. If you still want the default DeepSeek rule alongside your custom rules, include it in your `rules` array.

### Configuration Example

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

### Options Reference

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `rules` | `Rule[]` | Default DeepSeek rule | Ordered list of matching rules. If omitted or empty, falls back to the built-in DeepSeek rule. Rules without a non-empty `file` string are ignored. |
| `order` | `number` | `10150` | System prompt section order passed to `ctx.systemPrompt.section()`. Must be a finite number; otherwise falls back to `10150`. |

Each item in `rules` accepts:

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `matchProvider` | `string[]` | `[]` | Case-insensitive substrings matched against `context.modelSelection.provider`. |
| `matchModel` | `string[]` | `[]` | Case-insensitive substrings matched against `context.modelSelection.model`. |
| `excludeModel` | `string[]` | `[]` | Case-insensitive substrings matched against `context.modelSelection.model`. Any hit vetoes the rule even if `matchProvider` or `matchModel` matched. |
| `file` | `string` | (required) | Path to the Markdown/text instruction file to inject. |

## How It Works

### 1. Rule Matching

For each prompt assembly step, `dsh-model-agents-md` inspects `context.modelSelection`:

1. If `selection` is missing or both `provider` and `model` are empty, nothing is injected.
2. Both `provider` and `model` are lowercased.
3. For each rule:
   - If any token in `excludeModel` is a substring of `model`, the rule is skipped.
   - Otherwise, the rule matches if any token in `matchProvider` is a substring of `provider`, **or** any token in `matchModel` is a substring of `model`.
   - If both `matchProvider` and `matchModel` are empty, the rule never matches.

### 2. File Path Resolution

Each matched rule's `file` is resolved in this order:

| Pattern | Resolved To |
| --- | --- |
| Starts with `~/` or `~\` | Relative to the OS home directory (`os.homedir()`) |
| Absolute path (e.g. `/etc/...` or `C:\...`) | Used as-is |
| Relative path (e.g. `AGENTS.deepseek.md`) | Relative to `$DSH_HOME` if set and non-empty, otherwise `~/.dsh` |

### 3. Caching, Deduplication, and Concatenation

- **Deduplication**: Matched rules are iterated in order and deduplicated by resolved absolute path, so the same file is never injected twice in one step.
- **Hot-reload cache**: Before reading, the plugin checks `statSync(filePath)`. Only regular files are read; directories or missing files clear their cache entry and return empty text. When both `mtimeMs` and `size` match the cached entry, the cached trimmed text is reused.
- **Joining**: Non-empty file contents are trimmed and joined with `\n\n`.

### 4. System Prompt Placement and Relationship with Built-in `AGENTS.md`

- The plugin declares a dependency on the `systemPrompt` service (`export const inject = ['systemPrompt']`) and registers a section named `local:model-agents-md` with `interpolate: false` and default `order: 10150`.
- In DSH's first-party system prompt order, `10150` sits after the Web surface section (`10100`) and before the deployment `personaSuffix` (`10200`).
- This plugin complements—rather than replaces—DSH's built-in `@deepseek-ai/dsh-agent-instructions` (which loads `~/.dsh/AGENTS.md` and workspace `AGENTS.md` as user-role `<system-reminder>` context). Keep model-agnostic instructions in `AGENTS.md` and move model-specific instructions into files managed by `dsh-model-agents-md`.

## Troubleshooting and Limitations

- **File is not being injected**:
  - Verify the plugin is enabled in **Plugins**.
  - Check that your instruction file exists at the resolved path (for relative paths, `$DSH_HOME/<file>` or `~/.dsh/<file>`) and is non-empty.
  - Check whether your active `provider` or `model` ID actually contains one of the configured substrings, and is not matched by `excludeModel`.
- **Default DeepSeek rule stopped working after editing `cordis.patch.yml`**:
  - A profile patch replaces the entire `config` of `model-agents-md`. Make sure the DeepSeek rule is still listed in your `rules` array.
- **Disabling or removing the plugin**:
  - Disabling or uninstalling `dsh-model-agents-md` stops injecting model-specific files on subsequent turns. It never modifies or deletes your `AGENTS.*.md` files on disk.
- **Known limitations**:
  - Matching uses case-insensitive substring checks only (no glob or regular-expression patterns).
  - There is no Web settings UI; custom rules are configured in `cordis.patch.yml`.

## Development

### Project Layout

```text
.
├── .github/workflows/
│   ├── ci.yml          # Runs unit tests on Node.js 22 and 24
│   └── release.yml     # Runs tests, packs tarball, and publishes GitHub Release on v* tags
├── locale/
│   ├── en.json         # English display metadata for DSH Plugin Manager
│   └── zh.json         # Chinese display metadata for DSH Plugin Manager
├── test/
│   └── plugin.test.js  # Unit tests using node:test
├── CHANGELOG.md
├── cordis.patch.yml    # DSH bundle patch inserting model-agents-md
├── icon.svg            # Plugin icon for DSH Plugin Manager
├── index.js            # Host plugin implementation
├── LICENSE
├── package.json
├── README.md
└── README.zh-CN.md
```

### Testing and Packaging Checks

```bash
# Run unit tests (Node.js built-in test runner)
npm test

# Inspect the file list included in the packed tarball
npm run pack:check
```

## License

[MIT](LICENSE)
