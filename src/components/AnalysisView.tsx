import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { api, formatMealType } from '../api';
import type { AnalysisData, FoodSwap } from '../types';

interface AnalysisViewProps {
  selectedDate: string;
  refreshKey: number;
}

const MACRO_COLORS = ['#15803D', '#0F766E', '#65A30D'];

export function AnalysisView({ selectedDate, refreshKey }: AnalysisViewProps) {
  const [days, setDays] = useState(7);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [swaps, setSwaps] = useState<FoodSwap[]>([]);
  const [tips, setTips] = useState<Array<{ title: string; body: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([api.getAnalysis(days, selectedDate), api.getSuggestions()])
      .then(([an, sug]) => {
        if (!cancelled) {
          setAnalysis(an);
          setSwaps(sug.swaps);
          setTips(sug.tips);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load nutrition analysis.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days, selectedDate, refreshKey]);

  if (loading && !analysis) {
    return (
      <div className="space-y-6">
        <div className="h-64 animate-pulse rounded-xl border border-[#DCE6DC] bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-[#DCE6DC] bg-white" />
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800" role="alert">
        {error ?? 'Analysis unavailable.'}
      </div>
    );
  }

  const macroChartData = analysis.macroCalorieShare.filter((m) => m.calories > 0);
  const mealSlotData = analysis.mealTypeBreakdown.map((m) => ({
    label: formatMealType(m.mealType),
    avgCalories: m.avgCalories,
  }));

  return (
    <div className="space-y-6 page-enter">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111915]">Intake averages and trends</h2>
          <p className="text-xs text-[#66786E] tabular-nums">
            {analysis.loggedDays} active {analysis.loggedDays === 1 ? 'day' : 'days'} · {analysis.totalMeals} logged meals ending {selectedDate}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#EEF3EE] p-1">
          {[7, 14, 30].map((windowDays) => (
            <button
              key={windowDays}
              type="button"
              onClick={() => setDays(windowDays)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                days === windowDays ? 'bg-white text-[#111915] shadow-xs' : 'text-[#4B5D53] hover:text-[#111915]'
              }`}
            >
              {windowDays} days
            </button>
          ))}
        </div>
      </div>

      {/* Averages Summary Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#DCE6DC] bg-[#DCE6DC] lg:grid-cols-5">
        {[
          { label: 'Avg calories', val: `${analysis.dailyAverage.calories}`, unit: 'kcal', sub: `Goal ${analysis.macroTargets.calories}` },
          { label: 'Avg protein', val: `${analysis.dailyAverage.proteinG}`, unit: 'g', sub: `Goal ${analysis.macroTargets.proteinG}g` },
          { label: 'Avg carbs', val: `${analysis.dailyAverage.carbsG}`, unit: 'g', sub: `Goal ${analysis.macroTargets.carbsG}g` },
          { label: 'Avg fat', val: `${analysis.dailyAverage.fatG}`, unit: 'g', sub: `Goal ${analysis.macroTargets.fatG}g` },
          { label: 'Avg fiber', val: `${analysis.dailyAverage.fiberG}`, unit: 'g', sub: `Sugar ${analysis.dailyAverage.sugarG}g` },
        ].map((item) => (
          <div key={item.label} className="bg-white p-4">
            <div className="text-xs font-medium text-[#66786E]">{item.label}</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#111915] tabular-nums">
              {item.val}
              <span className="ml-1 text-xs font-normal text-[#66786E]">{item.unit}</span>
            </div>
            <div className="mt-0.5 text-xs text-[#4B5D53] tabular-nums">{item.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-[#111915]">Macro calorie distribution</h3>
          <p className="text-xs text-[#66786E]">Average share of daily energy</p>
          {macroChartData.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#66786E]">Log meals to view distribution.</div>
          ) : (
            <div className="mt-2 flex flex-col items-center sm:flex-row sm:gap-4">
              <div className="h-52 w-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={macroChartData}
                      dataKey="calories"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {macroChartData.map((entry, idx) => (
                        <Cell key={entry.name} fill={MACRO_COLORS[idx % MACRO_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [`${Number(value ?? 0)} kcal`, 'Daily avg']}
                      contentStyle={{ borderRadius: '10px', border: '1px solid #DCE6DC', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-3">
                {macroChartData.map((m, idx) => {
                  const total = macroChartData.reduce((s, x) => s + x.calories, 0) || 1;
                  const pct = Math.round((m.calories / total) * 100);
                  return (
                    <div key={m.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: MACRO_COLORS[idx % MACRO_COLORS.length] }}
                        />
                        <span className="font-medium text-[#111915]">{m.name}</span>
                      </div>
                      <span className="font-mono text-[#4B5D53] tabular-nums">
                        {m.grams} g · {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-base font-semibold text-[#111915]">Daily calorie trend</h3>
          <p className="text-xs text-[#66786E]">Rolling {days}-day intake window</p>
          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analysis.series} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="calFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803D" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#15803D" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EFE6" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#4B5D53', fontSize: 11 }} axisLine={{ stroke: '#DCE6DC' }} tickLine={false} />
                <YAxis tick={{ fill: '#4B5D53', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${Number(value ?? 0)} kcal`, 'Calories']}
                  contentStyle={{ borderRadius: '10px', border: '1px solid #DCE6DC', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="calories" stroke="#15803D" strokeWidth={2} fill="url(#calFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Micronutrients & Meal Timing */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-base font-semibold text-[#111915]">Vitamins, minerals, and limits</h3>
          <p className="text-xs text-[#66786E]">Daily average vs general adult reference intake</p>
          <div className="mt-5 space-y-4">
            {analysis.micronutrients.map((m) => {
              const pct = m.reference > 0 ? Math.min(100, Math.round((m.average / m.reference) * 100)) : 0;
              const isHighLimit = Boolean(m.isLimit && m.average > m.reference);
              return (
                <div key={m.key}>
                  <div className="flex items-baseline justify-between text-xs mb-1">
                    <span className="font-medium text-[#111915]">
                      {m.label}
                      {m.isLimit ? ' (upper limit)' : ''}
                    </span>
                    <span className="font-mono text-[#4B5D53] tabular-nums">
                      {m.average} / {m.reference} {m.unit} ({Math.round((m.average / m.reference) * 100)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF3EE]">
                    <div
                      className={`h-full rounded-full ${isHighLimit ? 'bg-[#B45309]' : 'bg-[#15803D]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-[#111915]">Calories by meal slot</h3>
          <p className="text-xs text-[#66786E]">Average per active logged day</p>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mealSlotData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EFE6" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#4B5D53', fontSize: 11 }} axisLine={{ stroke: '#DCE6DC' }} tickLine={false} />
                <YAxis tick={{ fill: '#4B5D53', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${Number(value ?? 0)} kcal`, 'Avg calories']}
                  contentStyle={{ borderRadius: '10px', border: '1px solid #DCE6DC', fontSize: '12px' }}
                />
                <Bar dataKey="avgCalories" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Healthier Food Swaps */}
      <section className="rounded-xl border border-[#DCE6DC] bg-white p-6">
        <h3 className="font-display text-base font-semibold text-[#111915]">Healthier food swaps</h3>
        <p className="mt-0.5 text-xs text-[#66786E]">
          Filtered for your dietary preference with side-by-side reference nutrient differences
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {swaps.map((s) => (
            <div key={s.id} className="rounded-xl border border-[#DCE6DC] bg-[#F6F9F6] p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#111915]">
                <span className="text-[#4B5D53] font-normal">{s.from.name}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#15803D]" />
                <span className="text-[#143624]">{s.to.name}</span>
              </div>
              <div className="mt-2 font-mono text-xs text-[#15803D] tabular-nums">
                {s.deltas.calories <= 0 ? `${s.deltas.calories} kcal` : `+${s.deltas.calories} kcal`}
                {s.deltas.proteinG !== 0 && ` · ${s.deltas.proteinG > 0 ? '+' : ''}${s.deltas.proteinG}g protein`}
                {s.deltas.fiberG !== 0 && ` · ${s.deltas.fiberG > 0 ? '+' : ''}${s.deltas.fiberG}g fiber`}
                {s.deltas.sugarG < 0 && ` · ${s.deltas.sugarG}g sugar`}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4B5D53]">{s.reason}</p>
              <p className="mt-1.5 text-xs text-[#66786E]">Tip: {s.tip}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Practical Tips */}
      <section className="rounded-xl border border-[#DCE6DC] bg-white p-6">
        <h3 className="font-display text-base font-semibold text-[#111915]">Everyday healthy eating habits</h3>
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {tips.map((t, i) => (
            <div key={t.title} className="border-t border-[#C5D4C5] pt-3">
              <div className="font-mono text-xs text-[#15803D]">0{i + 1}</div>
              <h4 className="mt-1 text-sm font-semibold text-[#111915]">{t.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-[#4B5D53]">{t.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
