import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Loader2, LogOut } from 'lucide-react';
import { api } from '../api';
import type { ActivityLevel, BiologicalSex, DietaryPreference, FitnessGoal, User, UserProfile } from '../types';

interface ProfileViewProps {
  user: User;
  profile: UserProfile;
  onUpdated: (user: User, profile: UserProfile) => void;
  onSignOut: () => void;
}

export function ProfileView({ user, profile, onUpdated, onSignOut }: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [age, setAge] = useState(String(profile.age));
  const [sex, setSex] = useState<BiologicalSex>(profile.sex);
  const [heightCm, setHeightCm] = useState(String(profile.heightCm));
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(profile.dietaryPreference);
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>(profile.fitnessGoal);
  const [restrictions, setRestrictions] = useState(profile.restrictions);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const res = await api.updateProfile({
        fullName: fullName.trim() || user.fullName,
        age: Math.round(Number(age)),
        sex,
        heightCm: Number(heightCm),
        weightKg: Number(weightKg),
        activityLevel,
        dietaryPreference,
        fitnessGoal,
        restrictions,
      });
      onUpdated(res.user, res.profile);
      setSavedMsg('Profile saved and daily nutrition targets recalculated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 page-enter">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="rounded-xl border border-[#DCE6DC] bg-white p-6 space-y-5 lg:col-span-8">
          <div className="border-b border-[#EEF3EE] pb-4">
            <h2 className="font-display text-lg font-semibold text-[#111915]">Profile and dietary settings</h2>
            <p className="text-xs text-[#66786E] mt-0.5">
              {user.email} {user.isDemo ? '· Sample demonstration workspace' : ''}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="pf-name" className="block text-xs font-semibold text-[#334139] mb-1.5">Full name</label>
              <input
                id="pf-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2 text-sm focus:border-[#15803D] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="pf-age" className="block text-xs font-semibold text-[#334139] mb-1.5">Age (years)</label>
              <input id="pf-age" type="number" min={13} max={110} value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2 text-sm tabular-nums" required />
            </div>

            <div>
              <label htmlFor="pf-sex" className="block text-xs font-semibold text-[#334139] mb-1.5">Sex</label>
              <select id="pf-sex" value={sex} onChange={(e) => setSex(e.target.value as BiologicalSex)} className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-sm">
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="pf-height" className="block text-xs font-semibold text-[#334139] mb-1.5">Height (cm)</label>
              <input id="pf-height" type="number" min={100} max={250} step="0.5" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2 text-sm tabular-nums" required />
            </div>

            <div>
              <label htmlFor="pf-weight" className="block text-xs font-semibold text-[#334139] mb-1.5">Weight (kg)</label>
              <input id="pf-weight" type="number" min={25} max={300} step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2 text-sm tabular-nums" required />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pf-activity" className="block text-xs font-semibold text-[#334139] mb-1.5">Activity level</label>
              <select id="pf-activity" value={activityLevel} onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)} className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-sm">
                <option value="sedentary">Sedentary</option>
                <option value="light">Lightly active (1–3 days/week)</option>
                <option value="moderate">Moderately active (3–5 days/week)</option>
                <option value="active">Active (6–7 days/week)</option>
                <option value="very_active">Very active (physical job / heavy training)</option>
              </select>
            </div>

            <div>
              <label htmlFor="pf-diet" className="block text-xs font-semibold text-[#334139] mb-1.5">Dietary preference</label>
              <select id="pf-diet" value={dietaryPreference} onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)} className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-sm">
                <option value="vegetarian">Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="non-vegetarian">Non-vegetarian</option>
              </select>
            </div>

            <div>
              <label htmlFor="pf-goal" className="block text-xs font-semibold text-[#334139] mb-1.5">Fitness goal</label>
              <select id="pf-goal" value={fitnessGoal} onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)} className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-sm">
                <option value="weight_loss">Weight loss (-400 kcal)</option>
                <option value="maintenance">Maintenance</option>
                <option value="weight_gain">Weight gain (+300 kcal)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pf-restrictions" className="block text-xs font-semibold text-[#334139] mb-1.5">Allergies / restrictions</label>
              <input id="pf-restrictions" type="text" value={restrictions} onChange={(e) => setRestrictions(e.target.value)} placeholder="e.g. peanuts, shellfish, lactose" className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2 text-sm" />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800" role="alert">{error}</div>
          )}
          {savedMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-[#BBDDC5] bg-[#E7F6EC] px-3.5 py-2.5 text-xs font-medium text-[#14532D]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF3EE] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save and recalculate targets
            </button>
          </div>
        </form>

        {/* Computed Targets Card */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-[#DCE6DC] bg-white p-6">
            <h3 className="font-display text-base font-semibold text-[#111915]">Calculated metrics</h3>
            <p className="mt-0.5 text-xs text-[#66786E]">Mifflin-St Jeor energy estimate</p>
            <dl className="mt-4 divide-y divide-[#EEF3EE] text-sm">
              {[
                { label: 'BMI', val: `${profile.bmi}` },
                { label: 'Basal Metabolic Rate (BMR)', val: `${profile.bmr} kcal/day` },
                { label: 'Estimated TDEE', val: `${profile.tdee} kcal/day` },
                { label: 'Daily calorie target', val: `${profile.dailyCalorieTarget} kcal` },
                { label: 'Protein target', val: `${profile.proteinTargetG} g` },
                { label: 'Carbohydrate target', val: `${profile.carbsTargetG} g` },
                { label: 'Fat target', val: `${profile.fatTargetG} g` },
                { label: 'Fiber target', val: `${profile.fiberTargetG} g` },
                { label: 'Hydration target', val: `${(profile.waterTargetMl / 1000).toFixed(1)} L` },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between py-2.5">
                  <dt className="text-xs text-[#4B5D53]">{row.label}</dt>
                  <dd className="font-mono text-xs font-semibold text-[#111915] tabular-nums">{row.val}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-xl border border-[#DCE6DC] bg-white p-6">
            <h3 className="font-display text-base font-semibold text-[#111915]">Session</h3>
            <p className="mt-1 text-xs text-[#66786E]">
              Sign out to clear your active session token and return to the landing page.
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#C5D4C5] px-4 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
