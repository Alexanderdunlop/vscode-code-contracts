# Code Contracts — VSCode Extension Design

**Date:** 2026-02-26
**Status:** Approved

## Overview

A VSCode extension that treats structured annotations in comments as enforceable contracts. Three pillars: **Visual** (color-coded decorations), **Enforce** (diagnostics for bad/missing annotations), **Generate** (test scaffolds and LLM context from annotations).

**Extension ID:** `vscode-code-contracts`
**Display name:** Code Contracts

## Scope

### In v1

- TypeScript and JavaScript only (same comment syntax, one parser)
- DocumentSymbolProvider for function detection — zero heavy dependencies
- Annotations parsed via regex from JSDoc (`/** */`) and line comments (`//`)
- Warnings by default, strict mode (errors) opt-in
- Framework-agnostic test scaffold generation (`describe`/`it`/`expect`)
- Plain text LLM context format
- Test coverage enforcement via `@vitest/coverage-v8`

### Not in v1

- Python, Go, or any non-TS/JS language
- XML/Markdown LLM context variants
- Per-rule severity configuration
- Workspace summary command / markdown export

## Annotation Taxonomy

Single source of truth. Everything reads from this.

| Category | Tag | Color | Description |
|---|---|---|---|
| Safety | `@invariant` | Red `#e55` | Condition that must always hold |
| Safety | `@security` | Red `#e55` | Security constraint or requirement |
| Contract | `@ensures` | Green `#4a4` | Postcondition — what the function guarantees |
| Contract | `@assumes` | Green `#4a4` | Precondition — what the function requires |
| Context | `@rationale` | Amber `#ea2` | Why this code exists or was written this way |
| Context | `@sync-with` | Amber `#ea2` | References another location that must stay in sync |
| AI | `@ai-verify` | Blue `#48f` | Property an AI agent should verify |
| AI | `@ai-restriction` | Blue `#48f` | Constraint an AI agent must not violate |
| Testing | `@edge-case` | Green `#4a4` | Specific edge case to test |
| Testing | `@oracle` | Green `#4a4` | Reference implementation or expected behavior source |
| Performance | `@perf-critical` | Yellow `#ec0` | Performance-sensitive code, avoid regressions |

**Gutter icon priority:** Safety > AI > Contract > Performance > Context > Testing.

**Missing annotation suggestions:** Only in strict mode, for exported functions in configurable file patterns.

## Data Flow

```
Source file changes
  → annotationParser extracts @tag annotations from comments
  → DocumentSymbolProvider provides function locations
  → symbolMatcher associates annotations with nearest function
  → decorationProvider renders colors + gutter icons
  → diagnosticProvider emits warnings
  → hoverProvider shows tag definitions on hover
  → treeProvider lists annotations in sidebar
  → codeActionProvider offers "Copy as LLM context" + "Generate test scaffold"
```

## Parsing & Symbol Matching

### Annotation parsing (regex)

- Scan each line for `@tagName` followed by body text
- Two comment styles: JSDoc (`/** */`, multi-line) and line comments (`//`)
- Returns `{ tag, body, line, commentStyle }` per annotation
- Unknown tags are ignored, not errors

### Function detection (DocumentSymbolProvider)

- `vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri)`
- Filter for `Function`, `Method`, and `Class` symbol kinds
- Fallback to regex heuristics if no symbol provider available

### Matching logic

- Each annotation matches the nearest symbol whose start line is after the annotation
- Must be within 3 lines above the symbol to associate
- Annotations further away: orphaned (info diagnostic)
- Annotations inside a function body: inline placement warning

## Providers & Features

### Decoration Provider

- One `TextEditorDecorationType` per category
- Subtle background highlight on annotation comment lines
- Gutter icon: colored circle on function's first line
- Triggers: document open, document change (debounced 300ms), active editor change

### Diagnostic Provider

- Warning: annotation inside function body
- Warning: annotation body fewer than 10 characters
- Info: orphaned annotation (>3 lines from any symbol)
- Error (strict mode): `@sync-with` with unresolvable file path
- Refreshes on document save

### Hover Provider

- Hover over `@tag` shows: tag name, category, description, annotation body

### Tree Provider (Sidebar)

- Explorer sidebar view: "Code Contracts"
- Two-level tree: Tag → annotated functions
- Each item: function name, file path, truncated body
- Click to jump to location
- Toggle: current file / workspace-wide

### Code Action Provider

- "Copy as LLM Context" — plain text format, copies to clipboard
- "Generate Test Scaffold" — framework-agnostic test file, opens in new tab
- Available as lightbulb actions and context menu items
- Test scaffold triggers on functions with `@invariant`, `@edge-case`, `@oracle`, or `@ai-verify`

