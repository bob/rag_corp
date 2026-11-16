# React implementation log — 2026-11-16

- Read `ub-mode`, the RAG implementation plan, local workflow contracts and repository instructions before choosing the UI scope.
- Pulled `bob/upwork` with `--ff-only`; preserved the existing local commit and unrelated working changes.
- Located the requested application directory at `~/Projects/rag_corp`. It initially contained only an ignored webhook secret and the user-installed skill.
- Checked the current React/Vite/chat package versions and the live n8n workflow inventory. Kept secrets out of browser configuration and source files.
- Chose React local state, a Vite development proxy and the existing n8n chat widget. No additional backend, state-management framework or custom chat protocol.
- Started with behavioral tests for API boundaries and user actions, then implemented the smallest corresponding UI.
