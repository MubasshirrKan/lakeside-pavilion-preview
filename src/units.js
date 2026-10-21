// Per-property unit routes for the investment platform (B2). Each `?unit=`
// value maps to a starting view and focus; interiors reuse the furnished room
// studies and the pool deck tour from B1. See docs/viewer-api.md.

export const UNITS = {
  overview:   { kind: 'view', target: 'hero',       label: 'Overview',            caption: ['THE WATERFRONT', 'A new perspective.', 'Twin towers. One lakeside destination.'] },
  suite:      { kind: 'interior', target: 'guestroom', label: 'Hotel suite',       caption: ['HOTEL TOWER · GUEST FLOOR', 'A room with a view.', 'Hotel guest room module with lake-facing glazing.'] },
  apartment:  { kind: 'interior', target: 'apartment', label: 'Serviced apartment', caption: ['TOWER A · SERVICED APARTMENT', 'Serviced apartment.', 'Concept interior: guest-room module extended with a living and kitchenette bay.'] },
  retail:     { kind: 'interior', target: 'retail',    label: 'Retail unit',       caption: ['GROUND FLOOR · RETAIL PODIUM', 'Ground-floor shopfront.', 'White-framed podium shopfront on the lake plaza.'] },
  restaurant: { kind: 'interior', target: 'restaurant', label: 'Restaurant',       caption: ['FIRST FLOOR', 'A table by the water.', 'Lake-view restaurant on the first podium level.'] },
  gym:        { kind: 'interior', target: 'gym',       label: 'Gym',               caption: ['TOP PODIUM FLOOR', 'The lake-view gym.', 'Treadmills and studio facing the lake.'] },
  pool:       { kind: 'pools', target: 'pools',        label: 'Pool deck',         caption: ['PODIUM ROOF', 'The central pools.', 'Two pool gardens joined by the middle walkway.'] },
  lobby:      { kind: 'interior', target: 'lobby',     label: 'Hotel lobby',       caption: ['GROUND FLOOR', 'Welcome to the pavilion.', 'Reception, lounge and lift lobby serving both towers.'] },
  conference: { kind: 'interior', target: 'conference', label: 'Conference suite', caption: ['FIRST FLOOR · CONFERENCE SUITE', 'Boardroom on the lake.', 'Flexible event suite with divisible boardroom, per presentation slide 7.'] },
};

export const UNIT_NAMES = Object.keys(UNITS);

/** Normalise a requested unit name; unknown values fall back to `overview`. */
export function resolveUnit(name) {
  if (typeof name !== 'string') return 'overview';
  const key = name.trim().toLowerCase();
  if (UNITS[key]) return key;
  // Friendly aliases used by the platform's seed data and older links.
  const alias = { guestroom: 'suite', room: 'suite', hotel: 'suite', shop: 'retail', shopfront: 'retail', pools: 'pool', pooldeck: 'pool', 'pool-deck': 'pool', dining: 'restaurant', fitness: 'gym', meeting: 'conference', boardroom: 'conference', events: 'conference', flat: 'apartment', serviced: 'apartment', exterior: 'overview', hero: 'overview' };
  return alias[key] || 'overview';
}
