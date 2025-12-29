/**
 * Simple cache for monomers to avoid repeated database queries
 */

let monomersCache: any[] | null = null;

export function invalidateMonomersCache() {
  monomersCache = null;
  console.log('[MonomersCache] Cache invalidated');
}

export function getMonomersCache() {
  return monomersCache;
}

export function setMonomersCache(monomers: any[]) {
  monomersCache = monomers;
  console.log(`[MonomersCache] Cache updated with ${monomers.length} monomers`);
}
