/**
 * Annotations that are far from any function.
 * These should be classified as orphaned by the symbol matcher (Phase 3).
 */

// @invariant This annotation is far from any function

// @security This is also orphaned — no function nearby

const MAGIC_NUMBER = 42;
const ANOTHER_CONSTANT = "hello";

/**
 * @assumes Input has been sanitized
 */

// A bunch of blank lines separate the annotation from the function below




function distantFunction(): void {
  // no-op
}

/**
 * @ensures Returns a non-empty string
 */
function nearbyFunction(): string {
  return "hello";
}
