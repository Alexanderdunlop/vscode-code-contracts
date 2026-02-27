import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAnnotations } from "../../parser/annotationParser";

const fixturesDir = resolve(__dirname, "../fixtures");

function readFixture(name: string): string {
  return readFileSync(resolve(fixturesDir, name), "utf-8");
}

describe("parseAnnotations", () => {
  describe("JSDoc annotations", () => {
    it("parses a single-line JSDoc annotation", () => {
      const text = "/** @invariant Must be positive */";
      const result = parseAnnotations(text);
      expect(result).toEqual([
        { tag: "invariant", body: "Must be positive", line: 0, commentStyle: "jsdoc" },
      ]);
    });

    it("parses a multi-line JSDoc block with multiple annotations", () => {
      const text = [
        "/**",
        " * @invariant Value is never negative",
        " * @assumes Input has been validated",
        " */",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        tag: "invariant",
        body: "Value is never negative",
        line: 1,
        commentStyle: "jsdoc",
      });
      expect(result[1]).toEqual({
        tag: "assumes",
        body: "Input has been validated",
        line: 2,
        commentStyle: "jsdoc",
      });
    });

    it("handles multi-line JSDoc body (continuation lines)", () => {
      const text = [
        "/**",
        " * @invariant Balance must always be non-negative",
        " *   even after concurrent withdrawals",
        " *   and fee deductions",
        " */",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0].tag).toBe("invariant");
      expect(result[0].body).toBe(
        "Balance must always be non-negative even after concurrent withdrawals and fee deductions",
      );
    });

    it("captures an annotation with an empty body", () => {
      const text = ["/**", " * @perf-critical", " */"].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        tag: "perf-critical",
        body: "",
        line: 1,
        commentStyle: "jsdoc",
      });
    });

    it("skips unknown tags in JSDoc", () => {
      const text = [
        "/**",
        " * @param x - some number",
        " * @returns the result",
        " * @invariant Must be positive",
        " */",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0].tag).toBe("invariant");
    });

    it("handles a JSDoc block with no known tags", () => {
      const text = [
        "/**",
        " * Standard JSDoc comment.",
        " * @param x - a number",
        " * @returns the square",
        " */",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(0);
    });
  });

  describe("line comment annotations", () => {
    it("parses a single line comment annotation", () => {
      const text = "// @security Requires auth token";
      const result = parseAnnotations(text);
      expect(result).toEqual([
        { tag: "security", body: "Requires auth token", line: 0, commentStyle: "line" },
      ]);
    });

    it("parses multiple line comment annotations", () => {
      const text = [
        "// @security Requires auth token",
        "// @ai-restriction Must not bypass authentication",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(2);
      expect(result[0].tag).toBe("security");
      expect(result[1].tag).toBe("ai-restriction");
    });

    it("skips unknown tags in line comments", () => {
      const text = ["// @todo Fix this later", "// @security Needs auth"].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0].tag).toBe("security");
    });

    it("captures a line comment annotation with empty body", () => {
      const text = "// @perf-critical";
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0].body).toBe("");
    });
  });

  describe("mixed annotations", () => {
    it("parses both JSDoc and line comment annotations in the same file", () => {
      const text = [
        "/**",
        " * @invariant Must be positive",
        " */",
        "function foo() {}",
        "",
        "// @security Requires auth",
        "function bar() {}",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ tag: "invariant", commentStyle: "jsdoc" });
      expect(result[1]).toMatchObject({ tag: "security", commentStyle: "line" });
    });
  });

  describe("edge cases", () => {
    it("returns empty array for text with no annotations", () => {
      const result = parseAnnotations("function foo() { return 1; }");
      expect(result).toEqual([]);
    });

    it("returns empty array for empty string", () => {
      const result = parseAnnotations("");
      expect(result).toEqual([]);
    });

    it("handles annotations with extra whitespace", () => {
      const text = "//   @security    Requires   auth   token  ";
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0].body).toBe("Requires   auth   token");
    });

    it("handles hyphenated tags", () => {
      const text = [
        "// @edge-case Empty input returns null",
        "// @ai-verify Output matches spec",
        "// @ai-restriction Must not modify input",
        "// @sync-with src/other.ts",
        "// @perf-critical Hot path",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(5);
      expect(result.map((a) => a.tag)).toEqual([
        "edge-case",
        "ai-verify",
        "ai-restriction",
        "sync-with",
        "perf-critical",
      ]);
    });

    it("tracks correct line numbers", () => {
      const text = [
        "",
        "",
        "// @invariant First annotation on line 2",
        "",
        "/**",
        " * @security Second annotation on line 5",
        " */",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(2);
      expect(result[0].line).toBe(2);
      expect(result[1].line).toBe(5);
    });

    it("does not parse annotations inside string literals", () => {
      // Line comment syntax inside a string won't match as a comment
      const text = 'const msg = "// @invariant fake annotation";';
      const result = parseAnnotations(text);
      expect(result).toEqual([]);
    });

    it("handles JSDoc block with annotation on opening line", () => {
      const text = "/** @ensures Returns non-null */";
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        tag: "ensures",
        body: "Returns non-null",
        line: 0,
        commentStyle: "jsdoc",
      });
    });

    it("handles a tag on the JSDoc closing line", () => {
      const text = ["/**", " * @invariant Must be positive", " * @security Requires auth */"].join(
        "\n",
      );
      const result = parseAnnotations(text);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ tag: "invariant", body: "Must be positive" });
      expect(result[1]).toMatchObject({ tag: "security", body: "Requires auth", line: 2 });
    });

    it("handles continuation text on the JSDoc closing line", () => {
      const text = [
        "/**",
        " * @invariant Must be positive",
        " * even after all operations */",
      ].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(1);
      expect(result[0].body).toBe("Must be positive even after all operations");
    });

    it("handles non-annotation content on the JSDoc closing line", () => {
      const text = ["/**", " * Just a regular comment", " * with a closing line */"].join("\n");
      const result = parseAnnotations(text);
      expect(result).toHaveLength(0);
    });

    it("continuation line does not create annotation on its own", () => {
      const text = ["/**", " * Just some documentation.", " * Nothing to see here.", " */"].join(
        "\n",
      );
      const result = parseAnnotations(text);
      expect(result).toHaveLength(0);
    });
  });

  describe("fixture: clean-annotations.ts", () => {
    it("extracts all annotations from clean fixture", () => {
      const text = readFixture("clean-annotations.ts");
      const result = parseAnnotations(text);

      const tags = result.map((a) => a.tag);
      expect(tags).toEqual([
        "invariant",
        "assumes",
        "edge-case",
        "edge-case",
        "security",
        "ai-restriction",
        "ensures",
        "oracle",
        "perf-critical",
        "rationale",
        "ai-verify",
        "sync-with",
      ]);
    });

    it("captures correct bodies from clean fixture", () => {
      const text = readFixture("clean-annotations.ts");
      const result = parseAnnotations(text);

      expect(result[0].body).toBe("Shipping cost is never negative");
      expect(result[1].body).toBe("Order has been validated");
      expect(result[2].body).toBe("Empty order returns 0");
      expect(result[3].body).toBe("Orders over $100 get free shipping");
    });

    it("identifies correct comment styles in clean fixture", () => {
      const text = readFixture("clean-annotations.ts");
      const result = parseAnnotations(text);

      // First 4 are JSDoc (@invariant, @assumes, @edge-case x2)
      for (const a of result.slice(0, 4)) {
        expect(a.commentStyle).toBe("jsdoc");
      }
      // Next 2 are line comments (@security, @ai-restriction)
      expect(result[4].commentStyle).toBe("line");
      expect(result[5].commentStyle).toBe("line");
    });
  });

  describe("fixture: inline-annotations.ts", () => {
    it("parses inline annotations (placement is matcher's concern)", () => {
      const text = readFixture("inline-annotations.ts");
      const result = parseAnnotations(text);

      expect(result).toHaveLength(4);
      expect(result.map((a) => a.tag)).toEqual([
        "security",
        "invariant",
        "edge-case",
        "perf-critical",
      ]);
      // All are line comments inside function bodies
      for (const a of result) {
        expect(a.commentStyle).toBe("line");
      }
    });
  });

  describe("fixture: vague-annotations.ts", () => {
    it("parses annotations with short bodies", () => {
      const text = readFixture("vague-annotations.ts");
      const result = parseAnnotations(text);

      expect(result).toHaveLength(5);
      expect(result.map((a) => ({ tag: a.tag, body: a.body }))).toEqual([
        { tag: "invariant", body: "positive" },
        { tag: "assumes", body: "valid" },
        { tag: "security", body: "auth" },
        { tag: "edge-case", body: "zero" },
        { tag: "ensures", body: "ok" },
      ]);
    });
  });

  describe("fixture: orphaned-annotations.ts", () => {
    it("parses orphaned annotations (classification is matcher's concern)", () => {
      const text = readFixture("orphaned-annotations.ts");
      const result = parseAnnotations(text);

      expect(result).toHaveLength(4);
      expect(result.map((a) => a.tag)).toEqual(["invariant", "security", "assumes", "ensures"]);
    });

    it("still parses the nearby annotation", () => {
      const text = readFixture("orphaned-annotations.ts");
      const result = parseAnnotations(text);

      expect(result).toHaveLength(4);
      expect(result[3].tag).toBe("ensures");
      expect(result[3].body).toBe("Returns a non-empty string");
    });
  });

  describe("fixture: no-annotations.ts", () => {
    it("returns empty array for file with no annotations", () => {
      const text = readFixture("no-annotations.ts");
      const result = parseAnnotations(text);
      expect(result).toEqual([]);
    });
  });
});
