# Code Contracts — Implementation Plan

**Date:** 2026-02-26
**Design doc:** `docs/plans/2026-02-26-code-contracts-extension-design.md`

## Principles

- Each phase produces a working, testable increment
- Tests are written alongside (or before) the code they cover
- Every phase ends with a commit and all tests passing
- No phase depends on a later phase — phases can be paused at any boundary

---

## Phase 0: Project Scaffolding

**Goal:** Working extension that activates on TS/JS files, compiles, lints, and has a passing test suite with coverage.

### Steps

#### 0.1 — Initialize npm and install dependencies

- `npm init` with name `vscode-code-contracts`, version `0.1.0`
- Dev dependencies:
  - `typescript`, `@types/node`, `@types/vscode`
  - `@vscode/vsce` (packaging)
  - `vitest`, `@vitest/coverage-v8`
  - `@vscode/test-electron` (integration tests)
  - `eslint`, `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`
- `engines.vscode` set to `^1.85.0` (recent stable)
- Scripts: `compile`, `watch`, `test`, `test:unit`, `test:integration`, `test:coverage`, `lint`, `package`

#### 0.2 — TypeScript and ESLint config

- `tsconfig.json`: target ES2022, module commonjs, strict, outDir `out/`, rootDir `src/`, exclude tests from compilation output
- `.eslintrc.json`: extends `@typescript-eslint/recommended`, rules appropriate for VSCode extension development

#### 0.3 — Vitest config

- `vitest.config.ts`: include `src/test/unit/**/*.test.ts`, coverage provider `v8`, threshold 80% lines/branches/functions/statements
- Separate config or script for integration tests (they run via `@vscode/test-electron`, not Vitest)

#### 0.4 — .gitignore

- `node_modules/`, `out/`, `*.vsix`, `.vscode-test/`, `coverage/`

#### 0.5 — VSCode launch and tasks config

- `.vscode/launch.json`: "Run Extension" and "Extension Tests" configs
- `.vscode/tasks.json`: compile task watching `src/`

#### 0.6 — Skeleton extension.ts

- `src/extension.ts`: `activate()` logs "Code Contracts activated", `deactivate()` is a no-op
- `package.json` contributes: `activationEvents` on `onLanguage:typescript` and `onLanguage:javascript`

#### 0.7 — Verify everything works

- `npm run compile` succeeds
- `npm run lint` passes
- `npm run test:unit` runs (0 tests, passes)
- Extension launches in Extension Development Host via F5

#### 0.8 — CLAUDE.md

- Write initial CLAUDE.md with project basics, build/test/lint commands, and architecture overview
- AI rules section with the conventions from the design doc

#### 0.9 — Commit

**Commit:** `Scaffold project with TypeScript, Vitest, ESLint, and extension skeleton`

---

## Phase 1: Taxonomy

**Goal:** Single source of truth for all annotation tags, fully tested.

### Steps

#### 1.1 — `src/constants/taxonomy.ts`

- Define types: `AnnotationTag`, `TagCategory`, `TagDefinition`
- `TagDefinition` contains: `tag` (string), `category` (enum), `color` (hex string), `description` (string)
- `TagCategory` enum: `Safety`, `Contract`, `Context`, `AI`, `Testing`, `Performance`
- Category priority order as array: `[Safety, AI, Contract, Performance, Context, Testing]`
- Export `TAGS` map (tag name → definition), `CATEGORIES` map (category → color + label), helper functions:
  - `getTagDefinition(tag: string): TagDefinition | undefined`
  - `getCategoryColor(category: TagCategory): string`
  - `getCategoryPriority(category: TagCategory): number`
  - `isKnownTag(tag: string): boolean`

#### 1.2 — `src/test/unit/taxonomy.test.ts`

- All 11 tags are defined and have correct category/color
- `getTagDefinition` returns undefined for unknown tags
- `isKnownTag` returns true/false correctly
- Category priority ordering is correct (Safety=0 highest, Testing=5 lowest)
- No duplicate tags
- Every tag has a non-empty description

#### 1.3 — Verify

- `npm run test:unit` passes
- Coverage for `taxonomy.ts` at 100%

#### 1.4 — Commit

**Commit:** `Add annotation taxonomy as single source of truth`

---

## Phase 2: Annotation Parser

**Goal:** Extract annotations from JSDoc and line comments, fully tested.

### Steps

#### 2.1 — `src/parser/annotationParser.ts`

