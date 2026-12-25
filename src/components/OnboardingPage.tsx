import { useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../api';
import type { ActivityLevel, BiologicalSex, DietaryPreference, FitnessGoal, User, UserProfile } from '../types';

interface OnboardingPageProps {
  user: User;
  profile: UserProfile;
  onCompleted: (user: User, profile: UserProfile) => void;
}

export function OnboardingPage({ user, profile, onCompleted }: OnboardingPageProps) {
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const ageNum = Number(age);
    const heightNum = Number(heightCm);
    const weightNum = Number(weightKg);

    if (!Number.isFinite(ageNum) || ageNum < 13 || ageNum > 110) {
      setError('Enter an age between 13 and 110.');
      return;
    }
    if (!Number.isFinite(heightNum) || heightNum < 100 || heightNum > 250) {
      setError('Enter height in centimeters between 100 and 250.');
      return;
    }
    if (!Number.isFinite(weightNum) || weightNum < 25 || weightNum > 300) {
      setError('Enter weight in kilograms between 25 and 300.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateProfile({
        fullName: fullName.trim() || user.fullName,
        age: Math.round(ageNum),
        sex,
        heightCm: heightNum,
        weightKg: weightNum,
        activityLevel,
        dietaryPreference,
        fitnessGoal,
        restrictions,
      });
      onCompleted(res.user, res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F9F6] px-6 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="font-display text-lg font-bold text-[#143624]">NutriAI</div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#111915]">
          Personalize your nutrition targets
        </h1>
        <p className="mt-2 text-sm text-[#4B5D53]">
          We calculate your daily calorie, protein, carbohydrate, fat, and fiber targets using the
          Mifflin-St Jeor energy equation.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-2xl border border-[#DCE6DC] bg-white p-8">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="ob-name" className="block text-xs font-semibold text-[#334139] mb-1.5">
                Full name
              </label>
              <input
                id="ob-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="ob-age" className="block text-xs font-semibold text-[#334139] mb-1.5">
                Age (years)
              </label>
              <input
                id="ob-age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min={13}
                max={110}
                className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2.5 text-sm tabular-nums focus:border-[#15803D] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="ob-sex" className="block text-xs font-semibold text-[#334139] mb-1.5">
                Sex (for BMR calculation)
              </label>
              <select
                id="ob-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as BiologicalSex)}
                className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other / Prefer not to say</option>
              </select>
            </div>

            <div>
              <label htmlFor="ob-height" className="block text-xs font-semibold text-[#334139] mb-1.5">
                Height (cm)
              </label>
              <input
                id="ob-height"
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                min={100}
                max={250}
                step="0.5"
                className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2.5 text-sm tabular-nums focus:border-[#15803D] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="ob-weight" className="block text-xs font-semibold text-[#334139] mb-1.5">
                Weight (kg)
              </label>
              <input
                id="ob-weight"
                type="number"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                min={25}
                max={300}
                step="0.1"
                className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2.5 text-sm tabular-nums focus:border-[#15803D] focus:outline-none"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ob-activity" className="block text-xs font-semibold text-[#334139] mb-1.5">
                Activity level
              </label>
              <select
                id="ob-activity"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              >
                <option value="sedentary">Sedentary (desk routine, minimal exercise)</option>
                <option value="light">Lightly active (light walks 1–3 days/week)</option>
                <option value="moderate">Moderately active (exercise 3–5 days/week)</option>
                <option value="active">Active (hard exercise 6–7 days/week)</option>
                <option value="very_active">Very active (physical work or daily training)</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#334139] mb-2">Dietary preference</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'vegetarian', label: 'Vegetarian' },
                  { value: 'vegan', label: 'Vegan' },
                  { value: 'non-vegetarian', label: 'Non-vegetarian' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDietaryPreference(opt.value)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    dietaryPreference === opt.value
                      ? 'border-[#15803D] bg-[#E7F6EC] text-[#143624]'
                      : 'border-[#DCE6DC] bg-white text-[#4B5D53] hover:bg-[#F6F9F6]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#334139] mb-2">Fitness goal</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'weight_loss', label: 'Weight loss' },
                  { value: 'maintenance', label: 'Maintenance' },
                  { value: 'weight_gain', label: 'Weight gain' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFitnessGoal(opt.value)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    fitnessGoal === opt.value
                      ? 'border-[#15803D] bg-[#E7F6EC] text-[#143624]'
                      : 'border-[#DCE6DC] bg-white text-[#4B5D53] hover:bg-[#F6F9F6]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ob-restrictions" className="block text-xs font-semibold text-[#334139] mb-1.5">
              Allergies or food restrictions (optional)
            </label>
            <input
              id="ob-restrictions"
              type="text"
              value={restrictions}
              onChange={(e) => setRestrictions(e.target.value)}
              placeholder="e.g. peanuts, lactose, gluten, shellfish"
              className="w-full rounded-lg border border-[#C5D4C5] px-3.5 py-2.5 text-sm placeholder:text-[#7D8E84] focus:border-[#15803D] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Calculate targets and continue
          </button>
        </form>
      </div>
    </div>
  );
}
