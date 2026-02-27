/**
 * Functions with very short annotation bodies (<10 chars).
 * These should trigger vague-body diagnostics (in Phase 6).
 */

/**
 * @invariant positive
 * @assumes valid
 */
function add(a: number, b: number): number {
  return a + b;
}

// @security auth
function restricted(): void {
  // no-op
}

/**
 * @edge-case zero
 * @ensures ok
 */
function divide(a: number, b: number): number {
  return a / b;
}
