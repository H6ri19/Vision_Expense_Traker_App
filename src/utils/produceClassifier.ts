import { FoodGroup } from '../types';

export interface FoodCatalogEntry {
  key: string;
  name: string;
  group: FoodGroup;
  estimatedPriceUSD: number; // Typical retail price per unit in USD
  unit: string;
  tip: string;
  emoji: string;
  keywords: string[];
}

export const FOOD_GROUP_META: Record<
  FoodGroup,
  {
    color: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    badgeClass: string;
  }
> = {
  Vegetable: {
    color: '#10b981',
    bgClass: 'bg-emerald-50 dark:bg-emerald-500/15',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800/60',
    badgeClass: 'bg-emerald-600 text-white',
  },
  Fruit: {
    color: '#f97316',
    bgClass: 'bg-orange-50 dark:bg-orange-500/15',
    textClass: 'text-orange-700 dark:text-orange-300',
    borderClass: 'border-orange-200 dark:border-orange-800/60',
    badgeClass: 'bg-orange-500 text-white',
  },
  'Meat & Seafood': {
    color: '#e11d48',
    bgClass: 'bg-rose-50 dark:bg-rose-500/15',
    textClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-200 dark:border-rose-800/60',
    badgeClass: 'bg-rose-600 text-white',
  },
  'Bakery & Pantry': {
    color: '#d97706',
    bgClass: 'bg-amber-50 dark:bg-amber-500/15',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-800/60',
    badgeClass: 'bg-amber-600 text-white',
  },
  Unknown: {
    color: '#64748b',
    bgClass: 'bg-slate-100 dark:bg-slate-800',
    textClass: 'text-slate-700 dark:text-slate-300',
    borderClass: 'border-slate-200 dark:border-slate-700',
    badgeClass: 'bg-slate-600 text-white',
  },
};

