/* Baked by Zatil: menu catalogue (60 items: 20 Beverages, 20 Baked, 20 Food)
 *
 * id             unique key (used in save files, so avoid renaming)
 * tier           1, 2 or 3; higher tiers sell for more and must be unlocked (see upgrades.js)
 * category       'Beverages' | 'Baked' | 'Food'
 * plateColor     tableware colour for the category
 * prepTime       cooking time in seconds once the ingredients are in
 * ingredients    what the player must combine: 2 (easy), 3 (medium) or 4 (hard)
 * ingredientCost cost per portion
 * sellPrice      menu price per portion
 * spoilageRate   share of unsold units that spoil at closing (0 to 1)
 * art            [shape, ...colours] used by game.js to build the 3D dish
 */
export const CURRENCY = 'RM'; // change to '$' to switch the whole game

export const PLATE = {
  Beverages: '#F9A8C9', // translucent cups with pink straws, pastel mugs
  Baked: '#AFA8C8',     // slate lilac plates
  Food: '#9FD3F2',      // pastel sky-blue plates
};

export const CATEGORIES = [
  { id: 'Beverages', station: 'Espresso & Matcha Bar' },
  { id: 'Baked', station: 'Pastry Oven' },
  { id: 'Food', station: 'Brunch Kitchen' },
];

const B = PLATE.Beverages, K = PLATE.Baked, F = PLATE.Food;

