/* Baked by Zatil: everything the player can unlock. Pure data, easy to rebalance.
 * Dish tiers themselves are set per dish in menuData.js (`tier: 1 | 2 | 3`). */

/* ---- Dish tiers ---- price is a multiplier on the menu price; stars is the unlock cost */
export const TIERS = [
  { n: 1, name: 'Tier 1', price: 1, stars: 0 },
  { n: 2, name: 'Tier 2', price: 1.3, stars: 3 },
  { n: 3, name: 'Tier 3', price: 1.9, stars: 5 },
];

/* ---- Worker perks ---- bought in order. Timed perks are tried once every PERK_EVERY seconds. */
export const PERK_COST = [2, 4, 6], PERK_EVERY = 20, PERK_TIME = 15;
const FASTER = ['Quick hands', '50% chance to work faster for 15 seconds'];
export const PERKS = {
  daniel: { role: 'Clears tables', fast: 1, list: [FASTER, ['Friendly wave', '35% chance to raise a table\'s tip by 30%'], ['Triple clear', '35% chance to clear 3 tables at once, counting any that empty within 10 seconds']] },
  haikal: { role: 'Serves dishes', fast: 3, list: [['Kind words', '50% chance to stop a table\'s waiting countdown for 5 seconds'], ['Recommendation', '35% chance to sell a table an extra dish or a higher-tier one'], FASTER] },
  anis: { role: 'Cooks Tier 1 dishes', fast: 1, list: [FASTER, ['Tier 2 cook', 'Can cook Tier 2 recipes'], ['Tier 3 cook', 'Can cook Tier 3 recipes']] },
  anggun: { role: 'Serves and clears tables', fast: 0, list: [['Sweet smile', '35% chance to raise a table\'s tip by 30%'], ['Combo protection', '50% chance a walk-out or a wrong ingredient does not break your combo'], ['Crowd puller', '50% chance to bring in extra guests, tried every 20 seconds']] },
  aidid: { role: 'Serves and clears tables', fast: 2, list: [['Machine mastery', '50% chance that drinks and machine dishes cook twice as fast for 15 seconds'], FASTER, ['Four-table sweep', '50% chance to clear 4 tables at once, counting any that empty within 10 seconds']] },
};

/* ---- Renovations ---- guests is a traffic multiplier, ovens is how many dishes cook at once,
 * kitchen speeds up Anis's preparation, wait adds seconds of guest patience */
export const LEVELS = [
  { name: 'Neighbourhood Cafe', cost: 0, tables: 7, guests: 1, ovens: 4, kitchen: 1, wait: 0, text: 'Where it all begins' },
  { name: 'Cafe-Bakery', cost: 45000, tables: 10, guests: 1.2, ovens: 6, kitchen: 1.4, wait: 8, text: 'A new wing with 3 more tables and a bread wall' },
  { name: 'Luxury Restaurant', cost: 90000, tables: 14, guests: 1.5, ovens: 8, kitchen: 2.2, wait: 18, text: 'Marble, gold, a piano and 4 outdoor tables on a terrace' },
];

/* ---- Venues ---- multipliers on guests, tips and prices */
export const VENUES = [
  { id: 'street', name: 'Street Cafe', stars: 0, guests: 1, tips: 1, price: 1, text: 'A friendly corner in town' },
  { id: 'mall', name: 'Shopping Mall Cafe', stars: 7, guests: 1.15, tips: 1, price: 1, text: '+15% guests' },
  { id: 'beach', name: 'Beachside Cafe', stars: 14, guests: 1.2, tips: 1.25, price: 1, text: '+20% guests, +25% tips' },
  { id: 'sky', name: 'Skyscraper Cafe', stars: 21, guests: 1.25, tips: 1.3, price: 1.15, text: '+25% guests, +30% tips, +15% prices' },
];

/* ---- Machines ---- fx: what it does to its dishes, v: strength for Rare, Epic, Legendary */
export const GRADES = [{ id: 'rare', name: 'Rare', color: '#3E8EF0' }, { id: 'epic', name: 'Epic', color: '#9A54E0' }, { id: 'legendary', name: 'Legendary', color: '#F58A1F' }];
export const MACHINES = [
  { id: 'coldbrew', name: 'Cold Brew Tower', fx: 'price', v: [0.1, 0.2, 0.35], cost: [450, 1600, 4800], items: ['iced-coffee', 'cold-brew', 'gula-melaka-latte', 'spanish-latte'] },
  { id: 'pourover', name: 'Pour-Over Coffee Station', fx: 'tips', v: [0.2, 0.4, 0.7], cost: [350, 1200, 3600], items: ['cappuccino', 'rose-latte', 'rose-tea', 'chamomile-tea', 'lavender-tea'] },
  { id: 'boba', name: 'Matcha & Boba Tea Station', fx: 'popular', v: [1, 2, 3], cost: [400, 1400, 4200], items: ['strawberry-matcha', 'hot-matcha', 'teh-tarik', 'masala-chai'] },
  { id: 'softserve', name: 'Soft-Serve Ice Cream Machine', fx: 'price', v: [0.12, 0.25, 0.4], cost: [600, 2100, 6200], items: ['fudge-brownie', 'berry-waffles', 'strawberry-shortcake', 'strawberry-milk'] },
  { id: 'crepe', name: 'Crepe Griddle', fx: 'cook', v: [0.25, 0.4, 0.6], cost: [350, 1200, 3600], items: ['souffle-pancakes', 'brioche-french-toast', 'mushroom-omelette', 'berry-waffles'] },
  { id: 'donut', name: 'Donut Fryer', fx: 'traffic', v: [0.06, 0.12, 0.2], cost: [700, 2500, 7500], items: ['sprinkle-donut', 'chocolate-eclair', 'cinnamon-roll', 'cake-pops'] },
  { id: 'bagel', name: 'Bagel Toaster', fx: 'save', v: [0.15, 0.3, 0.45], cost: [450, 1500, 4500], items: ['salmon-bagel', 'avocado-toast', 'eggs-benedict', 'chicken-burger'] },
  { id: 'juice', name: 'Fresh Juice Extractor', fx: 'wait', v: [6, 10, 15], cost: [350, 1200, 3600], items: ['mango-passion', 'blue-pea-lemonade', 'strawberry-milk'] },
  { id: 'cream', name: 'Whipped Cream & Topping Dispenser', fx: 'tips', v: [0.2, 0.4, 0.7], cost: [400, 1400, 4200], items: ['iced-chocolate', 'hot-chocolate', 'strawberry-cupcake', 'berry-tart', 'lemon-tart'] },
  { id: 'soda', name: 'Soda & Sparkling Water Fountain', fx: 'fresh', v: [0.4, 0.7, 1], cost: [300, 1000, 3000], items: ['sirap-bandung', 'lychee-rose-fizz', 'mango-passion', 'blue-pea-lemonade'] },
];
const pc = (v) => `${Math.round(v * 100)}%`;
export const FX_TEXT = {
  price: (v) => `+${pc(v)} selling price`, tips: (v) => `+${pc(v)} tips`, popular: (v) => `Ordered ${v + 1}× as often`, cook: (v) => `Cooks ${pc(v)} faster`,
  traffic: (v) => `+${pc(v)} guests while one of these is stocked`, save: (v) => `${pc(v)} chance to use no ingredients`, wait: (v) => `Tables wait ${v}s longer`, fresh: (v) => (v >= 1 ? 'Never spoils' : `${pc(v)} less spoilage`),
};