## Testing Strategy

### Tools

- Vitest for unit and snapshot tests
- `@vscode/test-electron` for integration tests
- `@vitest/coverage-v8` for coverage enforcement (target: 80% overall)

### Unit tests

- `annotationParser.test.ts` — JSDoc, line comments, multi-line, unknown tags, empty body
- `taxonomy.test.ts` — tag lookups, categories, colors, unknown tags
- `symbolMatcher.test.ts` — proximity matching, orphans, inline detection, 3-line rule
- `testScaffold.test.ts` — output for various annotation combinations
- `llmContext.test.ts` — plain text formatting

### Snapshot tests

- Test scaffold output for representative annotation sets
- LLM context output for the same sets
- Catch unintended formatting regressions

### Integration tests (few, focused)

- Fixture file → decorations on correct lines
- Fixture file → diagnostics appear (inline, vague body)
- Code action on annotated function → test file generated
- Run inside real VSCode via `@vscode/test-electron`

### Fixtures

`src/test/fixtures/` with: `clean-annotations.ts`, `inline-annotations.ts`, `vague-annotations.ts`, `orphaned-annotations.ts`, `no-annotations.ts`

## Project Structure

```
/
├── .vscode/
│   ├── launch.json
│   └── tasks.json
├── src/
│   ├── extension.ts
│   ├── constants/
│   │   └── taxonomy.ts
│   ├── parser/
│   │   └── annotationParser.ts
│   ├── providers/
│   │   ├── decorationProvider.ts
│   │   ├── diagnosticProvider.ts
│   │   ├── hoverProvider.ts
│   │   ├── codeActionProvider.ts
│   │   └── treeProvider.ts
│   ├── generators/
│   │   ├── testScaffold.ts
│   │   └── llmContext.ts
│   ├── matching/
│   │   └── symbolMatcher.ts
│   └── test/
│       ├── unit/
│       │   ├── annotationParser.test.ts
│       │   ├── taxonomy.test.ts
│       │   ├── symbolMatcher.test.ts
│       │   ├── testScaffold.test.ts
│       │   └── llmContext.test.ts
│       ├── integration/
│       │   ├── decorations.test.ts
│       │   ├── diagnostics.test.ts
│       │   └── codeActions.test.ts
│       ├── snapshots/
│       └── fixtures/
│           ├── clean-annotations.ts
│           ├── inline-annotations.ts
│           ├── vague-annotations.ts
│           ├── orphaned-annotations.ts
│           └── no-annotations.ts
├── resources/
│   └── icons/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── .eslintrc.json
├── .gitignore
├── CLAUDE.md
└── README.md
```

## package.json Key Contributions

- **Activation:** `onLanguage:typescript`, `onLanguage:javascript`
- **Configuration:** `codeContracts.strictMode` (boolean, default false)
- **View:** Explorer sidebar, "Code Contracts" panel
- **Commands:** `codeContracts.showSummary`, `codeContracts.refreshTree`, `codeContracts.copyLlmContext`, `codeContracts.generateTestScaffold`

## CLAUDE.md

Layered structure:
1. Project basics — build, test, lint commands, structure overview
2. Architecture — parsing approach, provider pattern, taxonomy as source of truth
3. Conventions — test file naming, unit vs integration, snapshot rules
4. AI rules — never modify taxonomy without understanding downstream impact, always run tests before committing, never manually edit snapshots

## Custom Skills

### Create Unit Test

- Reads target source file
- Identifies module type (parser, provider, generator)
- Generates test file at `src/test/unit/<name>.test.ts`
- Generators get snapshot tests, parsers get edge case coverage
- Runs the test to confirm it passes

### Review Unit Test

- Reads test file and corresponding source file
- Checks: assertion count, missing edge cases, implementation vs behavior testing, snapshot coverage
- Checks coverage for the source file, flags untested exports
- Outputs summary with specific suggestions

## Decisions Log

| Decision | Choice | Rationale |
|---|---|---|
| Extension name | `vscode-code-contracts` | Established "contracts" concept, ages well |
| Language scope | TS/JS only | Same comment syntax, one parser covers both |
| Parsing | Regex + DocumentSymbolProvider | Zero dependencies, leverages existing language server |
| Test generation | Framework-agnostic | `describe`/`it`/`expect` universal across runners |
| LLM context format | Plain text | Works everywhere, models parse it fine |
| Testing | Unit + integration + snapshots + coverage | Thorough without over-testing |
| Default strictness | Warnings, errors opt-in | Low friction adoption |
| CLAUDE.md | Layered (project + AI rules) | Serves both human and AI contributors |
| Custom skills | Project-specific | Build for this repo, generalize later |
