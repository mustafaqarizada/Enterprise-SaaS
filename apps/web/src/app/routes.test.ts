import { describe, expect, it } from 'vitest';
import { PAGE_PATHS, pageFromPath } from './routes';

describe('routes', () => {
  it('maps every page path back to its page', () => {
    for (const [page, path] of Object.entries(PAGE_PATHS)) {
      expect(pageFromPath(path)).toBe(page);
    }
  });

  it('has unique paths', () => {
    const paths = Object.values(PAGE_PATHS);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('ignores trailing slashes', () => {
    expect(pageFromPath('/users/')).toBe('users');
    expect(pageFromPath('/')).toBe('dashboard');
  });

  it('returns undefined for unknown URLs', () => {
    expect(pageFromPath('/nope')).toBeUndefined();
  });
});
