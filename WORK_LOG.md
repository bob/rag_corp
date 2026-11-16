# React implementation log — 2026-11-16

- Read `ub-mode`, the RAG implementation plan, local workflow contracts and repository instructions before choosing the UI scope.
- Pulled `bob/upwork` with `--ff-only`; preserved the existing local commit and unrelated working changes.
- Located the requested application directory at `~/Projects/rag_corp`. It initially contained only an ignored webhook secret and the user-installed skill.
- Checked the current React/Vite/chat package versions and the live n8n workflow inventory. Kept secrets out of browser configuration and source files.
- Chose React local state, a Vite development proxy and the existing n8n chat widget. No additional backend, state-management framework or custom chat protocol.
- Started with behavioral tests for API boundaries and user actions, then implemented the smallest corresponding UI.
- Installed the required Testing Library DOM peer dependency; confirmed that the initial tests failed because the application modules did not exist, then implemented them. The first ten behavioral tests and the TypeScript/production build passed.
- Created the private `bob/rag_corp` repository as requested and committed the first complete UI separately.
- Followed the user's clarification: no n8n workflow was created, changed, published or executed for this implementation. Only initial read-only discovery and GET contract checks used the existing n8n instance.
- Added tests for pagination, sorting parameters, duplicate uploads, retained forms after failed uploads, source escaping/404, polling completion, pending operations outside filters, cancellation and same-origin proxy protection. Tested the actual n8n widget with mocked HTTP responses.
- Used a temporary HTTP fixture server for Chrome QA. Verified desktop chat, an answer with clickable citations, the source page, the document table and a 390 px mobile viewport. Closed only the two task-created tabs and restored DevTools. Stopped both owned preview servers afterward.
- Separated source rendering and table rendering into small components; kept one API boundary and React local state. Pending-job tracking now works on a private set per request and publishes it only if the request was not cancelled.
- Kept the installed webhook secret unchanged; added the discovered Chat Trigger path to ignored `.env` so connection configuration is ready when the workflow is switched to embedded mode.
- Ran `npm audit fix` for compatible updates and pinned the resulting chat widget at 1.47.3. The upstream dependency audit still reports 15 findings (1 low, 3 moderate, 11 high); documented this and the widget's bundle size without forcing a downgrade or claiming a clean audit.
- Ran crapper with real Vitest LCOV coverage: all application/proxy functions below CRAP 10 (final maximum 9.0). Ran dryer at threshold 0.8: no duplicate candidates.
- Audited mutator's first result rather than trusting its apparent 100% score: its symlink overlay made Vitest fail to load `tests/setup.ts` before any tests ran. Discarded that result and reran with a temporary adapter that materializes only app/test/config symlinks inside the isolated workers. Confirmed the adapter runs real tests and distinguishes a harmless refresh-counter mutation from a broken refresh.
- Documented startup, API routes, server sorting parameters, embedded chat prerequisites, production routing and verification limits in README. No mock responses or preview backend are included in the shipped application.
- Inspected Git worktrees: only the active checkout exists; there are no abandoned worktrees to remove. Existing changes in `upwork` were preserved.
- Used mutation survivors to add behavioral checks for empty lists, exact pagination boundaries, returning to the previous page, restored actions after errors, stale responses, off-page jobs, upload-in-flight protection and size formatting. Removed redundant widget defaults and replaced numeric refresh counters with toggles.
- Final mutation analysis before formatting: 123 killed / 125 sites, no uncovered sites. The two survivors only change the initial values of the loading flag (immediately set by the mount effect) and the refresh toggle; their mounted behavior is equivalent. No artificial tests were added to assert these invisible implementation choices. The temporary worker adapter and analysis tools are outside the application.
- Formatted the new TypeScript/TSX/CSS files with Prettier without adding a runtime or development dependency, then reran tests, TypeScript/build, crapper and dryer. Verified that the webhook secret is absent from the compiled assets and ignored by Git.
- Final behavioral suite: 47 passing tests. Production build and Chrome desktop/mobile checks passed. No claim is made about live n8n operations or model quality.

## Source-link routing fix — 2026-11-16

- Inspected the current published Chat and Source workflows after the user reported a broken citation. Source was already active; its production URL contains the webhook UUID before `rag/sources/:chunkId`, while Chat's Final Answer still linked directly to the unprefixed API path.
- Confirmed with read-only GET requests that the old path returns a registration 404 and the actual production path returns the requested source with HTTP 200. No workflow was modified or published.
- Pulled `main` with `--ff-only` and confirmed a clean working tree. Added a regression test first; it failed because the source proxy ignored a configured production path.
- Added the single `N8N_SOURCE_PATH` override to the proxy and environment example. Configured the verified path in ignored local `.env` while preserving all other values. Documented copying Production URL and the one-line Final Answer change to `/sources/<chunkId>`.
- Verified the running Vite proxy returns HTTP 200 for the cited chunk and the actual application API client accepts the live JSON schema. The React source route also serves HTTP 200. The n8n citation change remains for the user to apply and publish; existing chat messages retain their original links.
- All 48 tests and the TypeScript/production build passed. Crapper reported maximum 7.2 for the changed proxy; dryer found no candidates at 0.8. Targeted mutation testing killed the new route-fallback mutation (1/1). `git diff --check` passed. Only the active Git worktree exists.