export const FOOD_CATALOG: FoodCatalogEntry[] = [
  // ---- VEGETABLES ----
  {
    key: 'broccoli',
    name: 'Broccoli',
    group: 'Vegetable',
    estimatedPriceUSD: 2.49,
    unit: 'head',
    tip: 'Store unwashed in a breathable bag in the crisper drawer for 4–5 days.',
    emoji: '🥦',
    keywords: ['broccoli'],
  },
  {
    key: 'cauliflower',
    name: 'Cauliflower',
    group: 'Vegetable',
    estimatedPriceUSD: 3.29,
    unit: 'head',
    tip: 'Wrap loosely in a damp towel inside the fridge to keep florets crisp.',
    emoji: '🥬',
    keywords: ['cauliflower'],
  },
  {
    key: 'cabbage',
    name: 'Cabbage',
    group: 'Vegetable',
    estimatedPriceUSD: 2.19,
    unit: 'head',
    tip: 'Whole cabbage stays fresh up to 3 weeks in the crisper drawer.',
    emoji: '🥬',
    keywords: ['head cabbage', 'cabbage', 'bok choy', 'kale', 'lettuce', 'spinach'],
  },
  {
    key: 'bell_pepper',
    name: 'Bell Pepper',
    group: 'Vegetable',
    estimatedPriceUSD: 1.49,
    unit: 'pc',
    tip: 'Refrigerate dry peppers; red and yellow peppers are sweeter than green.',
    emoji: '🫑',
    keywords: ['bell pepper', 'capsicum', 'pepper', 'chili', 'jalapeno'],
  },
  {
    key: 'cucumber',
    name: 'Cucumber',
    group: 'Vegetable',
    estimatedPriceUSD: 0.99,
    unit: 'pc',
    tip: 'Best kept at cool fridge temps wrapped in a paper towel to prevent softening.',
    emoji: '🥒',
    keywords: ['cucumber', 'cuke', 'pickle'],
  },
  {
    key: 'zucchini',
    name: 'Zucchini / Squash',
    group: 'Vegetable',
    estimatedPriceUSD: 1.79,
    unit: 'lb',
    tip: 'Store unwashed in a perforated bag; avoid moisture on the skin.',
    emoji: '🥒',
    keywords: ['zucchini', 'courgette', 'acorn squash', 'butternut squash', 'spaghetti squash', 'squash'],
  },
  {
    key: 'tomato',
    name: 'Tomato',
    group: 'Vegetable',
    estimatedPriceUSD: 2.29,
    unit: 'lb',
    tip: 'Store stem-side down at room temperature for the best flavor.',
    emoji: '🍅',
    keywords: ['tomato', 'cherry tomato'],
  },
  {
    key: 'carrot',
    name: 'Carrot',
    group: 'Vegetable',
    estimatedPriceUSD: 1.89,
    unit: 'bag',
    tip: 'Trim green tops before storing so moisture stays in the roots.',
    emoji: '🥕',
    keywords: ['carrot'],
  },
  {
    key: 'potato',
    name: 'Potato',
    group: 'Vegetable',
    estimatedPriceUSD: 3.49,
    unit: 'bag',
    tip: 'Keep in a cool, dark, ventilated spot away from onions.',
    emoji: '🥔',
    keywords: ['potato', 'sweet potato', 'yam', 'mashed potato'],
  },
  {
    key: 'onion',
    name: 'Onion',
    group: 'Vegetable',
    estimatedPriceUSD: 1.59,
    unit: 'lb',
    tip: 'Store in a dry, airy basket out of direct sunlight.',
    emoji: '🧅',
    keywords: ['onion', 'shallot', 'scallion', 'leek'],
  },
  {
    key: 'garlic',
    name: 'Garlic',
    group: 'Vegetable',
    estimatedPriceUSD: 0.79,
    unit: 'bulb',
    tip: 'Whole unpeeled bulbs last several weeks in a cool, dry pantry.',
    emoji: '🧄',
    keywords: ['garlic'],
  },
  {
    key: 'mushroom',
    name: 'Mushroom',
    group: 'Vegetable',
    estimatedPriceUSD: 3.29,
    unit: 'pack',
    tip: 'Keep in a paper bag rather than sealed plastic to prevent sliminess.',
    emoji: '🍄',
    keywords: ['mushroom', 'agaric', 'bolete', 'hen-of-the-woods', 'earthstar', 'stinkhorn', 'gyromitra'],
  },
  {
    key: 'corn',
    name: 'Sweet Corn',
    group: 'Vegetable',
    estimatedPriceUSD: 0.89,
    unit: 'ear',
    tip: 'Keep the husks on and chill right away to preserve natural sweetness.',
    emoji: '🌽',
    keywords: ['corn', 'ear, spike', 'maize'],
  },
  {
    key: 'artichoke',
    name: 'Artichoke',
    group: 'Vegetable',
    estimatedPriceUSD: 2.99,
    unit: 'pc',
    tip: 'Sprinkle lightly with water and seal in a bag in the fridge.',
    emoji: '🥬',
    keywords: ['artichoke', 'globe artichoke', 'cardoon'],
  },
  {
    key: 'pumpkin',
    name: 'Pumpkin',
    group: 'Vegetable',
    estimatedPriceUSD: 4.5,
    unit: 'pc',
    tip: 'Uncut pumpkins keep for months in a cool, dry spot.',
    emoji: '🎃',
    keywords: ['pumpkin', 'jack-o-lantern'],
  },
  {
    key: 'eggplant',
    name: 'Eggplant',
    group: 'Vegetable',
    estimatedPriceUSD: 1.99,
    unit: 'pc',
    tip: 'Use within 3–4 days; avoid very cold fridge shelves.',
    emoji: '🍆',
    keywords: ['eggplant', 'aubergine', 'brinjal'],
  },

  // ---- FRUITS ----
  {
    key: 'apple',
    name: 'Apple',
    group: 'Fruit',
    estimatedPriceUSD: 2.49,
    unit: 'lb',
    tip: 'Apples last up to a month chilled in the crisper away from leafy greens.',
    emoji: '🍎',
    keywords: ['granny smith', 'apple', 'red delicious', 'honeycrisp'],
  },
  {
    key: 'banana',
    name: 'Banana',
    group: 'Fruit',
    estimatedPriceUSD: 0.69,
    unit: 'lb',
    tip: 'Wrap stems in foil to slow ripening by 2–3 days.',
    emoji: '🍌',
    keywords: ['banana', 'plantain'],
  },
  {
    key: 'orange',
    name: 'Orange / Citrus',
    group: 'Fruit',
    estimatedPriceUSD: 3.49,
    unit: 'bag',
    tip: 'Store in the fridge mesh bag for up to 3 weeks of juiciness.',
    emoji: '🍊',
    keywords: ['orange', 'tangerine', 'mandarin', 'clementine', 'grapefruit'],
  },
  {
    key: 'lemon',
    name: 'Lemon / Lime',
    group: 'Fruit',
    estimatedPriceUSD: 0.79,
    unit: 'pc',
    tip: 'Chill in a sealed container to keep skins fresh and juicy longer.',
    emoji: '🍋',
    keywords: ['lemon', 'lime', 'citron'],
  },
  {
    key: 'strawberry',
    name: 'Strawberry',
    group: 'Fruit',
    estimatedPriceUSD: 3.99,
    unit: 'box',
    tip: 'Wait to wash berries until right before eating.',
    emoji: '🍓',
    keywords: ['strawberry', 'berry', 'raspberry', 'blackberry', 'blueberry'],
  },
  {
    key: 'pineapple',
    name: 'Pineapple',
    group: 'Fruit',
    estimatedPriceUSD: 3.49,
    unit: 'pc',
    tip: 'Smell the base — a sweet aroma means it is ripe and ready to slice.',
    emoji: '🍍',
    keywords: ['pineapple', 'ananas'],
  },
  {
    key: 'pomegranate',
    name: 'Pomegranate',
    group: 'Fruit',
    estimatedPriceUSD: 2.79,
    unit: 'pc',
    tip: 'Whole pomegranates stay fresh up to 2 months in the fridge.',
    emoji: '🍎',
    keywords: ['pomegranate'],
  },
  {
    key: 'fig',
    name: 'Fig',
    group: 'Fruit',
    estimatedPriceUSD: 4.99,
    unit: 'pack',
    tip: 'Figs are delicate — refrigerate and enjoy within 2–3 days.',
    emoji: '🍇',
    keywords: ['fig'],
  },
  {
    key: 'grape',
    name: 'Grapes',
    group: 'Fruit',
    estimatedPriceUSD: 3.49,
    unit: 'lb',
    tip: 'Store unwashed in a ventilated bag in the coldest part of the fridge.',
    emoji: '🍇',
    keywords: ['grape', 'vineyard'],
  },
  {
    key: 'mango',
    name: 'Mango',
    group: 'Fruit',
    estimatedPriceUSD: 1.99,
    unit: 'pc',
    tip: 'Ripen at room temperature until slightly soft, then chill.',
    emoji: '🥭',
    keywords: ['mango', 'papaya', 'guava'],
  },
  {
    key: 'watermelon',
    name: 'Watermelon / Melon',
    group: 'Fruit',
    estimatedPriceUSD: 5.99,
    unit: 'pc',
    tip: 'Refrigerate cut melon in an airtight container for up to 4 days.',
    emoji: '🍉',
    keywords: ['watermelon', 'cantaloupe', 'melon', 'honeydew'],
  },
  {
    key: 'peach',
    name: 'Peach / Plum',
    group: 'Fruit',
    estimatedPriceUSD: 2.99,
    unit: 'lb',
    tip: 'Let stone fruit ripen on the counter before refrigerating.',
    emoji: '🍑',
    keywords: ['peach', 'nectarine', 'plum', 'apricot'],
  },
  {
    key: 'custard_apple',
    name: 'Custard Apple / Jackfruit',
    group: 'Fruit',
    estimatedPriceUSD: 4.29,
    unit: 'pc',
    tip: 'Check gently for softness at the stem before cutting.',
    emoji: '🍈',
    keywords: ['custard apple', 'jackfruit', 'durian'],
  },
  {
    key: 'avocado',
    name: 'Avocado',
    group: 'Fruit',
    estimatedPriceUSD: 1.79,
    unit: 'pc',
    tip: 'Once ripe, refrigerate to hold peak freshness for 3–5 more days.',
    emoji: '🥑',
    keywords: ['avocado', 'guacamole'],
  },

  // ---- MEAT & SEAFOOD ----
  {
    key: 'beef',
    name: 'Beef / Steak',
    group: 'Meat & Seafood',
    estimatedPriceUSD: 12.99,
    unit: 'lb',
    tip: 'Keep refrigerated below 4°C (40°F) on the bottom shelf; freeze if unused in 3 days.',
    emoji: '🥩',
    keywords: ['steak', 'beef', 'meat loaf', 'meatloaf', 'brisket', 'rib', 'roast', 'butcher'],
  },
  {
    key: 'chicken',
    name: 'Chicken / Poultry',
    group: 'Meat & Seafood',
    estimatedPriceUSD: 6.49,
    unit: 'lb',
    tip: 'Raw poultry stays fresh 1–2 days in the fridge; cook to 74°C (165°F) internal temp.',
    emoji: '🍗',
    keywords: ['chicken', 'hen', 'cock', 'drumstick', 'turkey', 'poultry', 'wing', 'rotisserie', 'goose', 'duck'],
  },
  {
    key: 'pork',
    name: 'Pork / Ham / Bacon',
    group: 'Meat & Seafood',
    estimatedPriceUSD: 7.49,
    unit: 'lb',
    tip: 'Wrap tightly and cook raw pork within 3 days or freeze for up to 4 months.',
    emoji: '🥓',
    keywords: ['pork', 'bacon', 'ham', 'sausage', 'hotdog', 'hot dog', 'salami', 'prosciutto', 'pig', 'hog'],
  },
  {
    key: 'salmon_fish',
    name: 'Fish / Salmon',
    group: 'Meat & Seafood',
    estimatedPriceUSD: 11.99,
    unit: 'lb',
    tip: 'Fresh fish is best cooked within 24–48 hours; store on the coldest shelf.',
    emoji: '🐟',
    keywords: [
      'salmon', 'coho', 'fish', 'tuna', 'trout', 'bass', 'tench', 'goldfish',
      'gar', 'barracouta', 'eel', 'rock beauty', 'anemone fish', 'sturgeon',
      'puffer', 'snoek', 'sushi', 'fillet',
    ],
  },
  {
    key: 'shrimp',
    name: 'Shrimp / Prawns',
    group: 'Meat & Seafood',
    estimatedPriceUSD: 10.99,
    unit: 'lb',
    tip: 'Thaw frozen shrimp overnight in the fridge rather than at room temperature.',
    emoji: '🦐',
    keywords: ['shrimp', 'prawn', 'crayfish', 'crawfish'],
  },
  {
    key: 'crab_lobster',
    name: 'Crab / Lobster',
    group: 'Meat & Seafood',
    estimatedPriceUSD: 14.99,
    unit: 'lb',
    tip: 'Cook fresh shellfish promptly and keep chilled on ice until ready.',
    emoji: '🦀',
    keywords: ['crab', 'lobster', 'dungeness', 'king crab', 'fiddler crab', 'hermit crab'],
  },

  // ---- BAKERY & PANTRY ----
  {
    key: 'bread',
    name: 'Bread / Baguette',
    group: 'Bakery & Pantry',
    estimatedPriceUSD: 3.99,
    unit: 'loaf',
    tip: 'Freeze extra slices so bread stays soft without going stale.',
    emoji: '🍞',
    keywords: ['french loaf', 'baguette', 'bread', 'bagel', 'pretzel', 'bakery', 'toast', 'croissant'],
  },
  {
    key: 'egg',
    name: 'Eggs',
    group: 'Bakery & Pantry',
    estimatedPriceUSD: 4.49,
    unit: 'dozen',
    tip: 'Store in their original carton on an interior fridge shelf, not the door.',
    emoji: '🥚',
    keywords: ['egg', 'eggnog'],
  },
  {
    key: 'cheese',
    name: 'Cheese / Dairy',
    group: 'Bakery & Pantry',
    estimatedPriceUSD: 5.29,
    unit: 'block',
    tip: 'Rewrap cut cheese in parchment paper to prevent drying out.',
    emoji: '🧀',
    keywords: ['cheese', 'butter', 'milk', 'yogurt', 'cream', 'milk can'],
  },
  {
    key: 'prepared_food',
    name: 'Prepared Meal / Dish',
    group: 'Bakery & Pantry',
    estimatedPriceUSD: 8.99,
    unit: 'item',
    tip: 'Cool leftovers before refrigerating and enjoy within 3–4 days.',
    emoji: '🍽️',
    keywords: [
      'cheeseburger', 'hamburger', 'pizza', 'burrito', 'taco', 'carbonara',
      'consomme', 'hot pot', 'potpie', 'plate', 'trifle', 'ice cream',
      'chocolate', 'espresso', 'cup', 'coffee', 'soup', 'pasta',
    ],
  },
];

