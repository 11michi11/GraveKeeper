import { describe, expect, it } from 'vitest';

describe('environment smoke test', () => {
  it('runs Vitest with TypeScript cleanly', () => {
    expect(1 + 1).toBe(2);
  });
});
