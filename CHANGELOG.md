# Changelog

All notable changes to this project are documented in this file.

## 1.0.2 - 2026-12-25

- Support DeepSeek Harness 0.4.x by widening the `engines.dsh` range to `>=0.2.2-rc.5 <0.5.0`.
- Verified against the DSH 0.4.0-alpha.1 source: `ctx.systemPrompt.section()`, `PromptSection.interpolate`, and `AssembleContext.modelSelection` remain available, and plugin compatibility still evaluates `engines.dsh` with prereleases included.

## 1.0.1 - 2026-12-12

- Support DeepSeek Harness 0.3.x by widening the `engines.dsh` range to `>=0.2.2-rc.5 <0.4.0`.
- Verified against the DSH 0.3.0-alpha.1 source: `ctx.systemPrompt.section()` and `AssembleContext.modelSelection` remain available, and `ModelSelection` keeps its `provider`/`model` fields.

## 1.0.0 - 2026-12-09

- Initial public release.
- Injects model-specific `AGENTS.md` instruction files into the system prompt based on the active provider and model.
- Defaults to loading `$DSH_HOME/AGENTS.deepseek.md` for DeepSeek models only; other models receive no injected text.
- Supports multiple rules with provider/model substring matching and `excludeModel` opt-out.
- Re-reads the target file when its modification time or size changes, without restarting the client.
- Renamed from the local development package `@local/dsh-model-agents-md` to `dsh-model-agents-md`.
