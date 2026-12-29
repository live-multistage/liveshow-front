// The viewer's quality choice is a target HEIGHT, not a level index: cameras
// can expose different rungs (1080/720/480/360 vs 1080/480/360), so the same
// index means different renditions per panel. Each panel resolves the target
// against its own ladder.
export function levelIndexForHeight(levels: { height: number }[], targetHeight: number): number {
  if (levels.length === 0) return -1;
  let best = -1;
  let lowest = 0;
  levels.forEach((l, i) => {
    if (l.height < levels[lowest].height) lowest = i;
    if (l.height <= targetHeight && (best === -1 || l.height > levels[best].height)) best = i;
  });
  return best === -1 ? lowest : best;
}

// A panel smaller than the stage only needs the smallest rung that still covers
// its height. Never above what the viewer picked. A camera with a single rung
// (idle, passthrough only) has no choice.
// ponytail: CSS pixels, not device pixels; retina would pull 1080p into every tile.
export function levelIndexForTile(
  levels: { height: number }[],
  tileHeight: number,
  selectedHeight: number | null,
): number {
  const covering = levels.map((l) => l.height).filter((height) => height >= tileHeight);
  const wanted = covering.length > 0 ? Math.min(...covering) : Infinity;
  return levelIndexForHeight(levels, Math.min(wanted, selectedHeight ?? Infinity));
}