- Types: `ParsedAnnotation { tag: string, body: string, line: number, commentStyle: 'jsdoc' | 'line' }`
- Main export: `parseAnnotations(text: string): ParsedAnnotation[]`
- Parsing logic:
  - Split text into lines
  - Detect JSDoc blocks: track `/** ... */` boundaries, scan lines within for `@tagName body`
  - Detect line comments: `// @tagName body`
  - Only match tags that exist in taxonomy (skip unknown)
  - Handle multi-line JSDoc bodies (continuation lines without a new `@tag`)
  - Trim whitespace from bodies
- Pure function, no VSCode dependency

#### 2.2 — Test fixtures

- `src/test/fixtures/clean-annotations.ts`: functions with correct JSDoc and line comment annotations
- `src/test/fixtures/inline-annotations.ts`: annotations inside function bodies
- `src/test/fixtures/vague-annotations.ts`: annotations with very short bodies (<10 chars)
- `src/test/fixtures/orphaned-annotations.ts`: annotations far from any function
- `src/test/fixtures/no-annotations.ts`: plain code with no annotations

#### 2.3 — `src/test/unit/annotationParser.test.ts`

- Parse single-line JSDoc: `/** @invariant Must be positive */`
- Parse multi-line JSDoc block with multiple annotations
- Parse line comment: `// @security Requires auth token`
- Multi-line JSDoc body (continuation lines)
- Unknown tags are skipped
- Empty body is still captured (body = "")
- No annotations in file returns empty array
- Inline annotations are still parsed (placement is the matcher's concern, not the parser's)
- Mixed JSDoc and line comment annotations in same file
- Each fixture file produces expected annotations

#### 2.4 — Verify

- `npm run test:unit` passes
- Coverage for `annotationParser.ts` at 90%+

#### 2.5 — Commit

**Commit:** `Add annotation parser with JSDoc and line comment support`

---

## Phase 3: Symbol Matcher

**Goal:** Associate parsed annotations with functions using DocumentSymbolProvider, fully tested.

### Steps

#### 3.1 — `src/matching/symbolMatcher.ts`

- Types:
  - `FunctionSymbol { name: string, kind: 'function' | 'method' | 'class', startLine: number, endLine: number }`
  - `AnnotatedFunction { symbol: FunctionSymbol, annotations: ParsedAnnotation[] }`
  - `MatchResult { annotatedFunctions: AnnotatedFunction[], orphanedAnnotations: ParsedAnnotation[], inlineAnnotations: ParsedAnnotation[] }`
- Main export: `matchAnnotationsToSymbols(annotations: ParsedAnnotation[], symbols: FunctionSymbol[]): MatchResult`
- Logic:
  - For each annotation, find the nearest symbol whose `startLine > annotation.line`
  - If distance > 3 lines, mark as orphaned
  - If annotation line is between a symbol's startLine and endLine, mark as inline
  - Group non-orphaned, non-inline annotations by their matched symbol
- Pure function, no VSCode dependency
- Separate helper to convert VSCode `DocumentSymbol[]` to `FunctionSymbol[]`:
  - `documentSymbolsToFunctionSymbols(symbols: vscode.DocumentSymbol[]): FunctionSymbol[]`
  - Filters for `Function`, `Method`, `Class` kinds
  - Recursively flattens children (methods inside classes)

#### 3.2 — `src/test/unit/symbolMatcher.test.ts`

- Annotation 1 line above function → matched
- Annotation 3 lines above function → matched (boundary)
- Annotation 4 lines above function → orphaned
- Annotation inside function body → inline
- Multiple annotations on same function → grouped
- Annotation above class → matches class, not first method
- No symbols in file → all annotations orphaned
- No annotations → empty result
- Annotations between two functions → matches the one below

#### 3.3 — Verify

- `npm run test:unit` passes
- Coverage for `symbolMatcher.ts` at 90%+

#### 3.4 — Commit

**Commit:** `Add symbol matcher to associate annotations with functions`

---

## Phase 4: Decoration Provider

**Goal:** Color-coded highlighting and gutter icons for annotations in the editor.

### Steps

#### 4.1 — `src/providers/decorationProvider.ts`

- Create one `TextEditorDecorationType` per category from taxonomy (read colors from taxonomy)
- Background highlight: category color at 15% opacity
- Gutter icons: SVG circles in `resources/icons/` (one per category color)
- Export `DecorationProvider` class:
  - `constructor()` creates decoration types
  - `updateDecorations(editor: vscode.TextEditor, annotatedFunctions: AnnotatedFunction[]): void`
  - Applies decorations to annotation comment lines
  - Applies gutter icon on function's first line (highest-priority category wins)
  - `dispose()` cleans up decoration types