export const MENU = [
  /* ---------- 20 Beverages ---------- */
  { id: 'strawberry-matcha', name: 'Strawberry Matcha Latte', tier: 3, category: 'Beverages', plateColor: B, prepTime: 3.5, ingredientCost: 3.6, sellPrice: 13.9, spoilageRate: 0.30, ingredients: ['matcha', 'milk', 'strawberry', 'ice'], art: ['iced', '#F0708F', '#FFF3EA', '#8DB867', 'berry'] },
  { id: 'iced-coffee', name: 'Iced Kopi Susu', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.4, ingredientCost: 2.0, sellPrice: 8.9, spoilageRate: 0.20, ingredients: ['espresso', 'condensed'], art: ['iced', '#F3DEC6', '#B98256', '#6B3F28', 'none'] },
  { id: 'gula-melaka-latte', name: 'Gula Melaka Latte', tier: 2, category: 'Beverages', plateColor: B, prepTime: 2.8, ingredientCost: 2.8, sellPrice: 11.9, spoilageRate: 0.25, ingredients: ['espresso', 'milk', 'palmsugar'], art: ['iced', '#5A2F17', '#F6E3CC', '#A46A3E', 'none'] },
  { id: 'spanish-latte', name: 'Iced Spanish Latte', tier: 3, category: 'Beverages', plateColor: B, prepTime: 2.8, ingredientCost: 2.9, sellPrice: 12.5, spoilageRate: 0.25, ingredients: ['espresso', 'milk', 'condensed'], art: ['iced', '#FFF1DC', '#E2BC93', '#8A5634', 'foam'] },
  { id: 'cold-brew', name: 'Blossom Cold Brew', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.2, ingredientCost: 2.2, sellPrice: 10.9, spoilageRate: 0.12, ingredients: ['espresso', 'ice'], art: ['iced', '#3A1F16', '#4A281B', '#5F3524', 'flower'] },
  { id: 'teh-tarik', name: 'Iced Teh Tarik', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.2, ingredientCost: 1.6, sellPrice: 6.9, spoilageRate: 0.20, ingredients: ['tea', 'condensed'], art: ['iced', '#C97B45', '#D48C55', '#E8B384', 'foam'] },
  { id: 'sirap-bandung', name: 'Rose Sirap Bandung', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.0, ingredientCost: 1.5, sellPrice: 6.9, spoilageRate: 0.20, ingredients: ['rosesyrup', 'milk'], art: ['iced', '#F05A8C', '#F78DB0', '#FFC3D6', 'flower'] },
  { id: 'iced-chocolate', name: 'Iced Belgian Chocolate', tier: 3, category: 'Beverages', plateColor: B, prepTime: 2.8, ingredientCost: 3.1, sellPrice: 12.9, spoilageRate: 0.22, ingredients: ['chocolate', 'milk', 'cream'], art: ['iced', '#4B2618', '#7A4730', '#A2694A', 'cream'] },
  { id: 'strawberry-milk', name: 'Fresh Strawberry Milk', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.4, ingredientCost: 2.9, sellPrice: 11.5, spoilageRate: 0.35, ingredients: ['strawberry', 'milk'], art: ['iced', '#E9446A', '#FFB3C6', '#FFF0F2', 'berry'] },
  { id: 'mango-passion', name: 'Mango Passion Cooler', tier: 2, category: 'Beverages', plateColor: B, prepTime: 2.4, ingredientCost: 2.6, sellPrice: 10.9, spoilageRate: 0.28, ingredients: ['mango', 'passionfruit', 'soda'], art: ['iced', '#F39A1E', '#FFC043', '#FFE08A', 'mint'] },
  { id: 'blue-pea-lemonade', name: 'Blue Pea Lemonade', tier: 2, category: 'Beverages', plateColor: B, prepTime: 2.4, ingredientCost: 2.0, sellPrice: 9.9, spoilageRate: 0.18, ingredients: ['bluepea', 'lemon', 'soda'], art: ['iced', '#F7E27A', '#9C8BE0', '#4C5BD0', 'lemon'] },
  { id: 'lychee-rose-fizz', name: 'Lychee Rose Fizz', tier: 2, category: 'Beverages', plateColor: B, prepTime: 2.4, ingredientCost: 2.4, sellPrice: 10.9, spoilageRate: 0.18, ingredients: ['lychee', 'rosesyrup', 'soda'], art: ['iced', '#FFC1D3', '#FFDCE6', '#FFF2F5', 'flower'] },
  { id: 'cappuccino', name: 'Classic Cappuccino', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.6, ingredientCost: 2.3, sellPrice: 10.5, spoilageRate: 0.10, ingredients: ['espresso', 'milk'], art: ['mug', '#FFC9DA', '#B97A4E', '#FFF6EA'] },
  { id: 'rose-latte', name: 'Rose Petal Latte', tier: 3, category: 'Beverages', plateColor: B, prepTime: 3.0, ingredientCost: 2.9, sellPrice: 12.5, spoilageRate: 0.14, ingredients: ['espresso', 'milk', 'rosesyrup'], art: ['mug', '#FFF2E6', '#DDA58C', '#F990B4'] },
  { id: 'hot-matcha', name: 'Uji Matcha Latte', tier: 1, category: 'Beverages', plateColor: B, prepTime: 3.2, ingredientCost: 3.3, sellPrice: 12.9, spoilageRate: 0.12, ingredients: ['matcha', 'milk'], art: ['mug', '#CFE8C8', '#8FB968', '#F6FBE8'] },
  { id: 'hot-chocolate', name: 'Marshmallow Hot Chocolate', tier: 2, category: 'Beverages', plateColor: B, prepTime: 2.8, ingredientCost: 2.8, sellPrice: 11.9, spoilageRate: 0.12, ingredients: ['chocolate', 'milk', 'marshmallow'], art: ['mug', '#CDE5F6', '#6A3A24', '#FFFFFF', 'marsh'] },
  { id: 'masala-chai', name: 'Masala Chai', tier: 2, category: 'Beverages', plateColor: B, prepTime: 2.6, ingredientCost: 1.9, sellPrice: 8.9, spoilageRate: 0.12, ingredients: ['tea', 'milk', 'spices'], art: ['mug', '#F8D9A8', '#C48850', '#F2DDBD'] },
  { id: 'rose-tea', name: 'Persian Rose Tea', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.0, ingredientCost: 1.6, sellPrice: 8.5, spoilageRate: 0.06, ingredients: ['petals', 'honey'], art: ['tea', '#E8788F', '#FF8FB5'] },
  { id: 'chamomile-tea', name: 'Honey Chamomile Tea', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.0, ingredientCost: 1.6, sellPrice: 8.5, spoilageRate: 0.06, ingredients: ['chamomile', 'honey'], art: ['tea', '#EDBE4F', '#FFFFFF'] },
  { id: 'lavender-tea', name: 'Lavender Earl Grey', tier: 1, category: 'Beverages', plateColor: B, prepTime: 2.0, ingredientCost: 1.7, sellPrice: 8.9, spoilageRate: 0.06, ingredients: ['tea', 'lavender'], art: ['tea', '#B8713A', '#A78BDB'] },

  /* ---------- 20 Baked ---------- */
  { id: 'butter-croissant', name: 'Butter Croissant', tier: 1, category: 'Baked', plateColor: K, prepTime: 4.0, ingredientCost: 2.2, sellPrice: 8.5, spoilageRate: 0.45, ingredients: ['flour', 'butter'], art: ['croissant', '#E0A052', '#C67F35'] },
  { id: 'almond-croissant', name: 'Almond Croissant', tier: 2, category: 'Baked', plateColor: K, prepTime: 4.4, ingredientCost: 3.0, sellPrice: 11.5, spoilageRate: 0.45, ingredients: ['flour', 'butter', 'almond'], art: ['croissant', '#D9984B', '#B97431', '#FFF1D9'] },
  { id: 'pain-au-chocolat', name: 'Pain au Chocolat', tier: 2, category: 'Baked', plateColor: K, prepTime: 4.2, ingredientCost: 2.8, sellPrice: 10.5, spoilageRate: 0.42, ingredients: ['flour', 'butter', 'chocolate'], art: ['danish', '#DB9A4C', '#4A2618'] },
  { id: 'berry-tart', name: 'Mixed Berry Tart', tier: 3, category: 'Baked', plateColor: K, prepTime: 4.6, ingredientCost: 3.6, sellPrice: 13.5, spoilageRate: 0.48, ingredients: ['flour', 'butter', 'cream', 'berries'], art: ['tart', '#E3B06C', '#FFF0CF', '#E23A5B', '#5A4BA8'] },
  { id: 'lemon-tart', name: 'Lemon Meringue Tart', tier: 2, category: 'Baked', plateColor: K, prepTime: 4.4, ingredientCost: 2.9, sellPrice: 11.9, spoilageRate: 0.40, ingredients: ['flour', 'lemon', 'egg'], art: ['tart', '#E3B06C', '#FFE05C', '#FFFFFF', '#FFF6E2'] },
  { id: 'choc-cheese-tart', name: 'Chocolate Cheese Tart', tier: 2, category: 'Baked', plateColor: K, prepTime: 4.2, ingredientCost: 3.0, sellPrice: 11.9, spoilageRate: 0.25, ingredients: ['flour', 'chocolate', 'cheese'], art: ['tart', '#C98F4E', '#5A2C1B', '#FFE9C7', '#7E4630'] },
  { id: 'bbz-almond', name: 'B.B.Z Almond Cookies', tier: 1, category: 'Baked', plateColor: K, prepTime: 3.6, ingredientCost: 2.1, sellPrice: 8.9, spoilageRate: 0.08, ingredients: ['chocolate', 'almond'], art: ['cookies', '#5B2E1C', '#F2D3A0'] },
  { id: 'bbz-almond-white', name: 'B.B.Z White Almond Cookies', tier: 1, category: 'Baked', plateColor: K, prepTime: 3.6, ingredientCost: 2.3, sellPrice: 9.5, spoilageRate: 0.08, ingredients: ['almond', 'sugar'], art: ['cookies', '#FFF3DF', '#D9A25C'] },
  { id: 'cinnamon-roll', name: 'Cinnamon Roll', tier: 2, category: 'Baked', plateColor: K, prepTime: 4.2, ingredientCost: 2.5, sellPrice: 9.9, spoilageRate: 0.40, ingredients: ['flour', 'butter', 'cinnamon'], art: ['roll', '#DDA05B', '#8E5226', '#FFF9EF'] },
  { id: 'strawberry-shortcake', name: 'Strawberry Shortcake', tier: 3, category: 'Baked', plateColor: K, prepTime: 4.8, ingredientCost: 3.8, sellPrice: 14.5, spoilageRate: 0.50, ingredients: ['flour', 'egg', 'cream', 'strawberry'], art: ['slice', '#FCE3B4', '#FFFFFF', '#FFFFFF', '#E8354F'] },
  { id: 'red-velvet', name: 'Red Velvet Cake', tier: 3, category: 'Baked', plateColor: K, prepTime: 4.8, ingredientCost: 3.6, sellPrice: 13.9, spoilageRate: 0.38, ingredients: ['flour', 'egg', 'chocolate', 'cheese'], art: ['slice', '#B32639', '#FFF6EC', '#FFF6EC', '#B32639'] },
  { id: 'pandan-cake', name: 'Pandan Gula Melaka Cake', tier: 3, category: 'Baked', plateColor: K, prepTime: 4.6, ingredientCost: 3.1, sellPrice: 12.5, spoilageRate: 0.40, ingredients: ['flour', 'egg', 'pandan', 'palmsugar'], art: ['slice', '#94C365', '#FFF3DC', '#B8773C', '#FFF3DC'] },
  { id: 'burnt-cheesecake', name: 'Burnt Cheesecake', tier: 3, category: 'Baked', plateColor: K, prepTime: 4.8, ingredientCost: 3.9, sellPrice: 14.9, spoilageRate: 0.30, ingredients: ['cheese', 'egg', 'cream', 'sugar'], art: ['slice', '#FFE3A0', '#FFE9B4', '#7A4320', '#7A4320'] },
  { id: 'strawberry-cupcake', name: 'Strawberry Cupcake', tier: 2, category: 'Baked', plateColor: K, prepTime: 3.6, ingredientCost: 2.2, sellPrice: 8.9, spoilageRate: 0.32, ingredients: ['flour', 'egg', 'strawberry'], art: ['cupcake', '#F7B3CC', '#FFD3E1', '#E8354F'] },
  { id: 'blueberry-muffin', name: 'Blueberry Muffin', tier: 1, category: 'Baked', plateColor: K, prepTime: 3.4, ingredientCost: 2.1, sellPrice: 7.9, spoilageRate: 0.32, ingredients: ['flour', 'berries'], art: ['muffin', '#F2E3C8', '#E2AC62', '#46489E'] },
  { id: 'sprinkle-donut', name: 'Pink Sprinkle Donut', tier: 1, category: 'Baked', plateColor: K, prepTime: 3.2, ingredientCost: 1.8, sellPrice: 7.5, spoilageRate: 0.42, ingredients: ['flour', 'sprinkles'], art: ['donut', '#DFA25A', '#FF7DB2'] },
  { id: 'fudge-brownie', name: 'Fudge Brownie', tier: 1, category: 'Baked', plateColor: K, prepTime: 3.4, ingredientCost: 2.4, sellPrice: 9.5, spoilageRate: 0.15, ingredients: ['chocolate', 'butter'], art: ['brownie', '#4E2718', '#2F150D', '#E9C48D'] },
  { id: 'raspberry-macaron', name: 'Raspberry Macarons', tier: 3, category: 'Baked', plateColor: K, prepTime: 5.0, ingredientCost: 3.2, sellPrice: 12.9, spoilageRate: 0.20, ingredients: ['almond', 'egg', 'sugar', 'raspberry'], art: ['macaron', '#FF9CC0', '#B7D9F2', '#CFE3A8'] },
  { id: 'chocolate-eclair', name: 'Chocolate Éclair', tier: 2, category: 'Baked', plateColor: K, prepTime: 4.4, ingredientCost: 2.8, sellPrice: 10.9, spoilageRate: 0.45, ingredients: ['flour', 'cream', 'chocolate'], art: ['eclair', '#DDA358', '#4B2517', '#FF9CC0'] },
  { id: 'cake-pops', name: 'Party Cake Pops', tier: 2, category: 'Baked', plateColor: K, prepTime: 3.8, ingredientCost: 2.3, sellPrice: 9.5, spoilageRate: 0.18, ingredients: ['flour', 'chocolate', 'sprinkles'], art: ['pops', '#FF8DB8', '#5A2E1D', '#FFF4E4'] },

  /* ---------- 20 Food (first seven from the Baked By Zatil Empire catering menu) ---------- */
  { id: 'nasi-minyak-ayam', name: 'Nasi Minyak Ayam Masak Merah', tier: 2, category: 'Food', plateColor: F, prepTime: 4.6, ingredientCost: 3.4, sellPrice: 9.9, spoilageRate: 0.40, ingredients: ['rice', 'chicken', 'chili'], art: ['rice', '#FFF5DE', '#C23B1C', '#D8481F', '#69A84F'] },
  { id: 'nasi-minyak-kambing', name: 'Nasi Minyak Kari Kambing', tier: 3, category: 'Food', plateColor: F, prepTime: 5.2, ingredientCost: 4.6, sellPrice: 12.9, spoilageRate: 0.36, ingredients: ['rice', 'lamb', 'curry', 'greens'], art: ['curry', '#F5E3B5', '#C87418', '#F6DFA9', '#7DB35C'] },
  { id: 'nasi-minyak-daging', name: 'Nasi Minyak Daging Hitam', tier: 3, category: 'Food', plateColor: F, prepTime: 5.4, ingredientCost: 4.9, sellPrice: 13.9, spoilageRate: 0.36, ingredients: ['rice', 'beef', 'soy', 'greens'], art: ['rice', '#FFD27A', '#2C1813', '#FFF3D2', '#8BBF5A'] },
  { id: 'bihun-ayam', name: 'Bihun Goreng Ayam', tier: 2, category: 'Food', plateColor: F, prepTime: 3.6, ingredientCost: 2.4, sellPrice: 7.9, spoilageRate: 0.42, ingredients: ['noodles', 'chicken', 'greens'], art: ['noodles', '#D8772F', '#F4D6A8', '#6DAE4C'] },
  { id: 'bihun-udang', name: 'Bihun Goreng Udang', tier: 2, category: 'Food', plateColor: F, prepTime: 3.6, ingredientCost: 2.7, sellPrice: 7.9, spoilageRate: 0.44, ingredients: ['noodles', 'prawn', 'greens'], art: ['noodles', '#D8772F', '#FF8A5C', '#6DAE4C'] },
  { id: 'bihun-sotong', name: 'Bihun Goreng Sotong', tier: 2, category: 'Food', plateColor: F, prepTime: 3.6, ingredientCost: 2.7, sellPrice: 7.9, spoilageRate: 0.44, ingredients: ['noodles', 'squid', 'chili'], art: ['noodles', '#D8772F', '#FFFFFF', '#D93A2B'] },
  { id: 'spaghetti-bolognese', name: 'Spaghetti Bolognese', tier: 2, category: 'Food', plateColor: F, prepTime: 4.2, ingredientCost: 3.1, sellPrice: 9.9, spoilageRate: 0.35, ingredients: ['pasta', 'beef', 'tomato'], art: ['noodles', '#F2CF7E', '#8E2A17', '#5C9A3F', 'sauce'] },
  { id: 'brioche-french-toast', name: 'Brioche French Toast', tier: 3, category: 'Food', plateColor: F, prepTime: 4.4, ingredientCost: 4.2, sellPrice: 16.9, spoilageRate: 0.45, ingredients: ['bread', 'egg', 'honey', 'strawberry'], art: ['frenchtoast', '#E5A44C', '#FFF7E8', '#E23A5B'] },
  { id: 'avocado-toast', name: 'Avocado Egg Toast', tier: 3, category: 'Food', plateColor: F, prepTime: 3.6, ingredientCost: 4.4, sellPrice: 16.5, spoilageRate: 0.50, ingredients: ['bread', 'avocado', 'egg'], art: ['toast', '#C98B4A', '#9CC45A', '#FFFFFF', '#FFB92E'] },
  { id: 'big-brunch', name: "Zatil's Big Brunch Plate", tier: 3, category: 'Food', plateColor: F, prepTime: 5.8, ingredientCost: 6.2, sellPrice: 22.9, spoilageRate: 0.45, ingredients: ['egg', 'sausage', 'bread', 'tomato'], art: ['brunch'] },
  { id: 'nasi-goreng', name: 'Nasi Goreng Telur Mata', tier: 2, category: 'Food', plateColor: F, prepTime: 4.0, ingredientCost: 2.8, sellPrice: 9.9, spoilageRate: 0.40, ingredients: ['rice', 'egg', 'chili'], art: ['friedrice', '#D9813A', '#FFFFFF', '#FFB52A', '#7DB35C'] },
  { id: 'berry-waffles', name: 'Berry Cream Waffles', tier: 3, category: 'Food', plateColor: F, prepTime: 4.2, ingredientCost: 4.0, sellPrice: 15.9, spoilageRate: 0.40, ingredients: ['flour', 'cream', 'strawberry'], art: ['waffle', '#DB9440', '#FFFFFF', '#E23A5B'] },
  { id: 'souffle-pancakes', name: 'Soufflé Pancake Stack', tier: 3, category: 'Food', plateColor: F, prepTime: 5.0, ingredientCost: 4.1, sellPrice: 16.9, spoilageRate: 0.55, ingredients: ['flour', 'egg', 'butter'], art: ['pancakes', '#F3C57C', '#D9913F', '#FFE58A'] },
  { id: 'eggs-benedict', name: 'Turkey Eggs Benedict', tier: 3, category: 'Food', plateColor: F, prepTime: 5.0, ingredientCost: 4.9, sellPrice: 18.9, spoilageRate: 0.52, ingredients: ['bread', 'egg', 'turkey', 'butter'], art: ['benedict', '#D9A35E', '#F0869A', '#FFD04A'] },
  { id: 'salmon-bagel', name: 'Smoked Salmon Bagel', tier: 3, category: 'Food', plateColor: F, prepTime: 3.8, ingredientCost: 5.6, sellPrice: 19.9, spoilageRate: 0.50, ingredients: ['bread', 'salmon', 'cheese'], art: ['bagel', '#CF8D45', '#FFFFFF', '#FF8A66', '#7DB35C'] },
  { id: 'chicken-burger', name: 'Crispy Chicken Burger', tier: 3, category: 'Food', plateColor: F, prepTime: 4.4, ingredientCost: 4.6, sellPrice: 16.9, spoilageRate: 0.40, ingredients: ['bread', 'chicken', 'greens', 'tomato'], art: ['burger', '#DD9A48', '#C6752A', '#83BE58', '#E8443A'] },
  { id: 'mushroom-omelette', name: 'Truffle Mushroom Omelette', tier: 1, category: 'Food', plateColor: F, prepTime: 4.2, ingredientCost: 4.0, sellPrice: 15.9, spoilageRate: 0.48, ingredients: ['egg', 'mushroom'], art: ['omelette', '#FFD35C', '#9A6B48', '#7DB35C'] },
  { id: 'mushroom-soup', name: 'Wild Mushroom Soup', tier: 1, category: 'Food', plateColor: F, prepTime: 3.6, ingredientCost: 2.9, sellPrice: 11.9, spoilageRate: 0.25, ingredients: ['mushroom', 'cream'], art: ['bowl', '#C8A782', '#8C6244', '#FFF8EA', '#5FA046'] },
  { id: 'garden-salad', name: 'Blossom Garden Salad', tier: 1, category: 'Food', plateColor: F, prepTime: 3.0, ingredientCost: 3.2, sellPrice: 13.5, spoilageRate: 0.60, ingredients: ['greens', 'tomato'], art: ['bowl', '#7FBF55', '#E8443A', '#F9A8C9', '#A6D86F'] },
  { id: 'mac-cheese', name: 'Baked Mac & Cheese', tier: 1, category: 'Food', plateColor: F, prepTime: 4.0, ingredientCost: 3.4, sellPrice: 13.9, spoilageRate: 0.32, ingredients: ['pasta', 'cheese'], art: ['bowl', '#FFC23D', '#FFD978', '#E79A28', '#FFE9A8'] },
];