export interface MappedClassification {
  name: string;
  rawLabel: string;
  group: FoodGroup;
  confidence: number;
  estimatedPriceUSD: number;
  unit: string;
  tip: string;
  emoji: string;
  matchedCatalog: boolean;
}

export function mapMobileNetPrediction(
  className: string,
  probability: number
): MappedClassification {
  const lower = className.toLowerCase();
  const confidence = Math.round(Math.min(99, Math.max(1, probability * 100)));

  for (const entry of FOOD_CATALOG) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return {
        name: entry.name,
        rawLabel: className,
        group: entry.group,
        confidence,
        estimatedPriceUSD: entry.estimatedPriceUSD,
        unit: entry.unit,
        tip: entry.tip,
        emoji: entry.emoji,
        matchedCatalog: true,
      };
    }
  }

  // Fallback for non-catalog object predictions
  const primary = className.split(',')[0].trim();
  const pretty = primary.charAt(0).toUpperCase() + primary.slice(1);
  return {
    name: pretty,
    rawLabel: className,
    group: 'Unknown',
    confidence,
    estimatedPriceUSD: 4.99,
    unit: 'item',
    tip: 'Not matched to a specific fruit, vegetable, or meat — try framing the item closer under bright light, or adjust the group manually.',
    emoji: '📦',
    matchedCatalog: false,
  };
}

