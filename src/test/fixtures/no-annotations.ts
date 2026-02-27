/**
 * Plain code with no annotations.
 * Parser should return an empty array.
 */

/** Standard JSDoc — no annotation tags. */
function greet(name: string): string {
  return `Hello, ${name}!`;
}

// Regular comment — not an annotation
function add(a: number, b: number): number {
  return a + b;
}

/**
 * Another regular JSDoc block.
 * @param x - some number
 * @returns the square
 */
function square(x: number): number {
  return x * x;
}

// TODO: add more functions later
const PI = 3.14159;
