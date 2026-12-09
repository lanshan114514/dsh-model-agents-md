# Changelog

All notable changes to this project are documented in this file.

## 1.0.0 - 2026-12-09

- Initial public release.
- Injects model-specific `AGENTS.md` instruction files into the system prompt based on the active provider and model.
- Defaults to loading `$DSH_HOME/AGENTS.deepseek.md` for DeepSeek models only; other models receive no injected text.
- Supports multiple rules with provider/model substring matching and `excludeModel` opt-out.
- Re-reads the target file when its modification time or size changes, without restarting the client.
- Renamed from the local development package `@local/dsh-model-agents-md` to `dsh-model-agents-md`.
