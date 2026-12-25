import type {
  AnalysisData,
  DailyHistoryRow,
  DashboardData,
  DietPlan,
  FoodItem,
  FoodPrediction,
  FoodSwap,
  MealRecord,
  MealType,
  User,
  UserProfile,
} from './types';

// Bearer session token stays strictly in JS memory (never written to localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  let res: Response;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    if (typeof data.error === 'string') {
      throw new Error(data.error);
    }
    if (res.status === 404 || res.status === 405) {
      throw new Error(
        `Backend API route not found (HTTP ${res.status}). Make sure this deployment runs the full-stack server (npm run start), not only static files.`
      );
    }
    throw new Error(`Request failed (${res.status}). Please redeploy and try again.`);
  }
  return data as T;
}

export const api = {
  register: (payload: { fullName: string; email: string; password: string }) =>
    request<{ token: string; user: User; profile: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User; profile: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startDemo: () =>
    request<{ token: string; user: User; profile: UserProfile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: {
    fullName?: string;
    age: number;
    sex: UserProfile['sex'];
    heightCm: number;
    weightKg: number;
    activityLevel: UserProfile['activityLevel'];
    dietaryPreference: UserProfile['dietaryPreference'];
    fitnessGoal: UserProfile['fitnessGoal'];
    restrictions: string;
  }) =>
    request<{ user: User; profile: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getDashboard: (date: string) =>
    request<DashboardData>(`/api/dashboard?date=${encodeURIComponent(date)}`),

  getFoods: (q = '', diet = '', category = '') => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (diet) params.set('diet', diet);
    if (category) params.set('category', category);
    return request<{ foods: FoodItem[] }>(`/api/foods?${params.toString()}`);
  },

  predictFood: (imageBase64: string, mimeType: 'image/jpeg' | 'image/png' | 'image/webp') =>
    request<{ prediction: FoodPrediction; disclaimer: string }>('/api/food/predict', {
      method: 'POST',
      body: JSON.stringify({ imageBase64, mimeType }),
    }),

  getMeals: (date: string) =>
    request<{ date: string; meals: MealRecord[]; totals: DashboardData['today']['totals'] }>(
      `/api/meals?date=${encodeURIComponent(date)}`
    ),

  getMealHistory: (days = 14) =>
    request<{ history: DailyHistoryRow[] }>(`/api/meals/history?days=${days}`),

  addMeal: (payload: {
    foodId?: string | null;
    mealName: string;
    mealType: MealType;
    entryDate?: string;
    servingMultiplier: number;
    servingGrams: number;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
    sugarG?: number;
    sodiumMg?: number;
    vitaminCMg?: number;
    ironMg?: number;
    calciumMg?: number;
    potassiumMg?: number;
    source: 'manual' | 'ai_scan' | 'diet_plan';
    aiPredictedName?: string | null;
    aiConfidence?: number | null;
    aiCorrected?: boolean;
    notes?: string;
  }) =>
    request<{ meal: MealRecord }>('/api/meals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMeal: (
    id: string,
    payload: { mealName?: string; mealType?: MealType; servingMultiplier?: number; notes?: string }
  ) =>
    request<{ meal: MealRecord }>(`/api/meals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteMeal: (id: string) =>
    request<{ ok: boolean }>(`/api/meals/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getAnalysis: (days: number, date: string) =>
    request<AnalysisData>(`/api/analysis?days=${days}&date=${encodeURIComponent(date)}`),

  getDietPlan: () => request<{ plan: DietPlan | null }>('/api/diet-plan'),

  generateDietPlan: (mode: 'ai' | 'engine') =>
    request<{ plan: DietPlan }>('/api/diet-plan/generate', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  getSuggestions: () =>
    request<{ swaps: FoodSwap[]; tips: Array<{ title: string; body: string }> }>('/api/suggestions'),
};

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableGoal(goal: UserProfile['fitnessGoal']): string {
  if (goal === 'weight_loss') return 'Weight loss';
  if (goal === 'weight_gain') return 'Weight gain';
  return 'Maintenance';
}

export function formatReadableActivity(level: UserProfile['activityLevel']): string {
  const map: Record<UserProfile['activityLevel'], string> = {
    sedentary: 'Sedentary',
    light: 'Lightly active',
    moderate: 'Moderately active',
    active: 'Active',
    very_active: 'Very active',
  };
  return map[level];
}

export function formatReadableDiet(diet: UserProfile['dietaryPreference']): string {
  if (diet === 'non-vegetarian') return 'Non-vegetarian';
  if (diet === 'vegan') return 'Vegan';
  return 'Vegetarian';
}

export function formatMealType(type: MealType | string): string {
  if (type === 'breakfast') return 'Breakfast';
  if (type === 'lunch') return 'Lunch';
  if (type === 'snack') return 'Evening snack';
  return 'Dinner';
}
