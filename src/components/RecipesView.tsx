import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { ReceiptItem, ViewMode } from '../types';
import { matchRecipesToItems } from '../utils/recipeEngine';

interface Props {
  items: ReceiptItem[];
  onNavigate: (view: ViewMode) => void;
}

export const RecipesView: React.FC<Props> = ({ items, onNavigate }) => {
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  // Filter out non-food payment rows if any, or use all purchased items
  const activeItems = useMemo(() => {
    if (selectedIds === null) return items;
    return items.filter((i) => selectedIds.includes(i.id));
  }, [items, selectedIds]);

  const matched = useMemo(() => matchRecipesToItems(activeItems), [activeItems]);
  const selectedRecipe =
    matched.find((m) => m.recipe.id === activeRecipeId) ?? matched[0];

  const toggleItem = (id: string) => {
    const current = selectedIds ?? items.map((i) => i.id);
    if (current.includes(id)) {
      setSelectedIds(current.filter((x) => x !== id));
    } else {
      setSelectedIds([...current, id]);
    }
  };

  const toggleStep = (recipeId: string, idx: number) => {
    const key = `${recipeId}-${idx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 p-5 text-white shadow-lg shadow-orange-500/15 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-bold sm:text-lg">
              Smart Chef — Dish &amp; Recipe Suggestions
            </h2>
            <p className="mt-0.5 text-xs text-orange-50">
              Automatically suggests dishes and step-by-step recipes from the vegetables, fruits, meat, and groceries you purchased.
            </p>
          </div>
        </div>
        {items.length === 0 && (
          <button
            onClick={() => onNavigate('scanner')}
            className="shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-bold text-orange-600 shadow-sm hover:bg-orange-50"
          >
            Scan Groceries First
          </button>
        )}
      </div>

      {/* Purchased Ingredients Selector */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Your Purchased Ingredients ({activeItems.length} selected)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any item to include or exclude it from dish matching
            </p>
          </div>
          {selectedIds !== null && (
            <button
              onClick={() => setSelectedIds(null)}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Select All
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <p className="text-xs text-slate-400">
            No purchased items found yet. Scan a grocery bill in <strong>Items Table</strong> or identify food with <strong>Food Vision AI</strong>!
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {items.slice(0, 24).map((item) => {
              const isSelected = selectedIds === null || selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'border-orange-400 bg-orange-50 text-orange-800 dark:border-orange-500/60 dark:bg-orange-500/15 dark:text-orange-300'
                      : 'border-slate-200 bg-slate-50 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <span>{item.itemName}</span>
                  <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
                    {item.foodGroup}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main 2-Col: Suggested Dishes List + Step-by-Step Recipe */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Ranked Dish Cards */}
        <div className="space-y-3">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-orange-500" />
            Recommended Dishes
          </h3>
          {matched.map(({ recipe, matchedIngredients, matchScore }) => {
            const active = selectedRecipe?.recipe.id === recipe.id;
            return (
              <button
                key={recipe.id}
                onClick={() => setActiveRecipeId(recipe.id)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-orange-500 bg-orange-50/70 shadow-sm dark:border-orange-500 dark:bg-orange-500/10'
                    : 'border-slate-200/80 bg-white hover:border-orange-300 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <span className="text-3xl leading-none">{recipe.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {recipe.title}
                    </p>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        matchScore >= 50
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {matchScore}% match
                    </span>
                    <span className="text-slate-400">{recipe.prepTime} prep</span>
                  </div>
                  {matchedIngredients.length > 0 && (
                    <p className="mt-1.5 truncate text-[11px] text-emerald-700 dark:text-emerald-400">
                      Have: {matchedIngredients.join(', ')}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Step-by-Step Cooking Guide */}
        {selectedRecipe && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-3xl dark:bg-orange-500/15">
                  {selectedRecipe.recipe.emoji}
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                    {selectedRecipe.recipe.category}
                  </span>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {selectedRecipe.recipe.title}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 dark:bg-slate-800">
                  <Clock className="h-3.5 w-3.5 text-orange-500" />
                  Prep {selectedRecipe.recipe.prepTime} • Cook {selectedRecipe.recipe.cookTime}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 dark:bg-slate-800">
                  <Users className="h-3.5 w-3.5 text-indigo-500" />
                  {selectedRecipe.recipe.servings} servings
                </span>
              </div>
            </div>

            {/* Ingredients Breakdown */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-500/10">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  In Your Basket ({selectedRecipe.matchedIngredients.length})
                </p>
                {selectedRecipe.matchedIngredients.length === 0 ? (
                  <p className="text-xs text-slate-500">None matched yet — check items above.</p>
                ) : (
                  <ul className="space-y-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {selectedRecipe.matchedIngredients.map((ing) => (
                      <li key={ing} className="flex items-center gap-1.5 capitalize">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {ing}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Also Needed / Pantry Staples
                </p>
                <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {selectedRecipe.missingIngredients.map((ing) => (
                    <li key={ing} className="capitalize">• {ing}</li>
                  ))}
                  {selectedRecipe.recipe.pantryStaples.map((s) => (
                    <li key={s} className="text-slate-500">• {s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="mt-6">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <UtensilsCrossed className="h-4 w-4 text-orange-500" />
                Step-by-Step Instructions (click steps as you cook)
              </h3>
              <ol className="space-y-3">
                {selectedRecipe.recipe.steps.map((step, idx) => {
                  const done = Boolean(checkedSteps[`${selectedRecipe.recipe.id}-${idx}`]);
                  return (
                    <li
                      key={idx}
                      onClick={() => toggleStep(selectedRecipe.recipe.id, idx)}
                      className={`flex cursor-pointer items-start gap-3.5 rounded-xl border p-3.5 transition ${
                        done
                          ? 'border-emerald-200 bg-emerald-50/60 text-slate-400 line-through dark:border-emerald-900/50 dark:bg-emerald-500/10'
                          : 'border-slate-200 bg-white hover:border-orange-300 dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <p className="text-sm leading-relaxed">{step}</p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
