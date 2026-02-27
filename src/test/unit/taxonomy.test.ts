import { describe, expect, it } from "vitest";
import {
  TagCategory,
  getAllCategories,
  getAllTags,
  getCategoryColor,
  getCategoryPriority,
  getCategoryPriorityOrder,
  getTagDefinition,
  isKnownTag,
} from "../../constants/taxonomy";

describe("taxonomy", () => {
  const allTags = getAllTags();

  describe("tag definitions", () => {
    it("defines exactly 11 tags", () => {
      expect(allTags.size).toBe(11);
    });

    it("has no duplicate tags", () => {
      const tagNames = [...allTags.keys()];
      const unique = new Set(tagNames);
      expect(unique.size).toBe(tagNames.length);
    });

    it("every tag has a non-empty description", () => {
      for (const [name, def] of allTags) {
        expect(def.description.length, `${name} should have a description`).toBeGreaterThan(0);
      }
    });

    it("every tag's key matches its tag field", () => {
      for (const [key, def] of allTags) {
        expect(def.tag).toBe(key);
      }
    });

    const expectedTags: Array<{
      tag: string;
      category: TagCategory;
      color: string;
    }> = [
      { tag: "invariant", category: TagCategory.Safety, color: "#e55" },
      { tag: "security", category: TagCategory.Safety, color: "#e55" },
      { tag: "ensures", category: TagCategory.Contract, color: "#4a4" },
      { tag: "assumes", category: TagCategory.Contract, color: "#4a4" },
      { tag: "rationale", category: TagCategory.Context, color: "#ea2" },
      { tag: "sync-with", category: TagCategory.Context, color: "#ea2" },
      { tag: "ai-verify", category: TagCategory.Ai, color: "#48f" },
      { tag: "ai-restriction", category: TagCategory.Ai, color: "#48f" },
      { tag: "edge-case", category: TagCategory.Testing, color: "#4a4" },
      { tag: "oracle", category: TagCategory.Testing, color: "#4a4" },
      { tag: "perf-critical", category: TagCategory.Performance, color: "#ec0" },
    ];

    for (const expected of expectedTags) {
      it(`defines @${expected.tag} with category ${expected.category} and color ${expected.color}`, () => {
        const def = getTagDefinition(expected.tag);
        expect(def).toBeDefined();
        expect(def?.category).toBe(expected.category);
        expect(def?.color).toBe(expected.color);
      });
    }
  });

  describe("getTagDefinition", () => {
    it("returns the definition for a known tag", () => {
      const def = getTagDefinition("invariant");
      expect(def).toBeDefined();
      expect(def?.tag).toBe("invariant");
      expect(def?.category).toBe(TagCategory.Safety);
    });

    it("returns undefined for an unknown tag", () => {
      expect(getTagDefinition("unknown-tag")).toBeUndefined();
    });

    it("returns undefined for an empty string", () => {
      expect(getTagDefinition("")).toBeUndefined();
    });
  });

  describe("isKnownTag", () => {
    it("returns true for all defined tags", () => {
      for (const tag of allTags.keys()) {
        expect(isKnownTag(tag), `${tag} should be known`).toBe(true);
      }
    });

    it("returns false for unknown tags", () => {
      expect(isKnownTag("unknown")).toBe(false);
      expect(isKnownTag("")).toBe(false);
      expect(isKnownTag("param")).toBe(false);
      expect(isKnownTag("returns")).toBe(false);
    });
  });

  describe("getCategoryColor", () => {
    it("returns the correct color for each category", () => {
      expect(getCategoryColor(TagCategory.Safety)).toBe("#e55");
      expect(getCategoryColor(TagCategory.Contract)).toBe("#4a4");
      expect(getCategoryColor(TagCategory.Context)).toBe("#ea2");
      expect(getCategoryColor(TagCategory.Ai)).toBe("#48f");
      expect(getCategoryColor(TagCategory.Testing)).toBe("#4a4");
      expect(getCategoryColor(TagCategory.Performance)).toBe("#ec0");
    });

    it("returns fallback color for an unknown category", () => {
      expect(getCategoryColor("Unknown" as TagCategory)).toBe("#888");
    });
  });

  describe("getCategoryPriority", () => {
    it("Safety has the highest priority (0)", () => {
      expect(getCategoryPriority(TagCategory.Safety)).toBe(0);
    });

    it("Testing has the lowest priority (5)", () => {
      expect(getCategoryPriority(TagCategory.Testing)).toBe(5);
    });

    it("returns length as fallback priority for an unknown category", () => {
      expect(getCategoryPriority("Unknown" as TagCategory)).toBe(6);
    });

    it("follows the correct priority order: Safety > AI > Contract > Performance > Context > Testing", () => {
      const priorities = [
        getCategoryPriority(TagCategory.Safety),
        getCategoryPriority(TagCategory.Ai),
        getCategoryPriority(TagCategory.Contract),
        getCategoryPriority(TagCategory.Performance),
        getCategoryPriority(TagCategory.Context),
        getCategoryPriority(TagCategory.Testing),
      ];
      for (let i = 0; i < priorities.length - 1; i++) {
        expect(priorities[i]).toBeLessThan(priorities[i + 1]);
      }
    });
  });

  describe("categories", () => {
    const allCategories = getAllCategories();

    it("defines exactly 6 categories", () => {
      expect(allCategories.size).toBe(6);
    });

    it("every tag references a valid category", () => {
      for (const [, def] of allTags) {
        expect(
          allCategories.has(def.category),
          `${def.category} should be a defined category`,
        ).toBe(true);
      }
    });

    it("every tag color matches its category color", () => {
      for (const [, def] of allTags) {
        expect(def.color).toBe(getCategoryColor(def.category));
      }
    });
  });

  describe("getCategoryPriorityOrder", () => {
    it("returns all 6 categories", () => {
      expect(getCategoryPriorityOrder()).toHaveLength(6);
    });

    it("contains every category exactly once", () => {
      const order = getCategoryPriorityOrder();
      const unique = new Set(order);
      expect(unique.size).toBe(order.length);
      for (const category of Object.values(TagCategory)) {
        expect(unique.has(category), `${category} should be in priority order`).toBe(true);
      }
    });
  });
});