#### 4.2 — Gutter icon SVGs

- `resources/icons/`: `safety.svg` (red), `contract.svg` (green), `context.svg` (amber), `ai.svg` (blue), `testing.svg` (green), `performance.svg` (yellow)
- Simple filled circles, 16x16

#### 4.3 — Wire into extension.ts

- On activation: create `DecorationProvider`
- Register listeners: `onDidChangeActiveTextEditor`, `onDidChangeTextDocument` (debounced 300ms)
- On each trigger: parse annotations → get document symbols → match → update decorations
- Dispose on deactivation

#### 4.4 — Manual testing

- Launch extension in dev host
- Open a fixture file with annotations
- Verify: annotation lines have colored background, gutter icons appear

#### 4.5 — Commit

**Commit:** `Add decoration provider with color-coded annotations and gutter icons`

---

## Phase 5: Hover Provider

**Goal:** Hovering over an annotation tag shows its definition.

### Steps

#### 5.1 — `src/providers/hoverProvider.ts`

- Implement `vscode.HoverProvider`
- `provideHover(document, position)`:
  - Check if the line contains a known `@tag`
  - If cursor is on or near the tag, return hover with:
    - **Tag name** (bold)
    - **Category** with color indicator
    - **Description** from taxonomy
    - **Body** of this specific annotation
- Register for `typescript` and `javascript` languages

#### 5.2 — Wire into extension.ts

- Register hover provider on activation

#### 5.3 — Manual testing

- Hover over `@invariant` → see tooltip with tag info

#### 5.4 — Commit

**Commit:** `Add hover provider showing annotation tag definitions`

---

## Phase 6: Diagnostic Provider

**Goal:** Warnings for bad annotation placement and vague bodies.

### Steps

#### 6.1 — `src/providers/diagnosticProvider.ts`

- Create diagnostic collection: `vscode.languages.createDiagnosticCollection('codeContracts')`
- Export `DiagnosticProvider` class:
  - `updateDiagnostics(document: vscode.TextDocument, matchResult: MatchResult): void`
  - Rules:
    - Warning on each inline annotation: "Annotation should be above the function declaration, not inside the body"
    - Warning when annotation body < 10 chars: "Annotation body is too vague — be specific about the contract"
    - Info on each orphaned annotation: "Annotation is not associated with any function"
    - Error (when `strictMode` setting is true): `@sync-with` body doesn't match an existing workspace file
  - `dispose()` clears diagnostics

#### 6.2 — Read strictMode setting

- `vscode.workspace.getConfiguration('codeContracts').get<boolean>('strictMode', false)`
- Listen to `onDidChangeConfiguration` to pick up setting changes

#### 6.3 — Wire into extension.ts

- Register on activation
- Trigger on `onDidSaveTextDocument` (not on every keystroke)
- Pass match result from the same parse cycle used by decorations

#### 6.4 — `package.json` configuration contribution

- Add `codeContracts.strictMode` to `contributes.configuration` with type boolean, default false, description

#### 6.5 — `src/test/unit/diagnosticProvider.test.ts`

- Note: unit test the rule logic by extracting it into pure functions that return diagnostic descriptors (severity, message, range) rather than `vscode.Diagnostic` objects directly. This lets us test without mocking VSCode.
- Inline annotation → warning descriptor
- Vague body (< 10 chars) → warning descriptor
- Orphaned annotation → info descriptor
- `@sync-with` with valid path → no error
- `@sync-with` with invalid path + strict mode → error descriptor
- Normal annotation → no diagnostics

#### 6.6 — Integration test

- `src/test/integration/diagnostics.test.ts`: open `inline-annotations.ts` fixture → verify warning diagnostics appear

#### 6.7 — Commit

**Commit:** `Add diagnostic provider with inline, vague body, and orphan warnings`

---

## Phase 7: Tree Provider (Sidebar)

**Goal:** Annotation explorer panel in the sidebar.

### Steps

#### 7.1 — `src/providers/treeProvider.ts`

- Implement `vscode.TreeDataProvider<AnnotationTreeItem>`
- Tree structure: Tag name (parent) → Function entries (children)
- `AnnotationTreeItem` extends `vscode.TreeItem`:
  - Parent: tag name, icon colored by category, collapsible
  - Child: function name + truncated body, click command jumps to location
