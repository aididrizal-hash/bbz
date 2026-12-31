/* Baked by Zatil: trophies and portraits. Pure data, easy to extend.
 *
 * TROPHIES  goal + get: awarded by itself once get(c) reaches goal, and shown as a progress bar.
 *           Trophies without them are awarded from game.js at the right moment.
 *           `c` offers: life(k) all-time total, today(k) this shift, days, S (the save), perks,
 *           staff, machines(grade), kinds, and closed (true once the day's results are in).
 * CARDS     a portrait that belongs to a trophy, with a tiny permanent bonus. fx is any dish bonus
 *           used by the machines: tips, price, cook (faster), save (ingredients), fresh.
 */
export const STAR_PAY = { Easy: 1, Medium: 2, Hard: 5 };
const LIST = {
  Easy: [
    ['first', 'First Pour & Plate', 'Open the cafe on Day 1', 'heart', 1, (c) => c.days],
    ['palette', 'Pastel Palette', 'Serve a Beverage, a Baked item and a Food item in one day', 'tray', 3, (c) => Object.keys(c.today('cats') || {}).length],
    ['spotless', 'Spotless Terrazzo', 'Clear 15 dirty table sets', 'seal', 15, (c) => c.S.bused],
    ['perfect10', 'Perfect Start', 'Prepare 10 dishes without a mistake', 'check', 10, (c) => c.life('perfect')],
    ['combo5', 'Warming Up', 'Reach a combo of 5', 'bolt', 5, (c) => c.today('bestCombo')],
    ['tips100', 'Tip Jar', 'Earn RM 100 in tips altogether', 'heart', 100, (c) => c.life('tips')],
    ['guests50', 'Familiar Faces', 'Serve 50 guests altogether', 'flower', 50, (c) => c.life('served')],
    ['threestar', 'Three-Star Day', 'Earn all 3 closing stars in one day', 'star', 3, (c) => (c.closed ? 1 + c.today('clean') + c.today('hit') : 0)],
    ['days3', 'Regular Hours', 'Close the cafe 3 times', 'clock', 3, (c) => c.days],
    ['hire1', 'First Hire', 'Hire a worker', 'p60', 1, (c) => c.staff],
    ['perk1', 'Fast Learner', 'Unlock a worker perk', 'bolt', 1, (c) => c.perks],
    ['machine1', 'New Toy', 'Buy a cooking machine', 'gear', 1, (c) => c.machines(1)],
    ['tier2', 'Taste for More', 'Unlock Tier 2 dishes', 'tag', 2, (c) => c.S.tier],
    ['kinds15', 'Well Stocked', 'Open with 15 different dishes in stock', 'plate', 15, (c) => c.kinds],
    ['drinks50', 'Barista Basics', 'Serve 50 beverages', 'bean', 50, (c) => c.life('Beverages')],
    ['bakes50', 'Rising Dough', 'Serve 50 baked items', 'heart', 50, (c) => c.life('Baked')],
    ['food50', 'Hot Plates', 'Serve 50 food items', 'plate', 50, (c) => c.life('Food')],
  ],
  Medium: [
    ['rush', 'Blossom Rush', 'Serve 20 guests in one day with no walk-outs', 'flower'],
    ['soldout', 'Sold Out Sign', 'Sell out 5 menu items in one day', 'tag'],
    ['zero', 'Zero Waste Baker', 'Stock 10 or more different items and close with no spoilage', 'bean'],
    ['half', 'Half-Menu Curator', 'Serve 30 of the 60 items', 'clock', 30, (c) => Object.keys(c.S.served).length],
    ['portrait', 'Picture Perfect', 'Prepare 100 dishes without a mistake. Unlocks Zatil\'s portrait', 'heart', 100, (c) => c.life('perfect')],
    ['combo15', 'On a Roll', 'Reach a combo of 15', 'bolt', 15, (c) => c.today('bestCombo')],
    ['guests500', 'Local Favourite', 'Serve 500 guests altogether', 'flower', 500, (c) => c.life('served')],
    ['tips2000', 'Generous Crowd', 'Earn RM 2,000 in tips altogether', 'heart', 2000, (c) => c.life('tips')],
    ['goal7', 'Goal Getter', 'Reach the daily profit goal on 7 days', 'check', 7, (c) => c.life('hits')],
    ['clean5', 'Five Smiles', 'Close 5 days in a row with 8+ served and no walk-outs', 'seal', 5, (c) => c.life('bestStreak')],
    ['net2000', 'Big Day', 'Make RM 2,000 net profit in one day', 'tag', 2000, (c) => c.S.best],
    ['bus200', 'Sparkling Floor', 'Clear 200 dirty table sets', 'seal', 200, (c) => c.S.bused],
    ['team5', 'Full Crew', 'Hire all 5 workers. Unlocks Aidid\'s portrait', 'p118', 5, (c) => c.staff],
    ['perk5', 'Training Day', 'Unlock 5 worker perks', 'bolt', 5, (c) => c.perks],
    ['machine5', 'Gadget Lover', 'Own 5 different machines', 'gear', 5, (c) => c.machines(1)],
    ['epic3', 'Going Epic', 'Own 3 machines of Epic grade or better', 'gear', 3, (c) => c.machines(2)],
    ['tier3', 'Fine Taste', 'Unlock Tier 3 dishes', 'tag', 3, (c) => c.S.tier],
    ['mall', 'Moving Up', 'Unlock the Shopping Mall Cafe', 'star', 2, (c) => c.S.venues.length],
  ],
  Hard: [
    ['sixty', "Zatil's Signature 60", 'Serve all 60 items', 'heart', 60, (c) => Object.keys(c.S.served).length],
    ['dream', 'Dream Team Shift', 'Hire all 5 staff and serve 35+ guests in a single day. Unlocks the Aidid & Zatil portrait', 'bolt'],
    ['full', 'Full House Frenzy', 'Stock all 60 items at once and finish with RM 1,000+ net profit', 'flower'],
    ['combo25', 'Unbreakable', 'Reach a combo of 25', 'bolt', 25, (c) => c.today('bestCombo')],
    ['perfect1000', 'Masterclass', 'Prepare 1,000 dishes without a mistake', 'check', 1000, (c) => c.life('perfect')],
    ['guests2500', 'Talk of the Town', 'Serve 2,500 guests altogether', 'flower', 2500, (c) => c.life('served')],
    ['clean14', 'Flawless Fortnight', 'Close 14 days in a row with 8+ served and no walk-outs', 'seal', 14, (c) => c.life('bestStreak')],
    ['net4000', 'Best Day Ever', 'Make RM 4,000 net profit in one day', 'tag', 4000, (c) => c.S.best],
    ['days50', 'Fifty Mornings', 'Close the cafe 50 times', 'clock', 50, (c) => c.days],
    ['machine10', 'Dream Kitchen', 'Own all 10 machines', 'gear', 10, (c) => c.machines(1)],
    ['legend5', 'Legendary Kitchen', 'Own 5 Legendary machines', 'gear', 5, (c) => c.machines(3)],
    ['perk15', 'Star Academy', 'Unlock all 15 worker perks', 'star', 15, (c) => c.perks],
    ['bakery', 'Grand Reopening', 'Renovate to the Cafe-Bakery', 'plate', 1, (c) => c.S.level],
    ['luxury', 'Five-Star Dining', 'Renovate to the Luxury Restaurant', 'trophy', 2, (c) => c.S.level],
    ['venues4', 'Top of the World', 'Unlock every venue', 'star', 4, (c) => c.S.venues.length],
  ],
};
export const TROPHIES = Object.entries(LIST).flatMap(([tier, l]) => l.map(([id, name, text, icon, goal, get]) => ({ id, tier, name, text, icon, goal, get, stars: STAR_PAY[tier] })));

/* To add a portrait: save the file in assets, add a line here, and add the file to CORE in sw.js. */
export const CARDS = [
  { id: 'zatil', name: 'Zatil', img: './assets/zatil.jpg', focus: '50% 14%', trophy: 'portrait', perk: '+2% tips on every order', fx: 'tips', v: 0.02 },
  { id: 'aidid', name: 'Aidid', img: './assets/aidid.jpg', focus: '50% 22%', trophy: 'team5', perk: 'Every dish cooks 3% faster', fx: 'cook', v: 0.03 },
  { id: 'pair', name: 'Aidid & Zatil', img: './assets/aidid-zatil.jpg', focus: '50% 38%', trophy: 'dream', perk: '+1% selling price on every dish', fx: 'price', v: 0.01 },
];
