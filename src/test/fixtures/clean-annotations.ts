/**
 * Functions with correct JSDoc and line comment annotations.
 * Used as the baseline "happy path" fixture.
 */

/**
 * @invariant Shipping cost is never negative
 * @assumes Order has been validated
 * @edge-case Empty order returns 0
 * @edge-case Orders over $100 get free shipping
 */
function calculateShipping(order: { total: number; items: number }): number {
  if (order.items === 0) return 0;
  if (order.total > 100) return 0;
  return Math.max(0, order.items * 2.5);
}

// @security Requires valid auth token
// @ai-restriction Must not bypass authentication check
function getSecureData(token: string): string {
  if (!token) throw new Error("Unauthorized");
  return "secret-data";
}

/**
 * @ensures Returns a valid ISO 8601 date string
 * @oracle Must match Date.toISOString() format
 */
function formatDate(date: Date): string {
  return date.toISOString();
}

/**
 * @perf-critical Called on every keystroke — must complete in <5ms
 * @rationale Debouncing happens upstream, this function must be fast
 */
function highlightSyntax(text: string): string[] {
  return text.split("\n");
}

/**
 * @ai-verify Total items in merged cart equals sum of input carts
 * @sync-with src/api/cartService.ts
 */
function mergeCarts(a: string[], b: string[]): string[] {
  return [...a, ...b];
}