- `getTreeItem()` and `getChildren()` implementations
- `refresh()` method with `onDidChangeTreeData` event
- Support two scopes: current file (default) and workspace-wide
- Workspace scope scans all open documents (not file system scan — keep it fast)

#### 7.2 — `package.json` view contributions

- Add `viewsContainers.activitybar` or use existing Explorer
- Add view `codeContracts.annotationExplorer` in Explorer sidebar with title "Code Contracts"
- Add command `codeContracts.refreshTree` with refresh icon
- Add command `codeContracts.toggleTreeScope` to switch file/workspace

#### 7.3 — Wire into extension.ts

- Register tree data provider on activation
- Refresh tree on: active editor change, document save
- Register refresh and toggle commands

#### 7.4 — Manual testing

- Open a file with annotations → see tree populated in sidebar
- Click an item → jumps to annotation

#### 7.5 — Commit

**Commit:** `Add annotation explorer sidebar with tag-grouped tree view`

---

## Phase 8: Generators

**Goal:** Test scaffold and LLM context generators, fully tested with snapshots.

### Steps

#### 8.1 — `src/generators/llmContext.ts`

- Export: `generateLlmContext(functionName: string, annotations: ParsedAnnotation[]): string`
- Output format:
  ```
  Function: calculateShipping
  Invariants: Shipping cost is never negative
  Assumes: Order validated
  Edge cases: Empty order → 0, over $100 → free
  Oracle: Must match legacy within $0.01
  ```
- Group annotations by category, use readable category labels
- Multiple annotations in same category joined on separate lines
- Pure function, no VSCode dependency

#### 8.2 — `src/generators/testScaffold.ts`

- Export: `generateTestScaffold(functionName: string, filePath: string, annotations: ParsedAnnotation[]): string`
- Output: framework-agnostic test file content
  ```typescript
  describe('calculateShipping', () => {
    it('should satisfy invariant: Shipping cost is never negative', () => {
      // TODO: implement test
    });

    it('should handle edge case: Empty order → 0', () => {
      // TODO: implement test
    });
  });
  ```
- Generate one `it` block per `@invariant`, `@edge-case`, `@oracle`, `@ai-verify` annotation
- Include import comment pointing to the source file
- Pure function, no VSCode dependency

#### 8.3 — `src/test/unit/llmContext.test.ts`

- Single annotation → correct output
- Multiple annotations across categories → grouped correctly
- No annotations → returns minimal output
- Snapshot tests for representative sets

#### 8.4 — `src/test/unit/testScaffold.test.ts`

- Single invariant → one `it` block
- Mixed annotations → correct `it` blocks for testable tags, ignores non-testable tags (e.g., `@rationale`)
- No testable annotations → empty describe block
- Snapshot tests for representative sets

#### 8.5 — Verify

- `npm run test:unit` passes
- Snapshots created in `src/test/snapshots/`
- Coverage for both generators at 95%+

#### 8.6 — Commit

**Commit:** `Add test scaffold and LLM context generators with snapshot tests`

---

## Phase 9: Code Action Provider

**Goal:** Right-click and lightbulb actions to copy LLM context and generate test scaffolds.

### Steps

#### 9.1 — `src/providers/codeActionProvider.ts`

- Implement `vscode.CodeActionProvider`
- `provideCodeActions(document, range)`:
  - Determine which annotated function the cursor is in/on
  - If function has annotations, offer:
    - "Code Contracts: Copy as LLM Context" — calls `generateLlmContext`, copies to clipboard, shows info message
    - "Code Contracts: Generate Test Scaffold" — calls `generateTestScaffold`, creates file at `<source>.test.ts` (or opens existing), shows in new editor tab
  - Only show "Generate Test Scaffold" if function has testable annotations (`@invariant`, `@edge-case`, `@oracle`, `@ai-verify`)
- Register for `typescript` and `javascript`

#### 9.2 — Register commands

- `codeContracts.copyLlmContext` and `codeContracts.generateTestScaffold` commands in `package.json`
- Wire commands in `extension.ts`

#### 9.3 — Integration test

- `src/test/integration/codeActions.test.ts`: open fixture file, position cursor on annotated function, verify code actions are offered

#### 9.4 — Manual testing

