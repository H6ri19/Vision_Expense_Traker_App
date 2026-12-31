import { ReceiptItem } from '../types';

export interface Recipe {
  id: string;
  title: string;
  category: 'Meat & Seafood' | 'Vegetable' | 'Fruit' | 'Quick Meal';
  emoji: string;
  prepTime: string;
  cookTime: string;
  servings: number;
  difficulty: 'Easy' | 'Medium';
  ingredients: string[]; // Canonical keywords to match against purchased items
  pantryStaples: string[];
  steps: string[];
}

export const RECIPE_CATALOG: Recipe[] = [
  {
    id: 'garlic-salmon-broccoli',
    title: 'Garlic Butter Salmon & Roasted Broccoli',
    category: 'Meat & Seafood',
    emoji: '🐟',
    prepTime: '10 min',
    cookTime: '15 min',
    servings: 2,
    difficulty: 'Easy',
    ingredients: ['salmon', 'fish', 'broccoli', 'lemon', 'garlic'],
    pantryStaples: ['Olive oil or butter', 'Salt & black pepper'],
    steps: [
      'Preheat oven to 200°C (400°F) or heat a large skillet over medium-high heat.',
      'Cut broccoli into bite-sized florets, toss with olive oil, minced garlic, salt, and pepper.',
      'Pat salmon fillets dry and season both sides with salt, pepper, and a squeeze of fresh lemon.',
      'Sear salmon skin-side down for 4 minutes until crisp, flip, and cook 3–4 minutes more with a knob of butter.',
      'Roast or pan-steam broccoli for 6–8 minutes until tender-crisp, then serve alongside the salmon with lemon wedges.',
    ],
  },
  {
    id: 'chicken-pepper-stirfry',
    title: 'Savory Chicken & Bell Pepper Stir-Fry',
    category: 'Meat & Seafood',
    emoji: '🍗',
    prepTime: '12 min',
    cookTime: '12 min',
    servings: 2,
    difficulty: 'Easy',
    ingredients: ['chicken', 'bell pepper', 'pepper', 'broccoli', 'onion', 'garlic'],
    pantryStaples: ['Soy sauce', 'Cooking oil', 'Cornstarch (optional)'],
    steps: [
      'Slice chicken breast into thin strips and season with salt, pepper, and 1 tbsp soy sauce.',
      'Slice bell peppers, onion, and broccoli florets into even bite-sized pieces.',
      'Heat oil in a wok or wide pan over high heat. Sear chicken for 4–5 minutes until golden, then set aside.',
      'In the same pan, stir-fry garlic, onions, bell peppers, and broccoli for 3–4 minutes until vibrant.',
      'Return chicken to the pan, splash in 2 tbsp soy sauce, toss for 1 minute, and serve hot.',
    ],
  },
  {
    id: 'steak-carrots-potato',
    title: 'Herb-Seared Steak with Garlic Potatoes & Carrots',
    category: 'Meat & Seafood',
    emoji: '🥩',
    prepTime: '10 min',
    cookTime: '20 min',
    servings: 2,
    difficulty: 'Medium',
    ingredients: ['steak', 'beef', 'potato', 'carrot', 'garlic'],
    pantryStaples: ['Butter', 'Olive oil', 'Salt & cracked pepper'],
    steps: [
      'Dice potatoes and carrots into small cubes; toss with oil, salt, and pepper, and roast at 210°C (410°F) for 20 minutes.',
      'Pat steak dry and season generously with salt and black pepper on both sides.',
      'Heat a heavy skillet until smoking hot, sear steak 3–4 minutes per side for medium-rare.',
      'Lower heat, add butter and crushed garlic, and baste the steak for 1 minute.',
      'Rest steak for 5 minutes on a board, slice against the grain, and serve with the roasted veggies.',
    ],
  },
  {
    id: 'garlic-shrimp-zucchini',
    title: 'Lemon Garlic Shrimp & Zucchini Skillet',
    category: 'Meat & Seafood',
    emoji: '🦐',
    prepTime: '8 min',
    cookTime: '10 min',
    servings: 2,
    difficulty: 'Easy',
    ingredients: ['shrimp', 'prawn', 'zucchini', 'lemon', 'garlic', 'tomato'],
    pantryStaples: ['Olive oil', 'Chili flakes', 'Salt'],
    steps: [
      'Pat shrimp dry and season with salt, pepper, and a pinch of chili flakes.',
      'Slice zucchini into half-moons and halve cherry tomatoes.',
      'Sauté garlic in olive oil for 30 seconds, add shrimp, and cook 2 minutes per side until pink.',
      'Toss in zucchini and tomatoes; cook 3–4 minutes until zucchini is tender-crisp.',
      'Finish with fresh lemon juice and serve immediately.',
    ],
  },
  {
    id: 'veggie-stirfry-bowl',
    title: 'Crispy Garden Vegetable Stir-Fry',
    category: 'Vegetable',
    emoji: '🥦',
    prepTime: '10 min',
    cookTime: '10 min',
    servings: 2,
    difficulty: 'Easy',
    ingredients: ['broccoli', 'carrot', 'bell pepper', 'mushroom', 'onion', 'cabbage', 'garlic'],
    pantryStaples: ['Soy sauce', 'Sesame or olive oil', 'Ginger (optional)'],
    steps: [
      'Wash and chop all available vegetables into uniform bite-sized pieces.',
      'Heat oil in a large skillet over medium-high heat and sauté minced garlic for 30 seconds.',
      'Add harder veggies first (carrots, broccoli) for 3 minutes, then add peppers, mushrooms, and cabbage.',
      'Drizzle with 2 tbsp soy sauce and toss vigorously for 2 minutes until glazed and crisp-tender.',
      'Serve warm on its own or over steamed rice.',
    ],
  },
  {
    id: 'avocado-tomato-toast',
    title: 'Fresh Avocado & Tomato Sourdough Toast',
    category: 'Quick Meal',
    emoji: '🥑',
    prepTime: '5 min',
    cookTime: '4 min',
    servings: 1,
    difficulty: 'Easy',
    ingredients: ['avocado', 'tomato', 'bread', 'sourdough', 'egg', 'lemon'],
    pantryStaples: ['Olive oil', 'Salt & pepper', 'Chili flakes'],
    steps: [
      'Toast slices of sourdough bread until golden and crisp.',
      'Mash ripe avocado in a bowl with a squeeze of lemon juice, salt, and black pepper.',
      'Spread avocado generously over the warm toast and top with diced fresh tomatoes.',
      'Optional: top with a fried or poached egg and a drizzle of olive oil.',
    ],
  },
  {
    id: 'berry-yogurt-parfait',
    title: 'Fresh Berry, Apple & Greek Yogurt Bowl',
    category: 'Fruit',
    emoji: '🍓',
    prepTime: '5 min',
    cookTime: '0 min',
    servings: 1,
    difficulty: 'Easy',
    ingredients: ['strawberry', 'berry', 'apple', 'banana', 'yogurt', 'honey'],
    pantryStaples: ['Granola or oats', 'Cinnamon (optional)'],
    steps: [
      'Wash strawberries and dice apple or slice banana into bite-sized pieces.',
      'Spoon chilled Greek yogurt into a serving bowl.',
      'Arrange fresh fruit on top and sprinkle with granola or oats.',
      'Drizzle with honey and a pinch of cinnamon, then enjoy fresh.',
    ],
  },
  {
    id: 'tropical-fruit-smoothie',
    title: 'Energizing Fruit Smoothie',
    category: 'Fruit',
    emoji: '🍌',
    prepTime: '5 min',
    cookTime: '0 min',
    servings: 2,
    difficulty: 'Easy',
    ingredients: ['banana', 'strawberry', 'mango', 'apple', 'orange', 'milk', 'yogurt'],
    pantryStaples: ['Ice cubes', 'Water or milk'],
    steps: [
      'Peel and slice bananas, mangoes, or oranges; wash berries.',
      'Add all fruit, 1 cup milk or yogurt, and a handful of ice cubes to a blender.',
      'Blend on high for 45–60 seconds until completely smooth and creamy.',
      'Pour into glasses and serve chilled.',
    ],
  },
];

export interface MatchedRecipe {
  recipe: Recipe;
  matchedIngredients: string[];
  missingIngredients: string[];
  matchScore: number; // 0..100
}

export function matchRecipesToItems(items: ReceiptItem[]): MatchedRecipe[] {
  const itemNames = items.map((i) => i.itemName.toLowerCase());

  return RECIPE_CATALOG.map((recipe) => {
    const matched: string[] = [];
    const missing: string[] = [];

    for (const ing of recipe.ingredients) {
      const found = itemNames.some((name) => name.includes(ing));
      if (found) matched.push(ing);
      else missing.push(ing);
    }

    const matchScore =
      recipe.ingredients.length > 0
        ? Math.round((matched.length / recipe.ingredients.length) * 100)
        : 0;

    return {
      recipe,
      matchedIngredients: matched,
      missingIngredients: missing,
      matchScore,
    };
  }).sort((a, b) => b.matchScore - a.matchScore);
}
