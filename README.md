# PostgreSQL Studio

[![CI](https://github.com/a1nbuselvan/postgresql-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/a1nbuselvan/postgresql-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-white.svg)](./LICENSE)

A calm, modern PostgreSQL desktop client built for developers running PostgreSQL inside Docker containers.

## Architecture

```text
src/
├── shared/                   # Shared types, IPC contract, EXPLAIN parser, DDL builder
│   ├── types.ts
│   ├── ipc.ts
│   ├── explainParser.ts
│   └── ddlBuilder.ts
├── main/                     # Electron main process
│   ├── main.ts               # App window lifecycle entrypoint
│   ├── preload.ts            # Context-isolated window.pgStudio bridge
│   ├── ipc/
│   │   └── registerHandlers.ts
│   └── services/             # connectionManager, credentialStore, schemaService, queryService, tableService
└── renderer/
    ├── App.tsx               # Clean composition root
    ├── index.css             # Obsidian design tokens & scrollbars
    ├── components/ui/        # Shared primitives (Button, Badge, Modal, ConfirmDialog, CommandPalette, Toast)
    ├── features/             # Self-contained feature folders (each with index.ts)
    │   ├── home/             # First-time Home screen
    │   ├── workspace/        # WorkspaceNav, WorkspaceHeader, floating InspectorPanel
    │   ├── editor/           # SqlEditorView (Monaco) + ExplainPlanView (EXPLAIN ANALYZE)
    │   ├── tables/           # DataGrid, TableDataView, TableStructureView, CreateTableModal
    │   ├── diagram/          # ErDiagramView (pan/zoom/drag/FK connectors)
    │   ├── history/          # QueryHistoryView
    │   └── connections/      # ConnectionManagerModal
    ├── hooks/                # useToasts, useGlobalShortcuts, useStudioData
    └── services/             # dbClient, sqlFormatter, exportUtils, monacoSetup
tests/                        # Unit tests (ddlBuilder, explainParser, sqlFormatter)
```

## Development Phases

- [x] **Phase 1**: Architecture, design system, and complete interactive UI with realistic mock data.
- [x] **Phase 2**: PostgreSQL connection management (`pg` Pool per connection, OS-level `safeStorage` credential vault, SSL config, live connection testing, IPC handlers).
- [x] **Phase 3 (Backend Ready)**: Live database & schema explorer introspection (`pg_database`, `information_schema`, `pg_catalog`).
- [x] **Phase 4 (Backend Ready + Differentiator)**: Live SQL execution + **Query Performance Analyzer** (`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` visual tree, timing chart, buffer hit ratio, optimization insights).
- [x] **Phase 5**: Live parameterized table data browsing, `INSERT`/`UPDATE`/`DELETE` transactions, and DDL table/column/index/FK mutations over Electron IPC.
- [x] **Phase 6**: Interactive ER diagram + persistent local query history hydration on Electron launch.
- [x] **Phase 7**: Unit test suite (`node:test`), Monaco bundle trimmed to SQL/PostgreSQL only, and `electron-builder.yml` packaging configuration.

## Scripts

```bash
npm run dev            # Run renderer in browser (Vite dev server)
npm run typecheck      # Typecheck renderer + Electron main
npm test               # Run unit tests (explainParser, ddlBuilder, sqlFormatter)
npm run build          # Build renderer bundle
npm run build:electron # Compile Electron main & preload
npm run build:all      # Build renderer + Electron main/preload
npm run electron:dev   # Run Electron desktop shell against Vite dev server
npm run dist:mac       # Package macOS .dmg/.zip (install electron-builder first)
```

> **Note for Electron desktop mode**: If your npm version pauses lifecycle scripts (npm 11+), run `npm install-scripts ls` and approve `electron` and `esbuild` before running `npm run electron:dev`.