- Right-click on annotated function → see both actions
- "Copy as LLM Context" → verify clipboard content
- "Generate Test Scaffold" → verify test file opens

#### 9.5 — Commit

**Commit:** `Add code actions for LLM context copy and test scaffold generation`

---

## Phase 10: Integration Tests & Coverage

**Goal:** Integration tests passing, coverage thresholds met.

### Steps

#### 10.1 — Integration test runner setup

- Configure `@vscode/test-electron` to run integration tests from `src/test/integration/`
- Add `npm run test:integration` script
- Ensure fixtures are copied/available in test environment

#### 10.2 — Write/finalize integration tests

- `decorations.test.ts`: open `clean-annotations.ts` → verify decorations applied (check that decoration types are set on correct ranges)
- `diagnostics.test.ts`: open `inline-annotations.ts` → verify warning diagnostics exist
- `codeActions.test.ts`: open `clean-annotations.ts`, trigger code actions → verify actions listed

#### 10.3 — Coverage check

- Run `npm run test:coverage`
- Verify 80% threshold is met
- If not, add targeted tests for uncovered paths

#### 10.4 — Commit

**Commit:** `Add integration tests and verify coverage thresholds`

---

## Phase 11: Custom Skills

**Goal:** "Create Unit Test" and "Review Unit Test" Claude Code skills.

### Steps

#### 11.1 — Create Unit Test skill

- `.agents/skills/create-unit-test/SKILL.md`
- Skill reads target source file, identifies module type (parser, provider, generator)
- Generates test at `src/test/unit/<name>.test.ts`
- Follows project conventions: generators get snapshots, parsers get edge cases
- Runs `npm run test:unit` to verify

#### 11.2 — Review Unit Test skill

- `.agents/skills/review-unit-test/SKILL.md`
- Reads test file + corresponding source file
- Checks: assertion quality, missing edge cases, behavior vs implementation testing, snapshot coverage for generators
- Runs coverage for the specific file
- Outputs actionable summary

#### 11.3 — Update skills-lock.json

- Add entries for new skills

#### 11.4 — Commit

**Commit:** `Add create-unit-test and review-unit-test Claude Code skills`

---

## Phase 12: Polish & Package

**Goal:** Extension ready for local use and marketplace publishing.

### Steps

#### 12.1 — README.md

- Extension name, description, feature screenshots/GIFs
- Installation instructions
- Supported tags table
- Configuration options
- Contributing section

#### 12.2 — Extension icon

- Simple icon for the marketplace listing (can be placeholder initially)

#### 12.3 — Package and test

- `npx vsce package` to produce `.vsix`
- Install `.vsix` in a fresh VSCode instance
- Verify all features work outside dev mode

#### 12.4 — Final CLAUDE.md update

- Add any conventions discovered during implementation
- Ensure all commands and scripts are documented

#### 12.5 — Commit

**Commit:** `Polish README, packaging, and final CLAUDE.md update`

---

## Phase Summary

| Phase | Deliverable | Tests Added |
|---|---|---|
| 0 | Project scaffolding, CLAUDE.md | Build/lint verify |
| 1 | Taxonomy | taxonomy.test.ts |
| 2 | Annotation parser + fixtures | annotationParser.test.ts |
| 3 | Symbol matcher | symbolMatcher.test.ts |
| 4 | Decoration provider + gutter icons | Manual verification |
| 5 | Hover provider | Manual verification |
| 6 | Diagnostic provider | diagnosticProvider.test.ts, diagnostics integration |
| 7 | Tree provider (sidebar) | Manual verification |
| 8 | Generators (test scaffold + LLM context) | testScaffold.test.ts, llmContext.test.ts, snapshots |
| 9 | Code action provider | codeActions integration |
| 10 | Integration tests + coverage enforcement | decorations, diagnostics, codeActions integration |
| 11 | Custom Claude Code skills | N/A |
| 12 | README, packaging, polish | End-to-end manual |

## Critical Path

Phases 0–3 are the foundation — everything else depends on them. After phase 3, phases 4–9 have mild dependencies (providers need the parse pipeline) but the generators (phase 8) are independent and could be built in parallel with providers.

```
Phase 0 → Phase 1 → Phase 2 → Phase 3 ─┬→ Phase 4 → Phase 5 → Phase 6
                                         ├→ Phase 7
                                         ├→ Phase 8 → Phase 9
                                         └→ Phase 10 (after 4-9)
                                            Phase 11 (after 10)
                                            Phase 12 (after 11)
```
