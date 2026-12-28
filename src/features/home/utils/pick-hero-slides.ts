import type { HomeRail, HomeRailItem } from '@live-show/api-contracts';

// The hero shows the most "now" things the server sent: these rails in the
// order the server returned them. A live rail may hold a single event, so the
// next ones complete the carousel.
const HERO_RAIL_KEYS = ['curated:live', 'curated:today', 'curated:weekend', 'recommended'];
const MAX_SLIDES = 5;

export function pickHeroSlides(rails: HomeRail[]): HomeRailItem[] {
  const preferred = rails
    .filter((r) => HERO_RAIL_KEYS.includes(r.key))
    .flatMap((r) => r.items);
  if (preferred.length > 0) return preferred.slice(0, MAX_SLIDES);
  // A whitelist alone leaves the page with no hero whenever none of those four
  // rails exist — a catalogue with nothing live or upcoming (the `catalog:all`
  // fallback), or one that only planned category rails. Any show beats a home
  // that starts at a bare carousel, and the hero degrades on its own: a show
  // that is not live links to its page instead of the player.
  const rail = rails.find((r) => r.kind === 'events' && r.items.length > 0);
  return rail ? rail.items.slice(0, MAX_SLIDES) : [];
}