export const BY_ID = Object.fromEntries(MENU.map((m, i) => [m.id, Object.assign(m, { index: i })]));

/* Ingredient catalogue: id: [label, shape, ...colours] */
export const INGREDIENTS = {
  espresso: ['Espresso', 'mugful', '#FFFFFF', '#5A3020'], milk: ['Milk', 'carton', '#FFFFFF', '#7FC1EC'], matcha: ['Matcha', 'bowl', '#7FAE52', '#4A3640'], strawberry: ['Strawberry', 'strawberry', '#E8354F'],
  condensed: ['Condensed milk', 'tin', '#FFF3D6', '#E2574C'], palmsugar: ['Gula melaka', 'block', '#8A4B22'], tea: ['Black tea', 'tin', '#7A3E24', '#E8B84A'], rosesyrup: ['Rose syrup', 'bottle', '#F0447C', '#FFFFFF'],
  chocolate: ['Chocolate', 'bar', '#5B2E1C'], mango: ['Mango', 'fruit', '#FFB52A', '#E8743A'], passionfruit: ['Passion fruit', 'half', '#7A3A6B', '#FFC83D'], bluepea: ['Blue pea', 'flowers', '#4C5BD0', '#FFE27A'],
  lemon: ['Lemon', 'half', '#FFD93D', '#FFF3AE'], lychee: ['Lychee', 'berries', '#E8707F', '#FFF4F2'], soda: ['Soda', 'bottle', '#BFE6FA', '#4FA3DC'], ice: ['Ice', 'cubes', '#D5F0FF'], marshmallow: ['Marshmallow', 'cubes', '#FFD9E6'],
  spices: ['Spices', 'bowl', '#C9672A', '#FFFFFF'], honey: ['Honey', 'jar', '#F2A922', '#FFF3DC'], petals: ['Rose petals', 'flowers', '#FF7DA8', '#E0487A'], chamomile: ['Chamomile', 'flowers', '#FFFFFF', '#FFC83D'], lavender: ['Lavender', 'sprigs', '#9A7BDB'],
  flour: ['Flour', 'sack', '#F7E9D2', '#D99A5B'], butter: ['Butter', 'block', '#FFE07A'], egg: ['Egg', 'egg', '#F7D3B0'], sugar: ['Sugar', 'jar', '#FFFFFF', '#FF9CC2'], cream: ['Cream', 'swirl', '#FFFAF2', '#9FD3F2'], almond: ['Almond', 'nuts', '#C98A4E'],
  berries: ['Blueberries', 'berries', '#4F53A8', '#6D72CC'], raspberry: ['Raspberry', 'berries', '#D92E5E', '#EE5B84'], cheese: ['Cheese', 'wedge', '#FFC93D'], cinnamon: ['Cinnamon', 'sticks', '#A5602F'], pandan: ['Pandan', 'leaves', '#4F9A48'], sprinkles: ['Sprinkles', 'sprinkles', '#FFFFFF'],
  rice: ['Rice', 'bowl', '#FFFDF4', '#5B8FC9'], chicken: ['Chicken', 'drumstick', '#D98A3D'], lamb: ['Lamb', 'chop', '#A8483C'], beef: ['Beef', 'steak', '#B8323A'], chili: ['Chilli', 'chili', '#DB2B22'], curry: ['Curry', 'bowl', '#E39A1F', '#C4553B'],
  soy: ['Kicap', 'bottle', '#33181A', '#E2574C'], greens: ['Greens', 'leaves', '#74B84E'], noodles: ['Bihun', 'nest', '#FFF3DA'], pasta: ['Pasta', 'nest', '#F2C45A'], prawn: ['Prawn', 'prawn', '#FF8A5C'], squid: ['Sotong', 'squid', '#F4E3EA'],
  bread: ['Bread', 'bread', '#D9974A', '#FFE6BC'], avocado: ['Avocado', 'half', '#4E7A36', '#D3E58A'], tomato: ['Tomato', 'tomato', '#E8443A'], mushroom: ['Mushroom', 'mushroom', '#B58462'], sausage: ['Sausage', 'sausage', '#B5532F'], turkey: ['Turkey', 'steak', '#F0A0A8'], salmon: ['Salmon', 'steak', '#FF8A5E'],
};
Object.values(INGREDIENTS).forEach((g, i) => { g.index = i; });

/* One-tap stocking helpers: [item id, ...] */
export const STARTER_MIX = ['iced-coffee', 'cappuccino', 'butter-croissant', 'bbz-almond', 'mac-cheese', 'garden-salad'];
export const ZATIL_PICKS = [
  'strawberry-matcha', 'iced-coffee', 'gula-melaka-latte', 'rose-tea', 'rose-latte', 'cappuccino', 'mushroom-omelette',
  'bbz-almond', 'bbz-almond-white', 'choc-cheese-tart', 'strawberry-shortcake', 'burnt-cheesecake',
  'nasi-minyak-ayam', 'nasi-minyak-kambing', 'nasi-minyak-daging', 'spaghetti-bolognese', 'big-brunch',
];
