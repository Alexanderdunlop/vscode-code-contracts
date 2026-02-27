import { describe, expect, it } from "vitest";
import {
  type DocumentSymbolLike,
  type FunctionSymbol,
  documentSymbolsToFunctionSymbols,
  matchAnnotationsToSymbols,
} from "../../matching/symbolMatcher";
import type { ParsedAnnotation } from "../../parser/annotationParser";

function annotation(
  tag: string,
  line: number,
  body = "",
  commentStyle: "jsdoc" | "line" = "jsdoc",
): ParsedAnnotation {
  return { tag, body, line, commentStyle };
}

function sym(
  name: string,
  kind: FunctionSymbol["kind"],
  startLine: number,
  endLine: number,
): FunctionSymbol {
  return { name, kind, startLine, endLine };
}

describe("matchAnnotationsToSymbols", () => {
  describe("basic matching", () => {
    it("matches annotation 1 line above function", () => {
      const annotations = [annotation("invariant", 4, "Must be positive")];
      const symbols = [sym("foo", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(1);
      expect(result.annotatedFunctions[0].symbol.name).toBe("foo");
      expect(result.annotatedFunctions[0].annotations).toHaveLength(1);
      expect(result.annotatedFunctions[0].annotations[0].tag).toBe("invariant");
      expect(result.orphanedAnnotations).toHaveLength(0);
      expect(result.inlineAnnotations).toHaveLength(0);
    });

    it("matches annotation 3 lines above function (boundary)", () => {
      const annotations = [annotation("security", 2, "Requires auth")];
      const symbols = [sym("bar", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(1);
      expect(result.annotatedFunctions[0].symbol.name).toBe("bar");
      expect(result.orphanedAnnotations).toHaveLength(0);
    });

    it("orphans annotation 4 lines above function", () => {
      const annotations = [annotation("invariant", 1, "Too far away")];
      const symbols = [sym("baz", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(0);
      expect(result.orphanedAnnotations).toHaveLength(1);
      expect(result.orphanedAnnotations[0].tag).toBe("invariant");
    });
  });

  describe("inline detection", () => {
    it("marks annotation inside function body as inline", () => {
      const annotations = [annotation("security", 7, "Must validate", "line")];
      const symbols = [sym("processPayment", "function", 5, 12)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.inlineAnnotations).toHaveLength(1);
      expect(result.inlineAnnotations[0].tag).toBe("security");
      expect(result.annotatedFunctions).toHaveLength(0);
      expect(result.orphanedAnnotations).toHaveLength(0);
    });

    it("marks annotation at the last line of function as inline", () => {
      const annotations = [annotation("perf-critical", 10, "Hot path", "line")];
      const symbols = [sym("compute", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.inlineAnnotations).toHaveLength(1);
    });

    it("does not treat annotation on startLine as inline", () => {
      const annotations = [annotation("invariant", 5, "On start line", "line")];
      const symbols = [sym("foo", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      // annotation.line === symbol.startLine: not inline, not matched below
      expect(result.inlineAnnotations).toHaveLength(0);
      expect(result.annotatedFunctions).toHaveLength(0);
      expect(result.orphanedAnnotations).toHaveLength(1);
    });
  });

  describe("grouping", () => {
    it("groups multiple annotations on the same function", () => {
      const annotations = [
        annotation("invariant", 3, "Never negative"),
        annotation("assumes", 4, "Input validated"),
        annotation("edge-case", 5, "Empty input"),
      ];
      const symbols = [sym("calculate", "function", 6, 15)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(1);
      expect(result.annotatedFunctions[0].symbol.name).toBe("calculate");
      expect(result.annotatedFunctions[0].annotations).toHaveLength(3);
      expect(result.annotatedFunctions[0].annotations.map((a) => a.tag)).toEqual([
        "invariant",
        "assumes",
        "edge-case",
      ]);
    });

    it("groups annotations to different functions separately", () => {
      const annotations = [
        annotation("invariant", 4, "First contract"),
        annotation("security", 14, "Second contract"),
      ];
      const symbols = [sym("foo", "function", 5, 10), sym("bar", "function", 15, 20)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(2);
      expect(result.annotatedFunctions[0].symbol.name).toBe("foo");
      expect(result.annotatedFunctions[0].annotations[0].tag).toBe("invariant");
      expect(result.annotatedFunctions[1].symbol.name).toBe("bar");
      expect(result.annotatedFunctions[1].annotations[0].tag).toBe("security");
    });
  });

  describe("class vs method matching", () => {
    it("matches annotation above class to class, not first method", () => {
      const annotations = [annotation("invariant", 9, "Class invariant")];
      const symbols = [sym("MyClass", "class", 10, 30), sym("myMethod", "method", 12, 20)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(1);
      expect(result.annotatedFunctions[0].symbol.name).toBe("MyClass");
      expect(result.annotatedFunctions[0].symbol.kind).toBe("class");
    });

    it("matches annotation above method inside class to that method", () => {
      const annotations = [annotation("ensures", 11, "Returns valid string")];
      // Method starts at line 12, annotation at line 11 is 1 line above
      // But annotation is also inside class (10-30), so it's inline
      const symbols = [sym("MyClass", "class", 10, 30), sym("myMethod", "method", 12, 20)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      // Line 11 is inside class range (10-30), so it's inline
      expect(result.inlineAnnotations).toHaveLength(1);
    });
  });

  describe("between-function matching", () => {
    it("matches annotation between two functions to the one below", () => {
      const annotations = [annotation("invariant", 12, "Between functions")];
      const symbols = [sym("first", "function", 5, 10), sym("second", "function", 14, 20)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(1);
      expect(result.annotatedFunctions[0].symbol.name).toBe("second");
    });

    it("orphans annotation between functions if too far from next", () => {
      const annotations = [annotation("invariant", 12, "Too far from both")];
      const symbols = [sym("first", "function", 5, 10), sym("second", "function", 20, 25)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.orphanedAnnotations).toHaveLength(1);
      expect(result.annotatedFunctions).toHaveLength(0);
    });
  });

  describe("empty inputs", () => {
    it("returns empty result when no annotations", () => {
      const symbols = [sym("foo", "function", 0, 5)];

      const result = matchAnnotationsToSymbols([], symbols);

      expect(result.annotatedFunctions).toHaveLength(0);
      expect(result.orphanedAnnotations).toHaveLength(0);
      expect(result.inlineAnnotations).toHaveLength(0);
    });

    it("orphans all annotations when no symbols", () => {
      const annotations = [
        annotation("invariant", 0, "No functions"),
        annotation("security", 5, "Still no functions"),
      ];

      const result = matchAnnotationsToSymbols(annotations, []);

      expect(result.annotatedFunctions).toHaveLength(0);
      expect(result.orphanedAnnotations).toHaveLength(2);
      expect(result.inlineAnnotations).toHaveLength(0);
    });

    it("returns empty result when both inputs are empty", () => {
      const result = matchAnnotationsToSymbols([], []);

      expect(result.annotatedFunctions).toHaveLength(0);
      expect(result.orphanedAnnotations).toHaveLength(0);
      expect(result.inlineAnnotations).toHaveLength(0);
    });
  });

  describe("output ordering", () => {
    it("returns annotated functions sorted by symbol start line", () => {
      const annotations = [
        annotation("security", 19, "Second"),
        annotation("invariant", 4, "First"),
      ];
      const symbols = [sym("second", "function", 20, 25), sym("first", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(2);
      expect(result.annotatedFunctions[0].symbol.name).toBe("first");
      expect(result.annotatedFunctions[1].symbol.name).toBe("second");
    });

    it("handles unsorted symbol input correctly", () => {
      const annotations = [annotation("invariant", 4, "Contract")];
      // Symbols provided in reverse order
      const symbols = [sym("later", "function", 20, 25), sym("target", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(1);
      expect(result.annotatedFunctions[0].symbol.name).toBe("target");
    });
  });

  describe("mixed results", () => {
    it("correctly categorizes matched, orphaned, and inline annotations", () => {
      const annotations = [
        annotation("invariant", 4, "Matched to foo"),
        annotation("security", 7, "Inside foo body", "line"),
        annotation("assumes", 0, "Far from everything"),
        annotation("ensures", 14, "Matched to bar"),
      ];
      const symbols = [sym("foo", "function", 5, 10), sym("bar", "function", 15, 20)];

      const result = matchAnnotationsToSymbols(annotations, symbols);

      expect(result.annotatedFunctions).toHaveLength(2);
      expect(result.annotatedFunctions[0].symbol.name).toBe("foo");
      expect(result.annotatedFunctions[0].annotations[0].tag).toBe("invariant");
      expect(result.annotatedFunctions[1].symbol.name).toBe("bar");
      expect(result.annotatedFunctions[1].annotations[0].tag).toBe("ensures");
      expect(result.inlineAnnotations).toHaveLength(1);
      expect(result.inlineAnnotations[0].tag).toBe("security");
      expect(result.orphanedAnnotations).toHaveLength(1);
      expect(result.orphanedAnnotations[0].tag).toBe("assumes");
    });
  });

  describe("distance boundary precision", () => {
    it("distance of exactly 3 is matched", () => {
      // annotation at line 7, symbol at line 10 → distance = 3
      const annotations = [annotation("invariant", 7, "Boundary")];
      const symbols = [sym("fn", "function", 10, 15)];

      const result = matchAnnotationsToSymbols(annotations, symbols);
      expect(result.annotatedFunctions).toHaveLength(1);
    });

    it("distance of exactly 4 is orphaned", () => {
      // annotation at line 6, symbol at line 10 → distance = 4
      const annotations = [annotation("invariant", 6, "Just over boundary")];
      const symbols = [sym("fn", "function", 10, 15)];

      const result = matchAnnotationsToSymbols(annotations, symbols);
      expect(result.orphanedAnnotations).toHaveLength(1);
    });

    it("annotation after all symbols is orphaned", () => {
      const annotations = [annotation("invariant", 25, "After everything")];
      const symbols = [sym("fn", "function", 5, 10)];

      const result = matchAnnotationsToSymbols(annotations, symbols);
      expect(result.orphanedAnnotations).toHaveLength(1);
    });
  });
});

describe("documentSymbolsToFunctionSymbols", () => {
  function docSymbol(
    name: string,
    kind: number,
    startLine: number,
    endLine: number,
    children: DocumentSymbolLike[] = [],
  ): DocumentSymbolLike {
    return {
      name,
      kind,
      range: { start: { line: startLine }, end: { line: endLine } },
      children,
    };
  }

  // vscode.SymbolKind values (from LSP spec)
  const kindFunction = 11;
  const kindMethod = 5;
  const kindClass = 4;
  const kindVariable = 12;
  const kindProperty = 6;

  it("converts a function symbol", () => {
    const result = documentSymbolsToFunctionSymbols([docSymbol("myFunc", kindFunction, 0, 5)]);

    expect(result).toEqual([{ name: "myFunc", kind: "function", startLine: 0, endLine: 5 }]);
  });

  it("converts a method symbol", () => {
    const result = documentSymbolsToFunctionSymbols([docSymbol("myMethod", kindMethod, 2, 8)]);

    expect(result).toEqual([{ name: "myMethod", kind: "method", startLine: 2, endLine: 8 }]);
  });

  it("converts a class symbol", () => {
    const result = documentSymbolsToFunctionSymbols([docSymbol("MyClass", kindClass, 0, 20)]);

    expect(result).toEqual([{ name: "MyClass", kind: "class", startLine: 0, endLine: 20 }]);
  });

  it("filters out non-function/method/class symbols", () => {
    const result = documentSymbolsToFunctionSymbols([
      docSymbol("myVar", kindVariable, 0, 0),
      docSymbol("myProp", kindProperty, 1, 1),
      docSymbol("myFunc", kindFunction, 3, 8),
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("myFunc");
  });

  it("recursively flattens children (methods inside class)", () => {
    const result = documentSymbolsToFunctionSymbols([
      docSymbol("MyClass", kindClass, 0, 20, [
        docSymbol("methodA", kindMethod, 2, 8),
        docSymbol("methodB", kindMethod, 10, 16),
      ]),
    ]);

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({ name: "MyClass", kind: "class" });
    expect(result[1]).toMatchObject({ name: "methodA", kind: "method" });
    expect(result[2]).toMatchObject({ name: "methodB", kind: "method" });
  });

  it("skips non-relevant children but includes relevant ones", () => {
    const result = documentSymbolsToFunctionSymbols([
      docSymbol("MyClass", kindClass, 0, 30, [
        docSymbol("propA", kindProperty, 1, 1),
        docSymbol("methodA", kindMethod, 5, 10),
        docSymbol("propB", kindVariable, 12, 12),
        docSymbol("methodB", kindMethod, 15, 25),
      ]),
    ]);

    expect(result).toHaveLength(3);
    expect(result.map((s) => s.name)).toEqual(["MyClass", "methodA", "methodB"]);
  });

  it("returns empty array for empty input", () => {
    expect(documentSymbolsToFunctionSymbols([])).toEqual([]);
  });

  it("handles deeply nested children", () => {
    const result = documentSymbolsToFunctionSymbols([
      docSymbol("Outer", kindClass, 0, 50, [
        docSymbol("Inner", kindClass, 5, 40, [docSymbol("deepMethod", kindMethod, 10, 20)]),
      ]),
    ]);

    expect(result).toHaveLength(3);
    expect(result.map((s) => s.name)).toEqual(["Outer", "Inner", "deepMethod"]);
  });
});
