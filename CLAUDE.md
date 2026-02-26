# Code Contracts — VSCode Extension

## Commands

- **Build:** `pnpm run compile`
- **Lint:** `pnpm run lint` (Biome — strict config)
- **Lint fix:** `pnpm run lint:fix`
- **Format:** `pnpm run format`
- **Unit tests:** `pnpm run test:unit`
- **Unit tests (watch):** `pnpm run test:unit:watch`
- **Coverage:** `pnpm run test:coverage` (80% threshold enforced)
- **Integration tests:** `pnpm run test:integration`
- **Package:** `pnpm run package`

## Project Structure

```
src/
  extension.ts              # Entry point — registers all providers
  constants/taxonomy.ts     # Single source of truth for annotation tags
  parser/annotationParser.ts
  matching/symbolMatcher.ts
  providers/                # VSCode API integration (thin wrappers)
  generators/               # Pure functions for test scaffold + LLM context
  test/
    unit/                   # Vitest — fast, no VSCode runtime
    integration/            # @vscode/test-electron — real VSCode instance
    snapshots/              # Generator output snapshots
    fixtures/               # .ts files with known annotation patterns
```

## Architecture

- **Parsing:** Regex extracts annotations from JSDoc and line comments
- **Function detection:** VSCode DocumentSymbolProvider (zero dependencies)
- **Matching:** Pure function associates annotations with nearest function symbol
- **Providers** are thin — they wire parsed data to VSCode APIs. Logic belongs in parsers/generators.
- **Generators** are pure functions with no VSCode dependency — easy to unit test

## Taxonomy Is The Source of Truth

`src/constants/taxonomy.ts` defines every annotation tag, its category, color, and description. Every provider and generator reads from it. Changes to taxonomy ripple through the entire extension.

## Conventions

- Every module in `parser/`, `matching/`, `generators/` gets a corresponding `.test.ts` in `test/unit/`
- Generators get snapshot tests in addition to assertion-based tests
- Integration tests are few and focused — only for VSCode-specific behavior
- Test fixtures in `test/fixtures/` cover: clean, inline, vague, orphaned, and no-annotation cases

## AI Rules

- Never modify `taxonomy.ts` without understanding that every provider and generator depends on it
- Always run `pnpm run test:unit` before committing
- When adding a new tag: update taxonomy, add test cases, update snapshots
- Never edit snapshot files manually — regenerate with `pnpm run test:unit -- --update`
- Keep providers thin — if logic can be a pure function, it goes in `parser/`, `matching/`, or `generators/`
- Biome is strict on purpose — fix lint errors, don't disable rules
- Use `type` imports/exports when importing only types (`import type`)
