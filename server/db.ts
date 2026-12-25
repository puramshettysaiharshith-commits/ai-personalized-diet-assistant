import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function resolveWritableDataDir(): string {
  const preferred = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'nutriai-data');
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
}

const DATA_DIR = resolveWritableDataDir();
const DB_PATH = path.join(DATA_DIR, 'nutriai.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
try {
  db.exec('PRAGMA journal_mode = WAL;');
} catch {
  db.exec('PRAGMA journal_mode = DELETE;');
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type DietaryPreference = 'vegetarian' | 'non-vegetarian' | 'vegan';
export type FitnessGoal = 'weight_loss' | 'weight_gain' | 'maintenance';
export type BiologicalSex = 'female' | 'male' | 'other';
export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface FoodRow {
  id: string;
  name: string;
  category: string;
  diet_type: DietaryPreference;
  serving_unit: string;
  serving_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  vitamin_c_mg: number;
  iron_mg: number;
  calcium_mg: number;
  potassium_mg: number;
  source_label: string;
  is_whole_food: number;
}

export interface ProfileRow {
  user_id: string;
  age: number;
  sex: BiologicalSex;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  dietary_preference: DietaryPreference;
  fitness_goal: FitnessGoal;
  restrictions: string;
  daily_calorie_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
  fiber_target_g: number;
  water_target_ml: number;
  onboarding_completed: number;
  updated_at: string;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      age INTEGER NOT NULL DEFAULT 22,
      sex TEXT NOT NULL DEFAULT 'female',
      height_cm REAL NOT NULL DEFAULT 168,
      weight_kg REAL NOT NULL DEFAULT 64,
      activity_level TEXT NOT NULL DEFAULT 'moderate',
      dietary_preference TEXT NOT NULL DEFAULT 'vegetarian',
      fitness_goal TEXT NOT NULL DEFAULT 'maintenance',
      restrictions TEXT NOT NULL DEFAULT '',
      daily_calorie_target INTEGER NOT NULL DEFAULT 2000,
      protein_target_g INTEGER NOT NULL DEFAULT 110,
      carbs_target_g INTEGER NOT NULL DEFAULT 235,
      fat_target_g INTEGER NOT NULL DEFAULT 62,
      fiber_target_g INTEGER NOT NULL DEFAULT 28,
      water_target_ml INTEGER NOT NULL DEFAULT 2500,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS foods (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      diet_type TEXT NOT NULL,
      serving_unit TEXT NOT NULL,
      serving_grams REAL NOT NULL,
      calories REAL NOT NULL,
      protein_g REAL NOT NULL,
      carbs_g REAL NOT NULL,
      fat_g REAL NOT NULL,
      fiber_g REAL NOT NULL,
      sugar_g REAL NOT NULL,
      sodium_mg REAL NOT NULL,
      vitamin_c_mg REAL NOT NULL,
      iron_mg REAL NOT NULL,
      calcium_mg REAL NOT NULL,
      potassium_mg REAL NOT NULL,
      source_label TEXT NOT NULL,
      is_whole_food INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS health_swaps (
      id TEXT PRIMARY KEY,
      from_food_id TEXT NOT NULL,
      to_food_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      tip TEXT NOT NULL,
      FOREIGN KEY (from_food_id) REFERENCES foods(id) ON DELETE CASCADE,
      FOREIGN KEY (to_food_id) REFERENCES foods(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS meal_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      food_id TEXT,
      meal_name TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      serving_multiplier REAL NOT NULL DEFAULT 1,
      serving_grams REAL NOT NULL DEFAULT 100,
      calories REAL NOT NULL,
      protein_g REAL NOT NULL,
      carbs_g REAL NOT NULL,
      fat_g REAL NOT NULL,
      fiber_g REAL NOT NULL DEFAULT 0,
      sugar_g REAL NOT NULL DEFAULT 0,
      sodium_mg REAL NOT NULL DEFAULT 0,
      vitamin_c_mg REAL NOT NULL DEFAULT 0,
      iron_mg REAL NOT NULL DEFAULT 0,
      calcium_mg REAL NOT NULL DEFAULT 0,
      potassium_mg REAL NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'manual',
      ai_predicted_name TEXT,
      ai_confidence REAL,
      ai_corrected INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      logged_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS diet_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan_date TEXT NOT NULL,
      summary TEXT NOT NULL,
      target_calories INTEGER NOT NULL,
      plan_json TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'engine',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_meals_user_date ON meal_records(user_id, entry_date);
    CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
  `);

  seedFoodsIfEmpty();
}

const REFERENCE_FOODS: FoodRow[] = [
  // Breakfast
  { id: 'food_oats_berries', name: 'Oatmeal with Berries & Chia', category: 'Breakfast', diet_type: 'vegetarian', serving_unit: '1 bowl', serving_grams: 280, calories: 340, protein_g: 13.5, carbs_g: 52.0, fat_g: 9.2, fiber_g: 8.5, sugar_g: 11.2, sodium_mg: 95, vitamin_c_mg: 14.0, iron_mg: 2.8, calcium_mg: 185, potassium_mg: 390, source_label: 'USDA SR / reference estimate', is_whole_food: 1 },
  { id: 'food_idli_sambar', name: 'Steamed Idli with Sambar (3 pcs)', category: 'Breakfast', diet_type: 'vegan', serving_unit: '3 idlis + bowl', serving_grams: 310, calories: 275, protein_g: 9.8, carbs_g: 52.5, fat_g: 2.8, fiber_g: 6.2, sugar_g: 4.5, sodium_mg: 480, vitamin_c_mg: 7.5, iron_mg: 2.1, calcium_mg: 72, potassium_mg: 310, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_masala_dosa', name: 'Masala Dosa with Chutney', category: 'Breakfast', diet_type: 'vegetarian', serving_unit: '1 dosa', serving_grams: 240, calories: 420, protein_g: 8.5, carbs_g: 61.0, fat_g: 15.8, fiber_g: 4.8, sugar_g: 4.1, sodium_mg: 610, vitamin_c_mg: 11.0, iron_mg: 2.4, calcium_mg: 55, potassium_mg: 340, source_label: 'IFCT / reference estimate', is_whole_food: 0 },
  { id: 'food_ragi_dosa', name: 'Ragi (Finger Millet) Dosa', category: 'Breakfast', diet_type: 'vegan', serving_unit: '2 small dosas', serving_grams: 190, calories: 240, protein_g: 7.4, carbs_g: 44.0, fat_g: 3.9, fiber_g: 7.2, sugar_g: 1.8, sodium_mg: 320, vitamin_c_mg: 2.0, iron_mg: 3.6, calcium_mg: 210, potassium_mg: 295, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_poha', name: 'Vegetable Poha with Peanuts', category: 'Breakfast', diet_type: 'vegan', serving_unit: '1 medium bowl', serving_grams: 210, calories: 265, protein_g: 6.5, carbs_g: 44.5, fat_g: 6.8, fiber_g: 3.6, sugar_g: 3.0, sodium_mg: 390, vitamin_c_mg: 16.0, iron_mg: 2.9, calcium_mg: 42, potassium_mg: 210, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_upma', name: 'Vegetable Rava Upma', category: 'Breakfast', diet_type: 'vegetarian', serving_unit: '1 bowl', serving_grams: 220, calories: 255, protein_g: 6.8, carbs_g: 41.0, fat_g: 7.2, fiber_g: 3.5, sugar_g: 2.4, sodium_mg: 410, vitamin_c_mg: 9.0, iron_mg: 1.8, calcium_mg: 38, potassium_mg: 185, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_boiled_eggs', name: 'Boiled Eggs (2 large)', category: 'Breakfast', diet_type: 'non-vegetarian', serving_unit: '2 eggs', serving_grams: 100, calories: 155, protein_g: 12.6, carbs_g: 1.1, fat_g: 10.6, fiber_g: 0, sugar_g: 1.1, sodium_mg: 124, vitamin_c_mg: 0, iron_mg: 1.2, calcium_mg: 50, potassium_mg: 126, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_avocado_toast', name: 'Whole-Grain Avocado Toast', category: 'Breakfast', diet_type: 'vegan', serving_unit: '2 slices', serving_grams: 175, calories: 310, protein_g: 8.6, carbs_g: 31.0, fat_g: 17.5, fiber_g: 9.4, sugar_g: 2.8, sodium_mg: 295, vitamin_c_mg: 8.2, iron_mg: 2.1, calcium_mg: 62, potassium_mg: 445, source_label: 'USDA SR / reference estimate', is_whole_food: 1 },
  { id: 'food_greek_yogurt_bowl', name: 'Plain Greek Yogurt & Berries', category: 'Breakfast', diet_type: 'vegetarian', serving_unit: '1 bowl', serving_grams: 220, calories: 205, protein_g: 19.2, carbs_g: 18.0, fat_g: 5.8, fiber_g: 3.1, sugar_g: 12.4, sodium_mg: 70, vitamin_c_mg: 18.0, iron_mg: 0.4, calcium_mg: 230, potassium_mg: 310, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_croissant', name: 'Butter Croissant', category: 'Breakfast', diet_type: 'vegetarian', serving_unit: '1 medium', serving_grams: 67, calories: 272, protein_g: 5.5, carbs_g: 31.0, fat_g: 14.1, fiber_g: 1.7, sugar_g: 7.5, sodium_mg: 310, vitamin_c_mg: 0, iron_mg: 1.3, calcium_mg: 25, potassium_mg: 79, source_label: 'USDA FoodData Central', is_whole_food: 0 },
  { id: 'food_white_bread', name: 'White Toast with Jam (2 slices)', category: 'Breakfast', diet_type: 'vegan', serving_unit: '2 slices', serving_grams: 90, calories: 250, protein_g: 5.2, carbs_g: 50.0, fat_g: 2.6, fiber_g: 1.6, sugar_g: 20.5, sodium_mg: 315, vitamin_c_mg: 2.0, iron_mg: 2.0, calcium_mg: 68, potassium_mg: 90, source_label: 'USDA FoodData Central', is_whole_food: 0 },

  // Lunch / Mains
  { id: 'food_quinoa_chickpea_bowl', name: 'Quinoa Chickpea Harvest Bowl', category: 'Lunch', diet_type: 'vegan', serving_unit: '1 large bowl', serving_grams: 340, calories: 445, protein_g: 17.5, carbs_g: 58.0, fat_g: 16.0, fiber_g: 11.4, sugar_g: 6.2, sodium_mg: 340, vitamin_c_mg: 28.0, iron_mg: 4.5, calcium_mg: 115, potassium_mg: 690, source_label: 'USDA SR / reference estimate', is_whole_food: 1 },
  { id: 'food_yellow_dal', name: 'Yellow Lentil Dal (Tadka)', category: 'Lunch', diet_type: 'vegan', serving_unit: '1 medium bowl', serving_grams: 240, calories: 215, protein_g: 12.2, carbs_g: 31.0, fat_g: 4.8, fiber_g: 8.6, sugar_g: 2.9, sodium_mg: 380, vitamin_c_mg: 4.5, iron_mg: 3.1, calcium_mg: 38, potassium_mg: 380, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_basmati_rice', name: 'Cooked White Basmati Rice', category: 'Grain', diet_type: 'vegan', serving_unit: '1 cup cooked', serving_grams: 160, calories: 208, protein_g: 4.3, carbs_g: 45.0, fat_g: 0.4, fiber_g: 0.6, sugar_g: 0.1, sodium_mg: 4, vitamin_c_mg: 0, iron_mg: 0.4, calcium_mg: 16, potassium_mg: 55, source_label: 'USDA FoodData Central', is_whole_food: 0 },
  { id: 'food_brown_rice', name: 'Cooked Brown Rice', category: 'Grain', diet_type: 'vegan', serving_unit: '1 cup cooked', serving_grams: 195, calories: 216, protein_g: 5.0, carbs_g: 45.0, fat_g: 1.8, fiber_g: 3.5, sugar_g: 0.7, sodium_mg: 10, vitamin_c_mg: 0, iron_mg: 0.8, calcium_mg: 20, potassium_mg: 154, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_wheat_roti', name: 'Whole Wheat Roti / Chapati (2 pcs)', category: 'Grain', diet_type: 'vegan', serving_unit: '2 rotis', serving_grams: 85, calories: 210, protein_g: 7.4, carbs_g: 38.0, fat_g: 2.9, fiber_g: 6.0, sugar_g: 0.8, sodium_mg: 140, vitamin_c_mg: 0, iron_mg: 2.2, calcium_mg: 24, potassium_mg: 175, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_chicken_tikka', name: 'Grilled Chicken Tikka', category: 'Protein', diet_type: 'non-vegetarian', serving_unit: '150g portion', serving_grams: 150, calories: 245, protein_g: 36.0, carbs_g: 4.5, fat_g: 8.8, fiber_g: 0.8, sugar_g: 1.9, sodium_mg: 430, vitamin_c_mg: 6.0, iron_mg: 1.4, calcium_mg: 45, potassium_mg: 390, source_label: 'USDA / reference estimate', is_whole_food: 1 },
  { id: 'food_grilled_chicken', name: 'Grilled Chicken Breast & Herbs', category: 'Protein', diet_type: 'non-vegetarian', serving_unit: '140g fillet', serving_grams: 140, calories: 230, protein_g: 42.5, carbs_g: 0.0, fat_g: 5.0, fiber_g: 0, sugar_g: 0, sodium_mg: 190, vitamin_c_mg: 0, iron_mg: 1.3, calcium_mg: 20, potassium_mg: 365, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_baked_salmon', name: 'Lemon Herb Baked Salmon', category: 'Dinner', diet_type: 'non-vegetarian', serving_unit: '150g fillet', serving_grams: 150, calories: 310, protein_g: 34.0, carbs_g: 0.5, fat_g: 18.2, fiber_g: 0, sugar_g: 0, sodium_mg: 180, vitamin_c_mg: 4.2, iron_mg: 0.7, calcium_mg: 22, potassium_mg: 560, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_paneer_tikka', name: 'Herb Roasted Paneer & Veggies', category: 'Dinner', diet_type: 'vegetarian', serving_unit: '1 plate (150g paneer)', serving_grams: 260, calories: 365, protein_g: 23.0, carbs_g: 14.5, fat_g: 23.5, fiber_g: 4.2, sugar_g: 5.0, sodium_mg: 340, vitamin_c_mg: 32.0, iron_mg: 1.6, calcium_mg: 410, potassium_mg: 350, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_palak_paneer', name: 'Palak Paneer (Spinach & Cottage Cheese)', category: 'Dinner', diet_type: 'vegetarian', serving_unit: '1 bowl', serving_grams: 240, calories: 330, protein_g: 17.8, carbs_g: 12.0, fat_g: 24.0, fiber_g: 4.5, sugar_g: 3.1, sodium_mg: 495, vitamin_c_mg: 24.0, iron_mg: 3.9, calcium_mg: 380, potassium_mg: 485, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_rajma_chawal', name: 'Rajma Chawal (Kidney Beans & Rice)', category: 'Lunch', diet_type: 'vegan', serving_unit: '1 plate', serving_grams: 340, calories: 415, protein_g: 15.8, carbs_g: 72.0, fat_g: 6.4, fiber_g: 11.2, sugar_g: 3.8, sodium_mg: 420, vitamin_c_mg: 7.2, iron_mg: 3.8, calcium_mg: 76, potassium_mg: 620, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_chana_masala', name: 'Chana Masala (Spiced Chickpeas)', category: 'Dinner', diet_type: 'vegan', serving_unit: '1 bowl', serving_grams: 240, calories: 280, protein_g: 13.0, carbs_g: 40.5, fat_g: 7.6, fiber_g: 10.4, sugar_g: 6.5, sodium_mg: 450, vitamin_c_mg: 14.5, iron_mg: 3.5, calcium_mg: 82, potassium_mg: 465, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_tofu_stir_fry', name: 'Tofu & Broccoli Vegetable Stir Fry', category: 'Dinner', diet_type: 'vegan', serving_unit: '1 large plate', serving_grams: 300, calories: 295, protein_g: 21.5, carbs_g: 19.0, fat_g: 14.8, fiber_g: 6.8, sugar_g: 4.5, sodium_mg: 410, vitamin_c_mg: 68.0, iron_mg: 3.4, calcium_mg: 285, potassium_mg: 515, source_label: 'USDA SR / reference estimate', is_whole_food: 1 },
  { id: 'food_cucumber_salad', name: 'Cucumber Tomato Onion Salad', category: 'Vegetable', diet_type: 'vegan', serving_unit: '1 side bowl', serving_grams: 130, calories: 38, protein_g: 1.4, carbs_g: 7.8, fat_g: 0.3, fiber_g: 2.1, sugar_g: 4.2, sodium_mg: 18, vitamin_c_mg: 17.0, iron_mg: 0.5, calcium_mg: 22, potassium_mg: 265, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_steamed_broccolini', name: 'Steamed Broccolini & Sweet Potato', category: 'Vegetable', diet_type: 'vegan', serving_unit: '1 side plate', serving_grams: 210, calories: 165, protein_g: 5.2, carbs_g: 32.0, fat_g: 2.1, fiber_g: 6.4, sugar_g: 6.8, sodium_mg: 65, vitamin_c_mg: 74.0, iron_mg: 1.6, calcium_mg: 68, potassium_mg: 690, source_label: 'USDA FoodData Central', is_whole_food: 1 },

  // Snacks & Drinks
  { id: 'food_roasted_almonds', name: 'Roasted Unsalted Almonds', category: 'Snack', diet_type: 'vegan', serving_unit: '1 handful (28g)', serving_grams: 28, calories: 164, protein_g: 6.0, carbs_g: 6.1, fat_g: 14.2, fiber_g: 3.5, sugar_g: 1.2, sodium_mg: 1, vitamin_c_mg: 0, iron_mg: 1.1, calcium_mg: 76, potassium_mg: 208, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_sprouts_chaat', name: 'Moong Sprouts Chaat', category: 'Snack', diet_type: 'vegan', serving_unit: '1 bowl', serving_grams: 160, calories: 145, protein_g: 9.8, carbs_g: 23.0, fat_g: 1.2, fiber_g: 6.4, sugar_g: 4.5, sodium_mg: 165, vitamin_c_mg: 26.0, iron_mg: 2.2, calcium_mg: 44, potassium_mg: 345, source_label: 'IFCT / reference estimate', is_whole_food: 1 },
  { id: 'food_banana', name: 'Fresh Banana (1 medium)', category: 'Snack', diet_type: 'vegan', serving_unit: '1 medium', serving_grams: 118, calories: 105, protein_g: 1.3, carbs_g: 27.0, fat_g: 0.4, fiber_g: 3.1, sugar_g: 14.4, sodium_mg: 1, vitamin_c_mg: 10.3, iron_mg: 0.3, calcium_mg: 6, potassium_mg: 422, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_apple_pb', name: 'Apple Slices & Peanut Butter', category: 'Snack', diet_type: 'vegan', serving_unit: '1 apple + 1 tbsp PB', serving_grams: 195, calories: 190, protein_g: 4.4, carbs_g: 28.0, fat_g: 8.3, fiber_g: 5.4, sugar_g: 20.0, sodium_mg: 72, vitamin_c_mg: 8.4, iron_mg: 0.5, calcium_mg: 18, potassium_mg: 295, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_orange', name: 'Fresh Orange', category: 'Snack', diet_type: 'vegan', serving_unit: '1 medium', serving_grams: 131, calories: 62, protein_g: 1.2, carbs_g: 15.4, fat_g: 0.2, fiber_g: 3.1, sugar_g: 12.2, sodium_mg: 0, vitamin_c_mg: 69.7, iron_mg: 0.1, calcium_mg: 52, potassium_mg: 237, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_green_smoothie', name: 'Spinach, Banana & Chia Smoothie', category: 'Snack', diet_type: 'vegan', serving_unit: '1 tall glass', serving_grams: 300, calories: 185, protein_g: 5.6, carbs_g: 29.0, fat_g: 5.4, fiber_g: 7.2, sugar_g: 13.5, sodium_mg: 45, vitamin_c_mg: 38.0, iron_mg: 2.3, calcium_mg: 145, potassium_mg: 520, source_label: 'USDA SR / reference estimate', is_whole_food: 1 },
  { id: 'food_sparkling_lime', name: 'Infused Sparkling Lime Mint Water', category: 'Snack', diet_type: 'vegan', serving_unit: '1 glass (330ml)', serving_grams: 330, calories: 8, protein_g: 0.1, carbs_g: 2.2, fat_g: 0, fiber_g: 0.1, sugar_g: 0.4, sodium_mg: 8, vitamin_c_mg: 8.5, iron_mg: 0, calcium_mg: 8, potassium_mg: 35, source_label: 'USDA FoodData Central', is_whole_food: 1 },
  { id: 'food_sugary_soda', name: 'Sweetened Cola / Soda', category: 'Snack', diet_type: 'vegan', serving_unit: '1 can (355ml)', serving_grams: 355, calories: 140, protein_g: 0, carbs_g: 39.0, fat_g: 0, fiber_g: 0, sugar_g: 39.0, sodium_mg: 45, vitamin_c_mg: 0, iron_mg: 0, calcium_mg: 8, potassium_mg: 7, source_label: 'USDA FoodData Central', is_whole_food: 0 },
  { id: 'food_potato_chips', name: 'Fried Potato Chips', category: 'Snack', diet_type: 'vegan', serving_unit: '1 small bag (42g)', serving_grams: 42, calories: 225, protein_g: 2.8, carbs_g: 22.4, fat_g: 14.5, fiber_g: 1.8, sugar_g: 0.3, sodium_mg: 230, vitamin_c_mg: 6.5, iron_mg: 0.6, calcium_mg: 10, potassium_mg: 480, source_label: 'USDA FoodData Central', is_whole_food: 0 },
  { id: 'food_french_fries', name: 'Deep-Fried French Fries', category: 'Snack', diet_type: 'vegan', serving_unit: '1 medium serving', serving_grams: 117, calories: 365, protein_g: 4.0, carbs_g: 48.0, fat_g: 17.0, fiber_g: 4.4, sugar_g: 0.3, sodium_mg: 246, vitamin_c_mg: 5.5, iron_mg: 1.0, calcium_mg: 21, potassium_mg: 675, source_label: 'USDA FoodData Central', is_whole_food: 0 },
];

const REFERENCE_SWAPS = [
  { id: 'swap_soda', from_food_id: 'food_sugary_soda', to_food_id: 'food_sparkling_lime', reason: 'Cuts 38.6 g added sugar and 132 kcal per drink while keeping hydration refreshing.', tip: 'Squeeze fresh lime and crush mint leaves in chilled sparkling water.' },
  { id: 'swap_chips', from_food_id: 'food_potato_chips', to_food_id: 'food_roasted_almonds', reason: 'Adds +3.2 g protein, +1.7 g fiber, and replaces refined starch with unsaturated fats.', tip: 'Portion a small handful (28 g) into a bowl instead of eating from the packet.' },
  { id: 'swap_rice', from_food_id: 'food_basmati_rice', to_food_id: 'food_brown_rice', reason: 'Increases dietary fiber nearly 6× (3.5 g vs 0.6 g) for steadier post-meal energy.', tip: 'Soak brown rice for 20 minutes before cooking for a softer, fluffier texture.' },
  { id: 'swap_bread', from_food_id: 'food_white_bread', to_food_id: 'food_avocado_toast', reason: 'Adds +7.8 g fiber and cuts sugar by 17.7 g for significantly longer morning fullness.', tip: 'Top whole-grain sourdough with mashed avocado, black pepper, and lemon.' },
  { id: 'swap_dosa', from_food_id: 'food_masala_dosa', to_food_id: 'food_ragi_dosa', reason: 'Lowers calories by 180 kcal, boosts calcium nearly 4× (210 mg), and cuts sodium in half.', tip: 'Pair ragi dosa with vegetable-rich sambar for extra plant protein.' },
  { id: 'swap_fries', from_food_id: 'food_french_fries', to_food_id: 'food_steamed_broccolini', reason: 'Saves 200 kcal and 14.9 g fat while raising vitamin C from 5.5 mg to 74 mg.', tip: 'Roast sweet potato wedges in 1 tsp olive oil and smoked paprika for crispness.' },
  { id: 'swap_croissant', from_food_id: 'food_croissant', to_food_id: 'food_greek_yogurt_bowl', reason: 'Triples protein (+13.7 g) and adds 205 mg extra calcium with 67 fewer calories.', tip: 'Swirl in berries and toasted seeds for crunch instead of flavored syrups.' },
  { id: 'swap_evening_fried', from_food_id: 'food_potato_chips', to_food_id: 'food_sprouts_chaat', reason: 'Boosts protein by +7.0 g, triples fiber (+4.6 g), and reduces fat by 13.3 g.', tip: 'Toss steamed moong sprouts with diced cucumber, tomato, lemon, and roasted cumin.' },
];

function seedFoodsIfEmpty(): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM foods').get() as { cnt: number };
  if (countRow.cnt === 0) {
    const insertFood = db.prepare(`
      INSERT INTO foods (
        id, name, category, diet_type, serving_unit, serving_grams,
        calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
        vitamin_c_mg, iron_mg, calcium_mg, potassium_mg, source_label, is_whole_food
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of REFERENCE_FOODS) {
      insertFood.run(
        f.id, f.name, f.category, f.diet_type, f.serving_unit, f.serving_grams,
        f.calories, f.protein_g, f.carbs_g, f.fat_g, f.fiber_g, f.sugar_g, f.sodium_mg,
        f.vitamin_c_mg, f.iron_mg, f.calcium_mg, f.potassium_mg, f.source_label, f.is_whole_food
      );
    }
  }

  const swapCount = db.prepare('SELECT COUNT(*) as cnt FROM health_swaps').get() as { cnt: number };
  if (swapCount.cnt === 0) {
    const insertSwap = db.prepare(`
      INSERT INTO health_swaps (id, from_food_id, to_food_id, reason, tip)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const s of REFERENCE_SWAPS) {
      insertSwap.run(s.id, s.from_food_id, s.to_food_id, s.reason, s.tip);
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token, userId, expiresAt, new Date().toISOString()
  );
  return token;
}

export function getUserByToken(token: string) {
  const row = db.prepare(`
    SELECT u.id, u.email, u.full_name, u.is_demo, u.created_at, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token) as { id: string; email: string; full_name: string; is_demo: number; created_at: string; expires_at: number } | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
  };
}

export function calculateNutritionTargets(params: {
  age: number;
  sex: BiologicalSex;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  fitness_goal: FitnessGoal;
}) {
  // Mifflin-St Jeor BMR formula
  const sexOffset = params.sex === 'male' ? 5 : params.sex === 'female' ? -161 : -78;
  const bmr = 10 * params.weight_kg + 6.25 * params.height_cm - 5 * params.age + sexOffset;

  const multipliers: Record<ActivityLevel, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };

  const tdee = bmr * (multipliers[params.activity_level] ?? 1.55);
  let targetCalories = tdee;
  if (params.fitness_goal === 'weight_loss') {
    targetCalories = Math.max(1200, tdee - 400);
  } else if (params.fitness_goal === 'weight_gain') {
    targetCalories = tdee + 300;
  }
  targetCalories = Math.round(targetCalories / 10) * 10;

  // Macro distribution tailored to goal
  const proteinRatio = params.fitness_goal === 'weight_loss' ? 0.28 : params.fitness_goal === 'weight_gain' ? 0.25 : 0.24;
  const fatRatio = 0.27;
  const carbsRatio = 1 - proteinRatio - fatRatio;

  const proteinTarget = Math.round((targetCalories * proteinRatio) / 4);
  const fatTarget = Math.round((targetCalories * fatRatio) / 9);
  const carbsTarget = Math.round((targetCalories * carbsRatio) / 4);
  const fiberTarget = Math.max(25, Math.round((targetCalories / 1000) * 14));
  const waterTarget = Math.round(params.weight_kg * 35);
  const bmi = Number((params.weight_kg / Math.pow(params.height_cm / 100, 2)).toFixed(1));

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    bmi,
    daily_calorie_target: targetCalories,
    protein_target_g: proteinTarget,
    carbs_target_g: carbsTarget,
    fat_target_g: fatTarget,
    fiber_target_g: fiberTarget,
    water_target_ml: waterTarget,
  };
}

export function dateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function buildDeterministicDietPlan(profile: ProfileRow, foods: FoodRow[]) {
  const allowed = foods.filter((f) => {
    if (profile.dietary_preference === 'vegan') return f.diet_type === 'vegan';
    if (profile.dietary_preference === 'vegetarian') return f.diet_type === 'vegetarian' || f.diet_type === 'vegan';
    return true;
  });

  const restrictionTokens = profile.restrictions
    .toLowerCase()
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const safeFoods = allowed.filter((f) => {
    const lower = f.name.toLowerCase();
    return !restrictionTokens.some((token) => lower.includes(token));
  });

  const pool = safeFoods.length >= 6 ? safeFoods : allowed;
  const pick = (categories: string[], fallbackIdx: number, preferWhole = true) => {
    const matches = pool.filter(
      (f) => categories.includes(f.category) && (!preferWhole || f.is_whole_food === 1)
    );
    if (matches.length > 0) {
      return matches[fallbackIdx % matches.length];
    }
    return pool[fallbackIdx % pool.length];
  };

  const daySeed = new Date().getDate();
  const breakfast = pick(['Breakfast'], daySeed);
  const lunchMain = pick(['Lunch'], daySeed + 1);
  const lunchSide = pick(['Vegetable'], daySeed);
  const snack = pick(['Snack'], daySeed + 2);
  const dinnerMain = pick(['Dinner', 'Protein'], daySeed + 3);
  const dinnerSide = pick(['Grain'], daySeed + 1);

  const rawItems = [
    { slot: 'breakfast' as MealType, time: '8:00 AM', food: breakfast, note: 'Steady-release carbohydrates and morning protein.' },
    { slot: 'lunch' as MealType, time: '1:00 PM', food: lunchMain, note: 'Balanced primary meal with fiber and micronutrients.' },
    { slot: 'lunch' as MealType, time: '1:00 PM', food: lunchSide, note: 'Adds volume, vitamin C, and hydration.' },
    { slot: 'snack' as MealType, time: '4:30 PM', food: snack, note: 'Prevents late-afternoon energy dips.' },
    { slot: 'dinner' as MealType, time: '7:30 PM', food: dinnerMain, note: 'Protein-forward evening recovery meal.' },
    { slot: 'dinner' as MealType, time: '7:30 PM', food: dinnerSide, note: 'Supports evening satiety without excess sugar.' },
  ];

  const baseSum = rawItems.reduce((sum, item) => sum + item.food.calories, 0) || 1;
  const scaleFactor = Math.min(1.6, Math.max(0.75, profile.daily_calorie_target / baseSum));

  const meals = rawItems.map((item) => {
    const mult = Math.round(scaleFactor * 4) / 4; // quarter-serving steps
    return {
      mealType: item.slot,
      suggestedTime: item.time,
      foodId: item.food.id,
      name: item.food.name,
      servingDescription: `${mult === 1 ? '' : `${mult}× `}${item.food.serving_unit} (~${Math.round(item.food.serving_grams * mult)}g)`,
      servingMultiplier: mult,
      calories: Math.round(item.food.calories * mult),
      proteinG: Number((item.food.protein_g * mult).toFixed(1)),
      carbsG: Number((item.food.carbs_g * mult).toFixed(1)),
      fatG: Number((item.food.fat_g * mult).toFixed(1)),
      fiberG: Number((item.food.fiber_g * mult).toFixed(1)),
      rationale: item.note,
    };
  });

  const totals = meals.reduce(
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
    summary: `Structured ${profile.dietary_preference} day plan aligned to ${profile.fitness_goal.replace('_', ' ')} (${profile.daily_calorie_target} kcal target).`,
    hydrationTip: `Aim for ${(profile.water_target_ml / 1000).toFixed(1)} L of water spread across waking hours, including one glass before each main meal.`,
    meals,
    totals,
  };
}

export function createDemoWorkspace(): { user: { id: string; email: string; fullName: string; isDemo: boolean; createdAt: string }; token: string } {
  const userId = `demo_${crypto.randomUUID().slice(0, 8)}`;
  const email = `demo+${userId}@nutriai.local`;
  const createdAt = new Date().toISOString();
  // Generate random unreachable password hash for the isolated guest session
  const passwordHash = hashPassword(crypto.randomBytes(32).toString('hex'));

  db.prepare('INSERT INTO users (id, email, password_hash, full_name, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)').run(
    userId, email, passwordHash, 'Aarav Sharma (Sample Profile)', createdAt
  );

  const profileInput = {
    age: 22,
    sex: 'male' as BiologicalSex,
    height_cm: 175,
    weight_kg: 71,
    activity_level: 'moderate' as ActivityLevel,
    dietary_preference: 'non-vegetarian' as DietaryPreference,
    fitness_goal: 'weight_loss' as FitnessGoal,
    restrictions: 'shellfish',
  };
  const targets = calculateNutritionTargets(profileInput);

  db.prepare(`
    INSERT INTO user_profiles (
      user_id, age, sex, height_cm, weight_kg, activity_level, dietary_preference,
      fitness_goal, restrictions, daily_calorie_target, protein_target_g,
      carbs_target_g, fat_target_g, fiber_target_g, water_target_ml,
      onboarding_completed, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    userId, profileInput.age, profileInput.sex, profileInput.height_cm, profileInput.weight_kg,
    profileInput.activity_level, profileInput.dietary_preference, profileInput.fitness_goal,
    profileInput.restrictions, targets.daily_calorie_target, targets.protein_target_g,
    targets.carbs_target_g, targets.fat_target_g, targets.fiber_target_g,
    targets.water_target_ml, createdAt
  );

  const getFood = db.prepare('SELECT * FROM foods WHERE id = ?');
  const insertMeal = db.prepare(`
    INSERT INTO meal_records (
      id, user_id, food_id, meal_name, meal_type, entry_date, serving_multiplier, serving_grams,
      calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
      vitamin_c_mg, iron_mg, calcium_mg, potassium_mg, source, ai_predicted_name, ai_confidence, ai_corrected, notes, logged_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleSchedule: Array<{ dayOffset: number; foodId: string; mealType: MealType; mult: number; source: string; note: string }> = [
    // Today (partial day so remaining calories are meaningful!)
    { dayOffset: 0, foodId: 'food_oats_berries', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample log — morning breakfast' },
    { dayOffset: 0, foodId: 'food_boiled_eggs', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample log — added protein' },
    { dayOffset: 0, foodId: 'food_chicken_tikka', mealType: 'lunch', mult: 1, source: 'ai_scan', note: 'Sample AI photo scan' },
    { dayOffset: 0, foodId: 'food_yellow_dal', mealType: 'lunch', mult: 1, source: 'ai_scan', note: 'Sample AI photo scan' },
    { dayOffset: 0, foodId: 'food_basmati_rice', mealType: 'lunch', mult: 0.75, source: 'ai_scan', note: 'Sample log — adjusted portion' },
    { dayOffset: 0, foodId: 'food_roasted_almonds', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample log — study break' },
    // Yesterday
    { dayOffset: 1, foodId: 'food_idli_sambar', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 1, foodId: 'food_quinoa_chickpea_bowl', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 1, foodId: 'food_apple_pb', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 1, foodId: 'food_baked_salmon', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 1, foodId: 'food_steamed_broccolini', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    // 2 days ago
    { dayOffset: 2, foodId: 'food_poha', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 2, foodId: 'food_rajma_chawal', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 2, foodId: 'food_potato_chips', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 2, foodId: 'food_paneer_tikka', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 2, foodId: 'food_wheat_roti', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    // 3 days ago
    { dayOffset: 3, foodId: 'food_greek_yogurt_bowl', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 3, foodId: 'food_grilled_chicken', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 3, foodId: 'food_brown_rice', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 3, foodId: 'food_sprouts_chaat', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 3, foodId: 'food_chana_masala', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 3, foodId: 'food_wheat_roti', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    // 4 days ago
    { dayOffset: 4, foodId: 'food_avocado_toast', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 4, foodId: 'food_tofu_stir_fry', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 4, foodId: 'food_sugary_soda', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 4, foodId: 'food_palak_paneer', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 4, foodId: 'food_wheat_roti', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    // 5 days ago
    { dayOffset: 5, foodId: 'food_masala_dosa', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 5, foodId: 'food_quinoa_chickpea_bowl', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 5, foodId: 'food_banana', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 5, foodId: 'food_baked_salmon', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
    // 6 days ago
    { dayOffset: 6, foodId: 'food_ragi_dosa', mealType: 'breakfast', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 6, foodId: 'food_chicken_tikka', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 6, foodId: 'food_brown_rice', mealType: 'lunch', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 6, foodId: 'food_green_smoothie', mealType: 'snack', mult: 1, source: 'manual', note: 'Sample history' },
    { dayOffset: 6, foodId: 'food_tofu_stir_fry', mealType: 'dinner', mult: 1, source: 'manual', note: 'Sample history' },
  ];

  for (const item of sampleSchedule) {
    const food = getFood.get(item.foodId) as FoodRow | undefined;
    if (!food) continue;
    const d = dateDaysAgo(item.dayOffset);
    insertMeal.run(
      crypto.randomUUID(),
      userId,
      food.id,
      food.name,
      item.mealType,
      d,
      item.mult,
      Math.round(food.serving_grams * item.mult),
      Math.round(food.calories * item.mult),
      Number((food.protein_g * item.mult).toFixed(1)),
      Number((food.carbs_g * item.mult).toFixed(1)),
      Number((food.fat_g * item.mult).toFixed(1)),
      Number((food.fiber_g * item.mult).toFixed(1)),
      Number((food.sugar_g * item.mult).toFixed(1)),
      Math.round(food.sodium_mg * item.mult),
      Number((food.vitamin_c_mg * item.mult).toFixed(1)),
      Number((food.iron_mg * item.mult).toFixed(1)),
      Math.round(food.calcium_mg * item.mult),
      Math.round(food.potassium_mg * item.mult),
      item.source,
      item.source === 'ai_scan' ? food.name : null,
      item.source === 'ai_scan' ? 0.89 : null,
      0,
      item.note,
      new Date().toISOString()
    );
  }

  // Also seed one initial personalized diet plan
  const allFoods = db.prepare('SELECT * FROM foods').all() as unknown as FoodRow[];
  const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId) as unknown as ProfileRow;
  const plan = buildDeterministicDietPlan(profileRow, allFoods);
  db.prepare('INSERT INTO diet_plans (id, user_id, plan_date, summary, target_calories, plan_json, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    crypto.randomUUID(), userId, dateDaysAgo(0), plan.summary, profileRow.daily_calorie_target, JSON.stringify(plan), 'engine', createdAt
  );

  const token = createSession(userId);
  return {
    user: { id: userId, email, fullName: 'Aarav Sharma (Sample Profile)', isDemo: true, createdAt },
    token,
  };
}
