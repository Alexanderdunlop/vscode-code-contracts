import type { ParsedAnnotation } from "../parser/annotationParser";

export interface FunctionSymbol {
  name: string;
  kind: "function" | "method" | "class";
  startLine: number;
  endLine: number;
}

export interface AnnotatedFunction {
  symbol: FunctionSymbol;
  annotations: ParsedAnnotation[];
}

export interface MatchResult {
  annotatedFunctions: AnnotatedFunction[];
  orphanedAnnotations: ParsedAnnotation[];
  inlineAnnotations: ParsedAnnotation[];
}

/**
 * Minimal shape compatible with vscode.DocumentSymbol.
 * Avoids a runtime dependency on the vscode module so this file stays pure and testable.
 */
export interface DocumentSymbolLike {
  name: string;
  kind: number;
  range: { start: { line: number }; end: { line: number } };
  children: DocumentSymbolLike[];
}

/** vscode.SymbolKind numeric values (stable, defined by LSP) */
const SYMBOL_KIND_CLASS = 4;
const SYMBOL_KIND_METHOD = 5;
const SYMBOL_KIND_FUNCTION = 11;

/** Maximum number of lines an annotation can be above a symbol and still match. */
const MAX_DISTANCE = 3;

/**
 * Associate parsed annotations with function symbols.
 *
 * For each annotation:
 * 1. If it falls inside a symbol's range (after the start line) → inline
 * 2. If the nearest symbol below is within {@link MAX_DISTANCE} lines → matched
 * 3. Otherwise → orphaned
 *
 * Pure function, no VSCode dependency.
 */
export function matchAnnotationsToSymbols(
  annotations: ParsedAnnotation[],
  symbols: FunctionSymbol[],
): MatchResult {
  const orphanedAnnotations: ParsedAnnotation[] = [];
  const inlineAnnotations: ParsedAnnotation[] = [];
  const matchMap = new Map<FunctionSymbol, ParsedAnnotation[]>();

  const sortedSymbols = [...symbols].sort((a, b) => a.startLine - b.startLine);

  for (const annotation of annotations) {
    const containing = findContainingSymbol(annotation.line, sortedSymbols);
    if (containing) {
      inlineAnnotations.push(annotation);
      continue;
    }

    const nearest = findNearestSymbolBelow(annotation.line, sortedSymbols);
    if (nearest && nearest.startLine - annotation.line <= MAX_DISTANCE) {
      const group = matchMap.get(nearest) ?? [];
      group.push(annotation);
      matchMap.set(nearest, group);
    } else {
      orphanedAnnotations.push(annotation);
    }
  }

  const annotatedFunctions: AnnotatedFunction[] = [];
  for (const [symbol, matched] of matchMap) {
    annotatedFunctions.push({ symbol, annotations: matched });
  }

  annotatedFunctions.sort((a, b) => a.symbol.startLine - b.symbol.startLine);

  return { annotatedFunctions, orphanedAnnotations, inlineAnnotations };
}

/**
 * Convert VSCode DocumentSymbol[] to flat FunctionSymbol[].
 *
 * Filters for Function, Method, and Class symbol kinds.
 * Recursively flattens children (e.g. methods inside classes).
 */
export function documentSymbolsToFunctionSymbols(symbols: DocumentSymbolLike[]): FunctionSymbol[] {
  const result: FunctionSymbol[] = [];
  flattenSymbols(symbols, result);
  return result;
}

function findContainingSymbol(
  line: number,
  sortedSymbols: FunctionSymbol[],
): FunctionSymbol | undefined {
  for (const symbol of sortedSymbols) {
    if (line > symbol.startLine && line <= symbol.endLine) {
      return symbol;
    }
  }
  return undefined;
}

function findNearestSymbolBelow(
  line: number,
  sortedSymbols: FunctionSymbol[],
): FunctionSymbol | undefined {
  for (const symbol of sortedSymbols) {
    if (symbol.startLine > line) {
      return symbol;
    }
  }
  return undefined;
}

function flattenSymbols(symbols: DocumentSymbolLike[], result: FunctionSymbol[]): void {
  for (const sym of symbols) {
    const kind = mapSymbolKind(sym.kind);
    if (kind) {
      result.push({
        name: sym.name,
        kind,
        startLine: sym.range.start.line,
        endLine: sym.range.end.line,
      });
    }
    if (sym.children.length > 0) {
      flattenSymbols(sym.children, result);
    }
  }
}

function mapSymbolKind(kind: number): FunctionSymbol["kind"] | undefined {
  switch (kind) {
    case SYMBOL_KIND_FUNCTION:
      return "function";
    case SYMBOL_KIND_METHOD:
      return "method";
    case SYMBOL_KIND_CLASS:
      return "class";
    default:
      return undefined;
  }
}
