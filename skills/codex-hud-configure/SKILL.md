---
name: codex-hud-configure
description: Reconfigure codex-hud preset, layout, language, and native statusline options without reinstalling.
---

# codex-hud configure

```bash
node dist/src/index.js configure --preset essential|full|minimal
node dist/src/index.js configure --layout expanded|compact
node dist/src/index.js configure --language en|zh
node dist/src/index.js configure --native-statusline
```

Verify:

```bash
node dist/src/index.js once --cwd "$PWD" --no-color
```