export interface SampleProduceItem {
  id: string;
  label: string;
  group: FoodGroup;
  catalogKey: string;
  bgStart: string;
  bgEnd: string;
  emoji: string;
  rawLabel: string;
  confidence: number;
}

export function matchFilenameToFood(filename: string): MappedClassification | null {
  const cleaned = filename
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ');

  for (const entry of FOOD_CATALOG) {
    if (
      cleaned.includes(entry.key.replace('_', ' ')) ||
      entry.keywords.some((kw) => kw.length >= 3 && cleaned.includes(kw))
    ) {
      return {
        name: entry.name,
        rawLabel: `filename: ${filename}`,
        group: entry.group,
        confidence: 92,
        estimatedPriceUSD: entry.estimatedPriceUSD,
        unit: entry.unit,
        tip: entry.tip,
        emoji: entry.emoji,
        matchedCatalog: true,
      };
    }
  }
  return null;
}

export const SAMPLE_PRODUCE_ITEMS: SampleProduceItem[] = [
  {
    id: 'sample-onion',
    label: 'Onion',
    group: 'Vegetable',
    catalogKey: 'onion',
    bgStart: '#fdf4ff',
    bgEnd: '#e9d5ff',
    emoji: '🧅',
    rawLabel: 'onion, shallot',
    confidence: 0.96,
  },
  {
    id: 'sample-broccoli',
    label: 'Broccoli',
    group: 'Vegetable',
    catalogKey: 'broccoli',
    bgStart: '#ecfdf5',
    bgEnd: '#a7f3d0',
    emoji: '🥦',
    rawLabel: 'broccoli',
    confidence: 0.96,
  },
  {
    id: 'sample-apple',
    label: 'Green Apple',
    group: 'Fruit',
    catalogKey: 'apple',
    bgStart: '#fff7ed',
    bgEnd: '#fed7aa',
    emoji: '🍏',
    rawLabel: 'Granny Smith',
    confidence: 0.94,
  },
  {
    id: 'sample-steak',
    label: 'Fresh Steak',
    group: 'Meat & Seafood',
    catalogKey: 'beef',
    bgStart: '#fff1f2',
    bgEnd: '#fecdd3',
    emoji: '🥩',
    rawLabel: 'steak, beef',
    confidence: 0.91,
  },
  {
    id: 'sample-salmon',
    label: 'Salmon Fillet',
    group: 'Meat & Seafood',
    catalogKey: 'salmon_fish',
    bgStart: '#f0f9ff',
    bgEnd: '#bae6fd',
    emoji: '🐟',
    rawLabel: 'coho salmon, fish',
    confidence: 0.89,
  },
  {
    id: 'sample-pepper',
    label: 'Bell Pepper',
    group: 'Vegetable',
    catalogKey: 'bell_pepper',
    bgStart: '#fefce8',
    bgEnd: '#fde68a',
    emoji: '🫑',
    rawLabel: 'bell pepper',
    confidence: 0.93,
  },
  {
    id: 'sample-strawberry',
    label: 'Strawberries',
    group: 'Fruit',
    catalogKey: 'strawberry',
    bgStart: '#fdf2f8',
    bgEnd: '#fbcfe8',
    emoji: '🍓',
    rawLabel: 'strawberry',
    confidence: 0.95,
  },
];

