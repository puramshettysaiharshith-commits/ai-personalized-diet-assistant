import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Camera, Plus, Trash2, Loader2 } from 'lucide-react';
import { api, formatMealType, formatReadableGoal } from '../api';
import type { AppRoute, DashboardData } from '../types';

interface DashboardViewProps {
  selectedDate: string;
  onNavigate: (route: AppRoute) => void;
  refreshKey: number;
  onMutated: () => void;
}

function ProgressRow({
  label,
  value,
  target,
  unit,
  barColor,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  barColor: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const over = value > target;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs mb-1.5">
        <span className="font-semibold text-[#111915]">{label}</span>
        <span className="font-mono text-[#4B5D53] tabular-nums">
          {value} / {target} {unit}
          <span className="ml-2 text-[#66786E]">({over ? 'above' : `${pct}%`})</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF3EE]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${over ? 'bg-[#B45309]' : barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function DashboardView({ selectedDate, onNavigate, refreshKey, onMutated }: DashboardViewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getDashboard(selectedDate)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, refreshKey]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await api.deleteMeal(id);
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove meal.');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl border border-[#DCE6DC] bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-[#DCE6DC] bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800" role="alert">
        {error ?? 'Dashboard data is unavailable.'}
      </div>
    );
  }

  const { profile, today, weekly, suggestions } = data;
  const calPct = profile.dailyCalorieTarget > 0
    ? Math.min(100, Math.round((today.totals.calories / profile.dailyCalorieTarget) * 100))
    : 0;
  const overTarget = today.remainingCalories < 0;

  return (
    <div className="space-y-6 page-enter">
      {/* Top 4 KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#DCE6DC] bg-[#DCE6DC] lg:grid-cols-4">
        <div className="bg-white p-5">
          <div className="text-xs font-medium text-[#66786E]">Daily calorie target</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#111915] tabular-nums">
            {profile.dailyCalorieTarget}
            <span className="ml-1 text-xs font-normal text-[#66786E]">kcal</span>
          </div>
          <div className="mt-1 text-xs text-[#4B5D53]">{formatReadableGoal(profile.fitnessGoal)}</div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-[#66786E]">Calories consumed</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {today.totals.calories}
            <span className="ml-1 text-xs font-normal text-[#66786E]">kcal</span>
          </div>
          <div className="mt-1 text-xs text-[#4B5D53] tabular-nums">
            {calPct}% of goal · {today.mealCount} {today.mealCount === 1 ? 'entry' : 'entries'}
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-[#66786E]">
            {overTarget ? 'Over daily target' : 'Calories remaining'}
          </div>
          <div
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              overTarget ? 'text-[#B45309]' : 'text-[#111915]'
            }`}
          >
            {Math.abs(today.remainingCalories)}
            <span className="ml-1 text-xs font-normal text-[#66786E]">kcal</span>
          </div>
          <div className="mt-1 text-xs text-[#4B5D53]">
            {overTarget ? 'Slightly above budget' : 'Left for today'}
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-[#66786E]">Days logged</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#111915] tabular-nums">
            {data.loggedDaysCount}
          </div>
          <div className="mt-1 text-xs text-[#4B5D53] tabular-nums">
            Water goal {(profile.waterTargetMl / 1000).toFixed(1)} L/day
          </div>
        </div>
      </div>

      {/* Macro Progress + Weekly Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-base font-semibold text-[#111915]">Macro progress</h2>
            <span className="text-xs text-[#66786E] tabular-nums">{selectedDate}</span>
          </div>
          <div className="space-y-4">
            <ProgressRow
              label="Protein"
              value={today.totals.proteinG}
              target={profile.proteinTargetG}
              unit="g"
              barColor="bg-[#15803D]"
            />
            <ProgressRow
              label="Carbohydrates"
              value={today.totals.carbsG}
              target={profile.carbsTargetG}
              unit="g"
              barColor="bg-[#0F766E]"
            />
            <ProgressRow
              label="Fat"
              value={today.totals.fatG}
              target={profile.fatTargetG}
              unit="g"
              barColor="bg-[#4D7C0F]"
            />
            <ProgressRow
              label="Fiber"
              value={today.totals.fiberG}
              target={profile.fiberTargetG}
              unit="g"
              barColor="bg-[#166534]"
            />
          </div>

          <div className="mt-6 border-t border-[#EEF3EE] pt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              Scan food photo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('diary')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Log meal manually
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#111915]">Weekly calorie intake</h2>
              <p className="text-xs text-[#66786E]">Last 7 days compared against your daily target</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#166534] cursor-pointer whitespace-nowrap shrink-0"
            >
              Full analysis
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EFE6" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#4B5D53', fontSize: 12 }} axisLine={{ stroke: '#DCE6DC' }} tickLine={false} />
                <YAxis tick={{ fill: '#4B5D53', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1F6F1' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DCE6DC',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${Number(value ?? 0)} kcal`, 'Consumed']}
                />
                <ReferenceLine
                  y={profile.dailyCalorieTarget}
                  stroke="#166534"
                  strokeDasharray="4 4"
                  label={{ value: 'Target', position: 'insideTopRight', fill: '#166534', fontSize: 11 }}
                />
                <Bar dataKey="calories" fill="#15803D" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Today's Meals Table + Personalized Suggestions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#DCE6DC] bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#EEF3EE] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-[#111915]">Meals logged</h2>
            <button
              type="button"
              onClick={() => onNavigate('diary')}
              className="text-xs font-semibold text-[#15803D] hover:text-[#166534] cursor-pointer"
            >
              Open food diary
            </button>
          </div>

          {today.meals.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-[#4B5D53]">No meals recorded for {selectedDate} yet.</p>
              <div className="mt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('scanner')}
                  className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Scan first meal
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('diary')}
                  className="rounded-lg border border-[#C5D4C5] px-4 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] cursor-pointer"
                >
                  Add manually
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EEF3EE] text-xs font-medium text-[#66786E]">
                  <tr>
                    <th className="py-3 pl-6 pr-3">Meal</th>
                    <th className="py-3 px-3">Slot</th>
                    <th className="py-3 px-3 text-right">Calories</th>
                    <th className="py-3 px-3 text-right">Protein</th>
                    <th className="py-3 px-3 text-right">Carbs</th>
                    <th className="py-3 px-3 text-right">Fat</th>
                    <th className="py-3 pl-3 pr-6 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EE]">
                  {today.meals.map((meal) => (
                    <tr key={meal.id} className="hover:bg-[#F8FBF8]">
                      <td className="py-3 pl-6 pr-3">
                        <div className="font-medium text-[#111915]">{meal.mealName}</div>
                        <div className="text-xs text-[#66786E]">
                          {meal.servingGrams} g · {meal.source === 'ai_scan' ? 'Photo scan' : meal.source === 'diet_plan' ? 'Diet plan' : 'Manual log'}
                          {meal.aiCorrected ? ' · Corrected' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#4B5D53] whitespace-nowrap">
                        {formatMealType(meal.mealType)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-medium text-[#111915] tabular-nums">
                        {meal.calories}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">
                        {meal.proteinG}g
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">
                        {meal.carbsG}g
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-[#4B5D53] tabular-nums">
                        {meal.fatG}g
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(meal.id)}
                          disabled={deletingId === meal.id}
                          aria-label={`Remove ${meal.mealName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#66786E] hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === meal.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-4">
          <h2 className="font-display text-base font-semibold text-[#111915]">Personalized guidance</h2>
          <p className="mt-0.5 text-xs text-[#66786E]">Based on your logged intake for {selectedDate}</p>
          <ul className="mt-4 divide-y divide-[#EEF3EE]">
            {suggestions.map((tip, idx) => (
              <li key={idx} className="py-3 text-sm leading-relaxed text-[#334139]">
                {tip}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#C5D4C5] bg-[#F6F9F6] px-4 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] cursor-pointer"
          >
            View personalized diet plan
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>
    </div>
  );
}
