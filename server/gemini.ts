import { GoogleGenAI } from '@google/genai';
import type { FoodRow, ProfileRow } from './db.ts';

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

export interface DetectedFoodItem {
  name: string;
  estimatedGrams: number;
  confidence: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  matchedFoodId: string | null;
}

export interface FoodPredictionResult {
  isFoodImage: boolean;
  predictedFood: string;
  overallConfidence: number;
  estimatedServingGrams: number;
  detectedItems: DetectedFoodItem[];
  alternatives: Array<{ label: string; confidence: number }>;
  nutritionEstimate: {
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
  };
  estimationSource: 'model_visual_estimate';
  uncertaintyNote: string;
  healthyTip: string;
}

export async function analyzeFoodImage(
  base64Data: string,
  mimeType: string,
  knownFoods: FoodRow[]
): Promise<FoodPredictionResult> {
  const ai = getAiClient();
  const catalogList = knownFoods.map((f) => `${f.id}: ${f.name} (${f.calories} kcal per ${f.serving_grams}g)`).join('\n');

  const prompt = `Analyze this image carefully as a nutrition computer-vision assistant.
1. Determine whether this image actually contains food/drink. If not, set isFoodImage to false and explain in uncertaintyNote.
2. Identify the overall meal title (predictedFood) and each distinct visible food item on the plate/bowl with an estimated gram weight, confidence (0.0 to 1.0), and macronutrient estimate based strictly on visual portion estimation.
3. For each detected item, if a food in our reference catalog below is a close match, include its exact catalog id in matchedFoodId; otherwise use null.
4. Provide up to 3 plausible alternative meal labels with confidence scores (0.0 to 1.0).
5. Always provide a candid uncertaintyNote explaining that a single photograph cannot verify exact hidden cooking oils, seasoning, salt, or exact weight.
6. Provide one brief practical healthyTip to balance the meal.

Reference Nutrition Catalog:
${catalogList}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: base64Data,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    system_instruction:
      'You are an honest, scientifically careful nutrition vision system. Distinguish visual estimates from exact lab measurements. Never invent extreme confidence when items are obscured, blended, or ambiguous.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          isFoodImage: { type: 'boolean' },
          predictedFood: { type: 'string' },
          overallConfidence: { type: 'number' },
          estimatedServingGrams: { type: 'number' },
          detectedItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                estimatedGrams: { type: 'number' },
                confidence: { type: 'number' },
                calories: { type: 'number' },
                proteinG: { type: 'number' },
                carbsG: { type: 'number' },
                fatG: { type: 'number' },
                fiberG: { type: 'number' },
                matchedFoodId: { type: 'string', nullable: true },
              },
              required: ['name', 'estimatedGrams', 'confidence', 'calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'],
            },
          },
          alternatives: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                confidence: { type: 'number' },
              },
              required: ['label', 'confidence'],
            },
          },
          nutritionEstimate: {
            type: 'object',
            properties: {
              calories: { type: 'number' },
              proteinG: { type: 'number' },
              carbsG: { type: 'number' },
              fatG: { type: 'number' },
              fiberG: { type: 'number' },
              sugarG: { type: 'number' },
              sodiumMg: { type: 'number' },
              vitaminCMg: { type: 'number' },
              ironMg: { type: 'number' },
              calciumMg: { type: 'number' },
              potassiumMg: { type: 'number' },
            },
            required: [
              'calories', 'proteinG', 'carbsG', 'fatG', 'fiberG',
              'sugarG', 'sodiumMg', 'vitaminCMg', 'ironMg', 'calciumMg', 'potassiumMg',
            ],
          },
          uncertaintyNote: { type: 'string' },
          healthyTip: { type: 'string' },
        },
        required: [
          'isFoodImage', 'predictedFood', 'overallConfidence', 'estimatedServingGrams',
          'detectedItems', 'alternatives', 'nutritionEstimate', 'uncertaintyNote', 'healthyTip',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Empty response returned from food recognition model.');
  }

  const parsed = JSON.parse(text) as Omit<FoodPredictionResult, 'estimationSource'>;
  return {
    ...parsed,
    overallConfidence: Math.max(0, Math.min(1, Number(parsed.overallConfidence ?? 0))),
    estimatedServingGrams: Math.max(0, Math.round(Number(parsed.estimatedServingGrams ?? 0))),
    estimationSource: 'model_visual_estimate',
  };
}

export interface GeneratedDietPlan {
  summary: string;
  hydrationTip: string;
  meals: Array<{
    mealType: 'breakfast' | 'lunch' | 'snack' | 'dinner';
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

export async function generateAiDietPlan(
  profile: ProfileRow,
  foods: FoodRow[]
): Promise<GeneratedDietPlan> {
  const ai = getAiClient();
  const eligible = foods.filter((f) => {
    if (profile.dietary_preference === 'vegan') return f.diet_type === 'vegan';
    if (profile.dietary_preference === 'vegetarian') return f.diet_type === 'vegetarian' || f.diet_type === 'vegan';
    return true;
  });

  const foodList = eligible
    .filter((f) => f.is_whole_food === 1)
    .map((f) => `${f.id} | ${f.name} | ${f.category} | ${f.serving_unit} (${f.serving_grams}g) | ${f.calories} kcal | P:${f.protein_g}g C:${f.carbs_g}g F:${f.fat_g}g Fiber:${f.fiber_g}g`)
    .join('\n');

  const prompt = `Create a realistic, balanced 1-day meal plan (breakfast, lunch, evening snack, dinner) strictly tailored to this user profile:
- Age: ${profile.age}, Sex: ${profile.sex}, Height: ${profile.height_cm} cm, Weight: ${profile.weight_kg} kg
- Activity level: ${profile.activity_level}
- Dietary preference: ${profile.dietary_preference} (STRICTLY obey this!)
- Fitness goal: ${profile.fitness_goal.replace('_', ' ')}
- Dietary restrictions / allergies: ${profile.restrictions || 'None specified'} (STRICTLY avoid these!)
- Daily targets: ${profile.daily_calorie_target} kcal, ${profile.protein_target_g}g protein, ${profile.carbs_target_g}g carbs, ${profile.fat_target_g}g fat, ${profile.fiber_target_g}g fiber, ${profile.water_target_ml}ml water.

Pick meals primarily from this verified food catalog so macros match accurately. You may adjust servingMultiplier (e.g. 0.75, 1, 1.25, 1.5) to get total calories within roughly +/-10% of ${profile.daily_calorie_target} kcal. Provide 5 to 6 meal entries covering breakfast, lunch, snack, and dinner.

Food Catalog:
${foodList}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are a careful nutrition planner. Respect dietary preferences and allergies strictly. Use realistic everyday foods and practical portion sizes. Keep copy concise and encouraging without exaggerated medical claims.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          hydrationTip: { type: 'string' },
          meals: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                mealType: { type: 'string', enum: ['breakfast', 'lunch', 'snack', 'dinner'] },
                suggestedTime: { type: 'string' },
                foodId: { type: 'string', nullable: true },
                name: { type: 'string' },
                servingDescription: { type: 'string' },
                servingMultiplier: { type: 'number' },
                calories: { type: 'number' },
                proteinG: { type: 'number' },
                carbsG: { type: 'number' },
                fatG: { type: 'number' },
                fiberG: { type: 'number' },
                rationale: { type: 'string' },
              },
              required: [
                'mealType', 'suggestedTime', 'name', 'servingDescription', 'servingMultiplier',
                'calories', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'rationale',
              ],
            },
          },
        },
        required: ['summary', 'hydrationTip', 'meals'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Empty response returned from diet planner model.');
  }

  const parsed = JSON.parse(text) as {
    summary: string;
    hydrationTip: string;
    meals: GeneratedDietPlan['meals'];
  };

  // Recompute totals mathematically on the server for accuracy
  const foodById = new Map(eligible.map((f) => [f.id, f]));
  const normalizedMeals = parsed.meals.map((m) => {
    const matched = m.foodId ? foodById.get(m.foodId) : undefined;
    const mult = Math.max(0.25, Math.min(3, Number(m.servingMultiplier) || 1));
    if (matched) {
      return {
        ...m,
        servingMultiplier: mult,
        calories: Math.round(matched.calories * mult),
        proteinG: Number((matched.protein_g * mult).toFixed(1)),
        carbsG: Number((matched.carbs_g * mult).toFixed(1)),
        fatG: Number((matched.fat_g * mult).toFixed(1)),
        fiberG: Number((matched.fiber_g * mult).toFixed(1)),
      };
    }
    return {
      ...m,
      foodId: null,
      servingMultiplier: mult,
      calories: Math.round(Number(m.calories) || 0),
      proteinG: Number((Number(m.proteinG) || 0).toFixed(1)),
      carbsG: Number((Number(m.carbsG) || 0).toFixed(1)),
      fatG: Number((Number(m.fatG) || 0).toFixed(1)),
      fiberG: Number((Number(m.fiberG) || 0).toFixed(1)),
    };
  });

  const totals = normalizedMeals.reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      proteinG: Number((acc.proteinG + m.proteinG).toFixed(1)),
      carbsG: Number((acc.carbsG + m.carbsG).toFixed(1)),
      fatG: Number((acc.fatG + m.fatG).toFixed(1)),
      fiberG: Number((acc.fiberG + m.fiberG).toFixed(1)),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
  );

  return {
    summary: parsed.summary,
    hydrationTip: parsed.hydrationTip,
    meals: normalizedMeals,
    totals,
  };
}