export function renderSampleProduceImage(item: SampleProduceItem): string {
  const canvas = document.createElement('canvas');
  canvas.width = 520;
  canvas.height = 380;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, item.bgStart);
    grad.addColorStop(1, item.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle viewfinder corners
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 4;
    const c = 32;
    const p = 30;
    ctx.beginPath();
    ctx.moveTo(p, p + c);
    ctx.lineTo(p, p);
    ctx.lineTo(p + c, p);
    ctx.moveTo(canvas.width - p - c, p);
    ctx.lineTo(canvas.width - p, p);
    ctx.lineTo(canvas.width - p, p + c);
    ctx.moveTo(p, canvas.height - p - c);
    ctx.lineTo(p, canvas.height - p);
    ctx.lineTo(p + c, canvas.height - p);
    ctx.moveTo(canvas.width - p - c, canvas.height - p);
    ctx.lineTo(canvas.width - p, canvas.height - p);
    ctx.lineTo(canvas.width - p, canvas.height - p - c);
    ctx.stroke();

    // Big emoji center
    ctx.font = '150px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.emoji, canvas.width / 2, canvas.height / 2 - 8);

    // Caption tag
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.font = 'bold 16px "Inter", system-ui, sans-serif';
    ctx.fillText(`SAMPLE PREVIEW • ${item.label.toUpperCase()}`, canvas.width / 2, canvas.height - 32);
  }
  return canvas.toDataURL('image/png');
}
