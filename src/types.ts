export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type DietaryPreference = 'vegetarian' | 'non-vegetarian' | 'vegan';
export type FitnessGoal = 'weight_loss' | 'weight_gain' | 'maintenance';
export type BiologicalSex = 'female' | 'male' | 'other';
export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type AppRoute =
  | 'dashboard'
  | 'scanner'
  | 'analysis'
  | 'planner'
  | 'diary'
  | 'profile';

export interface User {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  age: number;
  sex: BiologicalSex;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  dietaryPreference: DietaryPreference;
  fitnessGoal: FitnessGoal;
  restrictions: string;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
  onboardingCompleted: boolean;
  updatedAt: string;
  bmr: number;
  tdee: number;
  bmi: number;
}

export interface FoodItem {
  id: string;
  name: string;
  category: string;
  dietType: DietaryPreference;
  servingUnit: string;
  servingGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  vitaminCMg: number;
  ironMg: number;
  calciumMg: number;
  potassiumMg: number;
  sourceLabel: string;
  isWholeFood: boolean;
}

export interface NutritionTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  vitaminCMg: number;
  ironMg: number;
  calciumMg: number;
  potassiumMg: number;
}

export interface MealRecord {
  id: string;
  foodId: string | null;
  mealName: string;
  mealType: MealType;
  entryDate: string;
  servingMultiplier: number;
  servingGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  vitaminCMg: number;
  ironMg: number;
  calciumMg: number;
  potassiumMg: number;
  source: 'manual' | 'ai_scan' | 'diet_plan';
  aiPredictedName: string | null;
  aiConfidence: number | null;
  aiCorrected: boolean;
  notes: string;
  loggedAt: string;
}

export interface DashboardData {
  date: string;
  profile: UserProfile;
  today: {
    totals: NutritionTotals;
    remainingCalories: number;
    mealCount: number;
    meals: MealRecord[];
  };
  weekly: Array<{
    date: string;
    label: string;
    calories: number;
    target: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  }>;
  loggedDaysCount: number;
  suggestions: string[];
}

export interface FoodPrediction {
  isFoodImage: boolean;
  predictedFood: string;
  overallConfidence: number;
  estimatedServingGrams: number;
  detectedItems: Array<{
    name: string;
    estimatedGrams: number;
    confidence: number;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    matchedFoodId: string | null;
    matchedCatalogFood: FoodItem | null;
  }>;
  alternatives: Array<{ label: string; confidence: number }>;
  nutritionEstimate: NutritionTotals;
  estimationSource: 'model_visual_estimate';
  uncertaintyNote: string;
  healthyTip: string;
}

export interface AnalysisData {
  days: number;
  loggedDays: number;
  totalMeals: number;
  dailyAverage: NutritionTotals;
  macroTargets: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  macroCalorieShare: Array<{ name: string; calories: number; grams: number }>;
  mealTypeBreakdown: Array<{ mealType: MealType; avgCalories: number; totalCalories: number; count: number }>;
  micronutrients: Array<{ key: string; label: string; average: number; reference: number; unit: string; isLimit?: boolean }>;
  series: Array<{ date: string; label: string; calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number }>;
}

export interface DietPlan {
  id: string;
  planDate: string;
  summary: string;
  hydrationTip: string;
  targetCalories: number;
  source: 'ai' | 'engine';
  createdAt: string;
  meals: Array<{
    mealType: MealType;
    suggestedTime: string;
    foodId: string | null;
    name: string;
    servingDescription: string;
    servingMultiplier: number;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    rationale: string;
  }>;
  totals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
}

export interface FoodSwap {
  id: string;
  reason: string;
  tip: string;
  from: {
    id: string; name: string; servingUnit: string;
    calories: number; proteinG: number; carbsG: number;
    fatG: number; fiberG: number; sugarG: number; sodiumMg: number;
  };
  to: {
    id: string; name: string; servingUnit: string;
    calories: number; proteinG: number; carbsG: number;
    fatG: number; fiberG: number; sugarG: number; sodiumMg: number;
  };
  deltas: {
    calories: number; proteinG: number; fiberG: number; sugarG: number; fatG: number;
  };
}

export interface DailyHistoryRow {
  date: string;
  mealCount: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}
