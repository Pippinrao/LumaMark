import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Vite dev watch isolation', () => {
  it('ignores E2E artifacts and Playwright results so report writes cannot reload the app', () => {
    const viteConfig = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');

    expect(viteConfig).toContain('**/artifacts/**');
    expect(viteConfig).toContain('**/test-results/**');
  });
});
