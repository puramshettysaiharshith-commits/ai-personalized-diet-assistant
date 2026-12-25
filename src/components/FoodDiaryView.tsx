import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { api, formatMealType } from '../api';
import type { DailyHistoryRow, FoodItem, MealRecord, MealType, NutritionTotals } from '../types';

interface FoodDiaryViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  refreshKey: number;
  onMutated: () => void;
}

export function FoodDiaryView({ selectedDate, onSelectDate, refreshKey, onMutated }: FoodDiaryViewProps) {
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [totals, setTotals] = useState<NutritionTotals | null>(null);
  const [history, setHistory] = useState<DailyHistoryRow[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [dietFilter, setDietFilter] = useState('');

  const [tab, setTab] = useState<'catalog' | 'custom'>('catalog');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [mealSlot, setMealSlot] = useState<MealType>('lunch');
  const [multiplier, setMultiplier] = useState(1);

  // Custom meal fields
  const [customName, setCustomName] = useState('');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customFiber, setCustomFiber] = useState('');
  const [customGrams, setCustomGrams] = useState('200');

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getMeals(selectedDate), api.getMealHistory(14)])
      .then(([mRes, hRes]) => {
        if (!cancelled) {
          setMeals(mRes.meals);
          setTotals(mRes.totals);
          setHistory(hRes.history);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load diary.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    const handle = setTimeout(() => {
      api
        .getFoods(searchQuery, dietFilter)
        .then((res) => {
          if (!cancelled) setFoods(res.foods);
        })
        .catch(() => {});
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [searchQuery, dietFilter]);

  async function handleAddCatalogFood(e: FormEvent) {
    e.preventDefault();
    if (!selectedFood) return;
    setSaving(true);
    setError(null);
    try {
      await api.addMeal({
        foodId: selectedFood.id,
        mealName: selectedFood.name,
        mealType: mealSlot,
        entryDate: selectedDate,
        servingMultiplier: multiplier,
        servingGrams: Math.round(selectedFood.servingGrams * multiplier),
        calories: Math.round(selectedFood.calories * multiplier),
        proteinG: Number((selectedFood.proteinG * multiplier).toFixed(1)),
        carbsG: Number((selectedFood.carbsG * multiplier).toFixed(1)),
        fatG: Number((selectedFood.fatG * multiplier).toFixed(1)),
        fiberG: Number((selectedFood.fiberG * multiplier).toFixed(1)),
        sugarG: Number((selectedFood.sugarG * multiplier).toFixed(1)),
        sodiumMg: Math.round(selectedFood.sodiumMg * multiplier),
        vitaminCMg: Number((selectedFood.vitaminCMg * multiplier).toFixed(1)),
        ironMg: Number((selectedFood.ironMg * multiplier).toFixed(1)),
        calciumMg: Math.round(selectedFood.calciumMg * multiplier),
        potassiumMg: Math.round(selectedFood.potassiumMg * multiplier),
        source: 'manual',
        notes: `${multiplier}× ${selectedFood.servingUnit}`,
      });
      setSelectedFood(null);
      setMultiplier(1);
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add food entry.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCustomMeal(e: FormEvent) {
    e.preventDefault();
    if (!customName.trim() || !Number.isFinite(Number(customCalories))) {
      setError('Enter a meal name and calorie value.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.addMeal({
        foodId: null,
        mealName: customName.trim(),
        mealType: mealSlot,
        entryDate: selectedDate,
        servingMultiplier: 1,
        servingGrams: Number(customGrams) || 200,
        calories: Math.max(0, Number(customCalories) || 0),
        proteinG: Math.max(0, Number(customProtein) || 0),
        carbsG: Math.max(0, Number(customCarbs) || 0),
        fatG: Math.max(0, Number(customFat) || 0),
        fiberG: Math.max(0, Number(customFiber) || 0),
        source: 'manual',
        notes: 'Custom manual entry',
      });
      setCustomName('');
      setCustomCalories('');
      setCustomProtein('');
      setCustomCarbs('');
      setCustomFat('');
      setCustomFiber('');
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add custom meal.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await api.deleteMeal(id);
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete meal.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6 page-enter">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800" role="alert">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add Meal Panel */}
        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#111915]">Add meal to {selectedDate}</h2>
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#EEF3EE] p-1">
            <button
              type="button"
              onClick={() => setTab('catalog')}
              className={`rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'catalog' ? 'bg-white text-[#111915] shadow-xs' : 'text-[#4B5D53]'
              }`}
            >
              Food catalog
            </button>
            <button
              type="button"
              onClick={() => setTab('custom')}
              className={`rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'custom' ? 'bg-white text-[#111915] shadow-xs' : 'text-[#4B5D53]'
              }`}
            >
              Custom entry
            </button>
          </div>

          {tab === 'catalog' ? (
            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#66786E]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search idli, dal, oats, salmon..."
                    className="w-full rounded-lg border border-[#C5D4C5] pl-8 pr-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <select
                  value={dietFilter}
                  onChange={(e) => setDietFilter(e.target.value)}
                  className="rounded-lg border border-[#C5D4C5] bg-white px-2.5 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                >
                  <option value="">All diets</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="non-vegetarian">Non-veg</option>
                </select>
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-[#EEF3EE] rounded-lg border border-[#DCE6DC]">
                {foods.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#66786E]">No matching foods found.</div>
                ) : (
                  foods.map((f) => {
                    const active = selectedFood?.id === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setSelectedFood(f);
                          setMultiplier(1);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                          active ? 'bg-[#E7F6EC]' : 'hover:bg-[#F6F9F6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[#111915]">{f.name}</div>
                          <div className="text-[#66786E] truncate">
                            {f.servingUnit} · {f.dietType}
                          </div>
                        </div>
                        <span className="font-mono text-[#143624] tabular-nums whitespace-nowrap shrink-0">
                          {f.calories} kcal
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedFood && (
                <form onSubmit={handleAddCatalogFood} className="space-y-3 rounded-lg border border-[#BBDDC5] bg-[#F6F9F6] p-3.5">
                  <div className="text-xs font-semibold text-[#143624]">{selectedFood.name}</div>
                  <div className="text-[11px] font-mono text-[#4B5D53] tabular-nums">
                    {Math.round(selectedFood.calories * multiplier)} kcal · P {(selectedFood.proteinG * multiplier).toFixed(1)}g · C {(selectedFood.carbsG * multiplier).toFixed(1)}g · F {(selectedFood.fatG * multiplier).toFixed(1)}g
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="cat-slot" className="block text-[11px] text-[#4B5D53] mb-1">Meal slot</label>
                      <select
                        id="cat-slot"
                        value={mealSlot}
                        onChange={(e) => setMealSlot(e.target.value as MealType)}
                        className="w-full rounded-md border border-[#C5D4C5] bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="breakfast">Breakfast</option>
                        <option value="lunch">Lunch</option>
                        <option value="snack">Evening snack</option>
                        <option value="dinner">Dinner</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cat-mult" className="block text-[11px] text-[#4B5D53] mb-1">Servings</label>
                      <input
                        id="cat-mult"
                        type="number"
                        min={0.25}
                        max={6}
                        step={0.25}
                        value={multiplier}
                        onChange={(e) => setMultiplier(Math.max(0.25, Number(e.target.value) || 1))}
                        className="w-full rounded-md border border-[#C5D4C5] bg-white px-2 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#15803D] py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    Add to diary
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleAddCustomMeal} className="mt-4 space-y-3">
              <div>
                <label htmlFor="cust-name" className="block text-xs font-medium text-[#334139] mb-1">Meal name</label>
                <input
                  id="cust-name"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Homemade veggie wrap"
                  className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cust-slot" className="block text-xs font-medium text-[#334139] mb-1">Meal slot</label>
                  <select
                    id="cust-slot"
                    value={mealSlot}
                    onChange={(e) => setMealSlot(e.target.value as MealType)}
                    className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3 py-2 text-xs"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="snack">Evening snack</option>
                    <option value="dinner">Dinner</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cust-cal" className="block text-xs font-medium text-[#334139] mb-1">Calories (kcal)</label>
                  <input
                    id="cust-cal"
                    type="number"
                    min={0}
                    value={customCalories}
                    onChange={(e) => setCustomCalories(e.target.value)}
                    placeholder="320"
                    className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="cust-pro" className="block text-xs font-medium text-[#334139] mb-1">Protein (g)</label>
                  <input id="cust-pro" type="number" step="0.1" min={0} value={customProtein} onChange={(e) => setCustomProtein(e.target.value)} placeholder="14" className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums" />
                </div>
                <div>
                  <label htmlFor="cust-carb" className="block text-xs font-medium text-[#334139] mb-1">Carbs (g)</label>
                  <input id="cust-carb" type="number" step="0.1" min={0} value={customCarbs} onChange={(e) => setCustomCarbs(e.target.value)} placeholder="38" className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums" />
                </div>
                <div>
                  <label htmlFor="cust-fat" className="block text-xs font-medium text-[#334139] mb-1">Fat (g)</label>
                  <input id="cust-fat" type="number" step="0.1" min={0} value={customFat} onChange={(e) => setCustomFat(e.target.value)} placeholder="11" className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums" />
                </div>
                <div>
                  <label htmlFor="cust-fib" className="block text-xs font-medium text-[#334139] mb-1">Fiber (g)</label>
                  <input id="cust-fib" type="number" step="0.1" min={0} value={customFiber} onChange={(e) => setCustomFiber(e.target.value)} placeholder="6" className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums" />
                </div>
                <div className="col-span-2">
                  <label htmlFor="cust-g" className="block text-xs font-medium text-[#334139] mb-1">Estimated weight (g)</label>
                  <input id="cust-g" type="number" min={1} value={customGrams} onChange={(e) => setCustomGrams(e.target.value)} className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums" />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#15803D] py-2.5 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save custom meal
              </button>
            </form>
          )}
        </section>

        {/* Entries for Selected Date */}
        <section className="rounded-xl border border-[#DCE6DC] bg-white lg:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF3EE] px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#111915]">Food diary · {selectedDate}</h2>
              {totals && (
                <p className="font-mono text-xs text-[#4B5D53] tabular-nums mt-0.5">
                  {totals.calories} kcal · P {totals.proteinG}g · C {totals.carbsG}g · F {totals.fatG}g · Fiber {totals.fiberG}g
                </p>
              )}
            </div>
          </div>

          {meals.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-10 text-sm text-[#66786E]">
              No entries logged for {selectedDate}. Select a food from the catalog to add your first meal.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EEF3EE] text-xs font-medium text-[#66786E]">
                  <tr>
                    <th className="py-3 pl-6 pr-3">Meal</th>
                    <th className="py-3 px-3">Slot</th>
                    <th className="py-3 px-3 text-right">kcal</th>
                    <th className="py-3 px-3 text-right">P / C / F</th>
                    <th className="py-3 pl-3 pr-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EE]">
                  {meals.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F8FBF8]">
                      <td className="py-3 pl-6 pr-3">
                        <div className="font-medium text-[#111915]">{m.mealName}</div>
                        <div className="text-xs text-[#66786E]">
                          {m.servingGrams} g · {m.source === 'ai_scan' ? 'Photo scan' : m.source === 'diet_plan' ? 'Diet plan' : 'Manual'}
                          {m.aiConfidence != null ? ` · ${Math.round(m.aiConfidence * 100)}% conf.` : ''}
                          {m.aiCorrected ? ' · Corrected' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#4B5D53] whitespace-nowrap">{formatMealType(m.mealType)}</td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-medium text-[#111915] tabular-nums">{m.calories}</td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums whitespace-nowrap">
                        {m.proteinG} / {m.carbsG} / {m.fatG}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(m.id)}
                          disabled={deletingId === m.id}
                          aria-label={`Delete ${m.mealName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#66786E] hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 14-day Daily History Rollup */}
      <section className="rounded-xl border border-[#DCE6DC] bg-white">
        <div className="border-b border-[#EEF3EE] px-6 py-4">
          <h3 className="font-display text-base font-semibold text-[#111915]">Recent daily history</h3>
          <p className="text-xs text-[#66786E]">Select any date to inspect or update its logged meals</p>
        </div>
        {history.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#66786E]">No historical entries yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EEF3EE] text-xs font-medium text-[#66786E]">
                <tr>
                  <th className="py-3 pl-6 pr-3">Date</th>
                  <th className="py-3 px-3 text-right">Entries</th>
                  <th className="py-3 px-3 text-right">Calories</th>
                  <th className="py-3 px-3 text-right">Protein</th>
                  <th className="py-3 px-3 text-right">Carbs</th>
                  <th className="py-3 px-3 text-right">Fat</th>
                  <th className="py-3 pl-3 pr-6 text-right">Fiber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EE]">
                {history.map((row) => (
                  <tr
                    key={row.date}
                    onClick={() => onSelectDate(row.date)}
                    className={`cursor-pointer transition-colors ${
                      row.date === selectedDate ? 'bg-[#E7F6EC]' : 'hover:bg-[#F8FBF8]'
                    }`}
                  >
                    <td className="py-2.5 pl-6 pr-3 font-mono text-xs font-medium text-[#111915] tabular-nums">
                      {row.date}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">{row.mealCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-medium text-[#15803D] tabular-nums">{row.calories} kcal</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">{row.proteinG}g</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">{row.carbsG}g</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">{row.fatG}g</td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-mono text-xs text-[#4B5D53] tabular-nums">{row.fiberG}g</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
