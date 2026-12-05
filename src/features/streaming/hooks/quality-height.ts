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
