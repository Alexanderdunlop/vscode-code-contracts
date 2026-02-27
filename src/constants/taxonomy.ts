/**
 * Annotation taxonomy — single source of truth for all annotation tags.
 *
 * Every provider and generator reads from this module.
 * Changes here ripple through the entire extension.
 */

export enum TagCategory {
  Safety = "Safety",
  Contract = "Contract",
  Context = "Context",
  Ai = "AI",
  Testing = "Testing",
  Performance = "Performance",
}

export interface TagDefinition {
  tag: string;
  category: TagCategory;
  color: string;
  description: string;
}

export interface CategoryDefinition {
  label: string;
  color: string;
}

/** Priority order: lower index = higher priority. Used for gutter icon tiebreaking. */
const CATEGORY_PRIORITY: readonly TagCategory[] = [
  TagCategory.Safety,
  TagCategory.Ai,
  TagCategory.Contract,
  TagCategory.Performance,
  TagCategory.Context,
  TagCategory.Testing,
];

const CATEGORIES: ReadonlyMap<TagCategory, CategoryDefinition> = new Map([
  [TagCategory.Safety, { label: "Safety", color: "#e55" }],
  [TagCategory.Contract, { label: "Contract", color: "#4a4" }],
  [TagCategory.Context, { label: "Context", color: "#ea2" }],
  [TagCategory.Ai, { label: "AI", color: "#48f" }],
  [TagCategory.Testing, { label: "Testing", color: "#4a4" }],
  [TagCategory.Performance, { label: "Performance", color: "#ec0" }],
]);

const TAGS: ReadonlyMap<string, TagDefinition> = new Map([
  [
    "invariant",
    {
      tag: "invariant",
      category: TagCategory.Safety,
      color: "#e55",
      description: "Condition that must always hold",
    },
  ],
  [
    "security",
    {
      tag: "security",
      category: TagCategory.Safety,
      color: "#e55",
      description: "Security constraint or requirement",
    },
  ],
  [
    "ensures",
    {
      tag: "ensures",
      category: TagCategory.Contract,
      color: "#4a4",
      description: "Postcondition — what the function guarantees",
    },
  ],
  [
    "assumes",
    {
      tag: "assumes",
      category: TagCategory.Contract,
      color: "#4a4",
      description: "Precondition — what the function requires",
    },
  ],
  [
    "rationale",
    {
      tag: "rationale",
      category: TagCategory.Context,
      color: "#ea2",
      description: "Why this code exists or was written this way",
    },
  ],
  [
    "sync-with",
    {
      tag: "sync-with",
      category: TagCategory.Context,
      color: "#ea2",
      description: "References another location that must stay in sync",
    },
  ],
  [
    "ai-verify",
    {
      tag: "ai-verify",
      category: TagCategory.Ai,
      color: "#48f",
      description: "Property an AI agent should verify",
    },
  ],
  [
    "ai-restriction",
    {
      tag: "ai-restriction",
      category: TagCategory.Ai,
      color: "#48f",
      description: "Constraint an AI agent must not violate",
    },
  ],
  [
    "edge-case",
    {
      tag: "edge-case",
      category: TagCategory.Testing,
      color: "#4a4",
      description: "Specific edge case to test",
    },
  ],
  [
    "oracle",
    {
      tag: "oracle",
      category: TagCategory.Testing,
      color: "#4a4",
      description: "Reference implementation or expected behavior source",
    },
  ],
  [
    "perf-critical",
    {
      tag: "perf-critical",
      category: TagCategory.Performance,
      color: "#ec0",
      description: "Performance-sensitive code, avoid regressions",
    },
  ],
]);

export function getTagDefinition(tag: string): TagDefinition | undefined {
  return TAGS.get(tag);
}

export function getCategoryColor(category: TagCategory): string {
  const def = CATEGORIES.get(category);
  if (!def) {
    return "#888";
  }
  return def.color;
}

export function getCategoryPriority(category: TagCategory): number {
  const index = CATEGORY_PRIORITY.indexOf(category);
  return index === -1 ? CATEGORY_PRIORITY.length : index;
}

export function isKnownTag(tag: string): boolean {
  return TAGS.has(tag);
}

export function getAllTags(): ReadonlyMap<string, TagDefinition> {
  return TAGS;
}

export function getAllCategories(): ReadonlyMap<TagCategory, CategoryDefinition> {
  return CATEGORIES;
}

export function getCategoryPriorityOrder(): readonly TagCategory[] {
  return CATEGORY_PRIORITY;
}
