import { useEffect, useState } from 'react';
import { Check, Droplets, Loader2, Plus, RefreshCw } from 'lucide-react';
import { api, formatMealType, formatReadableDiet, formatReadableGoal } from '../api';
import type { DietPlan, MealType, UserProfile } from '../types';
import { FoodImage } from './FoodImage';

interface DietPlannerViewProps {
  profile: UserProfile;
  selectedDate: string;
  onMealLogged: () => void;
}

const SLOT_IMAGES: Record<MealType, string> = {
  breakfast: '/src/assets/images/meal_breakfast_oats_1798186073527.jpg',
  lunch: '/src/assets/images/meal_lunch_salad_1798186073773.jpg',
  snack: '/src/assets/images/hero_healthy_bowl_1798186071484.jpg',
  dinner: '/src/assets/images/meal_dinner_plate_1798186072962.jpg',
};

export function DietPlannerView({ profile, selectedDate, onMealLogged }: DietPlannerViewProps) {
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingMode, setGeneratingMode] = useState<'ai' | 'engine' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loggedKeys, setLoggedKeys] = useState<Set<string>>(new Set());
  const [loggingKey, setLoggingKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getDietPlan()
      .then((res) => {
        if (!cancelled) setPlan(res.plan);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load saved diet plan.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleGenerate(mode: 'ai' | 'engine') {
    setGeneratingMode(mode);
    setError(null);
    setLoggedKeys(new Set());
    try {
      const res = await api.generateDietPlan(mode);
      setPlan(res.plan);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} You can also generate a rule-based plan directly from the reference catalog.`
          : 'Could not generate diet plan.'
      );
    } finally {
      setGeneratingMode(null);
    }
  }

  async function handleLogPlannedMeal(meal: DietPlan['meals'][number], key: string) {
    setLoggingKey(key);
    setError(null);
    try {
      await api.addMeal({
        foodId: meal.foodId,
        mealName: meal.name,
        mealType: meal.mealType,
        entryDate: selectedDate,
        servingMultiplier: meal.servingMultiplier,
        servingGrams: 200,
        calories: meal.calories,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        fiberG: meal.fiberG,
        source: 'diet_plan',
        notes: `Logged from personalized plan (${meal.servingDescription})`,
      });
      setLoggedKeys((prev) => new Set(prev).add(key));
      onMealLogged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log planned meal.');
    } finally {
      setLoggingKey(null);
    }
  }

  return (
    <div className="space-y-6 page-enter">
      {/* Header & Controls */}
      <section className="rounded-xl border border-[#DCE6DC] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111915]">
              Personalized daily meal plan
            </h2>
            <p className="mt-1 text-xs text-[#4B5D53] tabular-nums">
              {formatReadableDiet(profile.dietaryPreference)} · {formatReadableGoal(profile.fitnessGoal)} ·{' '}
              {profile.dailyCalorieTarget} kcal target · {profile.proteinTargetG}g protein
              {profile.restrictions ? ` · Avoiding: ${profile.restrictions}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleGenerate('ai')}
              disabled={generatingMode !== null}
              className="inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {generatingMode === 'ai' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Generate personalized AI plan
            </button>
            <button
              type="button"
              onClick={() => handleGenerate('engine')}
              disabled={generatingMode !== null}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C5D4C5] bg-white px-4 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {generatingMode === 'engine' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Quick catalog plan
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800" role="alert">
            {error}
          </div>
        )}
      </section>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-xl border border-[#DCE6DC] bg-white" />
          ))}
        </div>
      ) : !plan ? (
        <div className="rounded-xl border border-dashed border-[#C5D4C5] bg-white p-12 text-center">
          <h3 className="font-display text-base font-semibold text-[#111915]">No meal plan generated yet</h3>
          <p className="mt-1.5 text-sm text-[#4B5D53]">
            Create a tailored breakfast, lunch, evening snack, and dinner schedule aligned to your profile.
          </p>
          <button
            type="button"
            onClick={() => handleGenerate('ai')}
            className="mt-5 rounded-lg bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] cursor-pointer"
          >
            Generate my first plan
          </button>
        </div>
      ) : (
        <>
          {/* Plan Totals Summary */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-[#DCE6DC] bg-white p-5 lg:col-span-8">
              <div className="text-xs font-medium text-[#15803D]">
                {plan.source === 'ai' ? 'AI-generated plan' : 'Catalog engine plan'} · Created {plan.planDate}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#334139]">{plan.summary}</p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-[#111915] tabular-nums">
                <span>Total {plan.totals.calories} kcal</span>
                <span>Protein {plan.totals.proteinG}g</span>
                <span>Carbs {plan.totals.carbsG}g</span>
                <span>Fat {plan.totals.fatG}g</span>
                <span>Fiber {plan.totals.fiberG}g</span>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-[#DCE6DC] bg-[#E7F6EC] p-5 lg:col-span-4">
              <Droplets className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
              <div>
                <div className="text-xs font-semibold text-[#143624]">Hydration reminder</div>
                <p className="mt-1 text-xs leading-relaxed text-[#2F523D]">{plan.hydrationTip}</p>
              </div>
            </div>
          </div>

          {/* Meal Cards Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {plan.meals.map((meal, idx) => {
              const key = `${meal.mealType}-${idx}-${meal.name}`;
              const isLogged = loggedKeys.has(key);
              return (
                <article
                  key={key}
                  className="overflow-hidden rounded-xl border border-[#DCE6DC] bg-white flex flex-col"
                >
                  <div className="grid grid-cols-12 items-stretch flex-1">
                    <div className="col-span-4 bg-[#F6F9F6] relative min-h-[140px]">
                      <FoodImage
                        src={SLOT_IMAGES[meal.mealType] ?? SLOT_IMAGES.lunch}
                        alt={meal.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="col-span-8 p-4 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-medium text-[#15803D]">
                          {formatMealType(meal.mealType)} · {meal.suggestedTime}
                        </div>
                        <h3 className="mt-1 font-display text-base font-semibold text-[#111915]">
                          {meal.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#66786E]">{meal.servingDescription}</p>
                        <p className="mt-2 text-xs leading-relaxed text-[#4B5D53]">{meal.rationale}</p>
                      </div>

                      <div className="mt-3 border-t border-[#EEF3EE] pt-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#111915] tabular-nums">
                          {meal.calories} kcal · P {meal.proteinG}g
                        </span>
                        <button
                          type="button"
                          disabled={loggingKey === key || isLogged}
                          onClick={() => handleLogPlannedMeal(meal, key)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isLogged
                              ? 'bg-[#E7F6EC] text-[#14532D]'
                              : 'border border-[#C5D4C5] bg-white text-[#143624] hover:bg-[#EEF3EE]'
                          }`}
                        >
                          {loggingKey === key ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isLogged ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Logged
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              Log meal
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
