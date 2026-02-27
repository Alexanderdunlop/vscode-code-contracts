/**
 * Functions with annotations placed inside the function body.
 * These should still be parsed — placement is the matcher's concern, not the parser's.
 */

function processPayment(amount: number): boolean {
  // @security Must validate amount before processing
  if (amount <= 0) return false;

  // @invariant Payment amount must match invoice total
  const result = charge(amount);
  return result;
}

function transformData(input: unknown[]): string[] {
  const output: string[] = [];
  for (const item of input) {
    // @edge-case Null items should be skipped, not throw
    if (item === null) continue;
    output.push(String(item));
  }
  // @perf-critical Avoid quadratic behavior on large arrays
  return output;
}

function charge(_amount: number): boolean {
  return true;
}
