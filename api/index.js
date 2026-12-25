// server/app.ts
import crypto2 from "node:crypto";
import express from "express";
import { z } from "zod";

// server/db.ts
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
function resolveWritableDataDir() {
  const preferred = path.resolve(process.cwd(), "data");
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), "nutriai-data");
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
}
var DATA_DIR = resolveWritableDataDir();
var DB_PATH = path.join(DATA_DIR, "nutriai.sqlite");
var db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys = ON;");
try {
  db.exec("PRAGMA journal_mode = WAL;");
} catch {
  db.exec("PRAGMA journal_mode = DELETE;");
}
function initDatabase() {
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
var REFERENCE_FOODS = [
  // Breakfast
  { id: "food_oats_berries", name: "Oatmeal with Berries & Chia", category: "Breakfast", diet_type: "vegetarian", serving_unit: "1 bowl", serving_grams: 280, calories: 340, protein_g: 13.5, carbs_g: 52, fat_g: 9.2, fiber_g: 8.5, sugar_g: 11.2, sodium_mg: 95, vitamin_c_mg: 14, iron_mg: 2.8, calcium_mg: 185, potassium_mg: 390, source_label: "USDA SR / reference estimate", is_whole_food: 1 },
  { id: "food_idli_sambar", name: "Steamed Idli with Sambar (3 pcs)", category: "Breakfast", diet_type: "vegan", serving_unit: "3 idlis + bowl", serving_grams: 310, calories: 275, protein_g: 9.8, carbs_g: 52.5, fat_g: 2.8, fiber_g: 6.2, sugar_g: 4.5, sodium_mg: 480, vitamin_c_mg: 7.5, iron_mg: 2.1, calcium_mg: 72, potassium_mg: 310, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_masala_dosa", name: "Masala Dosa with Chutney", category: "Breakfast", diet_type: "vegetarian", serving_unit: "1 dosa", serving_grams: 240, calories: 420, protein_g: 8.5, carbs_g: 61, fat_g: 15.8, fiber_g: 4.8, sugar_g: 4.1, sodium_mg: 610, vitamin_c_mg: 11, iron_mg: 2.4, calcium_mg: 55, potassium_mg: 340, source_label: "IFCT / reference estimate", is_whole_food: 0 },
  { id: "food_ragi_dosa", name: "Ragi (Finger Millet) Dosa", category: "Breakfast", diet_type: "vegan", serving_unit: "2 small dosas", serving_grams: 190, calories: 240, protein_g: 7.4, carbs_g: 44, fat_g: 3.9, fiber_g: 7.2, sugar_g: 1.8, sodium_mg: 320, vitamin_c_mg: 2, iron_mg: 3.6, calcium_mg: 210, potassium_mg: 295, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_poha", name: "Vegetable Poha with Peanuts", category: "Breakfast", diet_type: "vegan", serving_unit: "1 medium bowl", serving_grams: 210, calories: 265, protein_g: 6.5, carbs_g: 44.5, fat_g: 6.8, fiber_g: 3.6, sugar_g: 3, sodium_mg: 390, vitamin_c_mg: 16, iron_mg: 2.9, calcium_mg: 42, potassium_mg: 210, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_upma", name: "Vegetable Rava Upma", category: "Breakfast", diet_type: "vegetarian", serving_unit: "1 bowl", serving_grams: 220, calories: 255, protein_g: 6.8, carbs_g: 41, fat_g: 7.2, fiber_g: 3.5, sugar_g: 2.4, sodium_mg: 410, vitamin_c_mg: 9, iron_mg: 1.8, calcium_mg: 38, potassium_mg: 185, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_boiled_eggs", name: "Boiled Eggs (2 large)", category: "Breakfast", diet_type: "non-vegetarian", serving_unit: "2 eggs", serving_grams: 100, calories: 155, protein_g: 12.6, carbs_g: 1.1, fat_g: 10.6, fiber_g: 0, sugar_g: 1.1, sodium_mg: 124, vitamin_c_mg: 0, iron_mg: 1.2, calcium_mg: 50, potassium_mg: 126, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_avocado_toast", name: "Whole-Grain Avocado Toast", category: "Breakfast", diet_type: "vegan", serving_unit: "2 slices", serving_grams: 175, calories: 310, protein_g: 8.6, carbs_g: 31, fat_g: 17.5, fiber_g: 9.4, sugar_g: 2.8, sodium_mg: 295, vitamin_c_mg: 8.2, iron_mg: 2.1, calcium_mg: 62, potassium_mg: 445, source_label: "USDA SR / reference estimate", is_whole_food: 1 },
  { id: "food_greek_yogurt_bowl", name: "Plain Greek Yogurt & Berries", category: "Breakfast", diet_type: "vegetarian", serving_unit: "1 bowl", serving_grams: 220, calories: 205, protein_g: 19.2, carbs_g: 18, fat_g: 5.8, fiber_g: 3.1, sugar_g: 12.4, sodium_mg: 70, vitamin_c_mg: 18, iron_mg: 0.4, calcium_mg: 230, potassium_mg: 310, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_croissant", name: "Butter Croissant", category: "Breakfast", diet_type: "vegetarian", serving_unit: "1 medium", serving_grams: 67, calories: 272, protein_g: 5.5, carbs_g: 31, fat_g: 14.1, fiber_g: 1.7, sugar_g: 7.5, sodium_mg: 310, vitamin_c_mg: 0, iron_mg: 1.3, calcium_mg: 25, potassium_mg: 79, source_label: "USDA FoodData Central", is_whole_food: 0 },
  { id: "food_white_bread", name: "White Toast with Jam (2 slices)", category: "Breakfast", diet_type: "vegan", serving_unit: "2 slices", serving_grams: 90, calories: 250, protein_g: 5.2, carbs_g: 50, fat_g: 2.6, fiber_g: 1.6, sugar_g: 20.5, sodium_mg: 315, vitamin_c_mg: 2, iron_mg: 2, calcium_mg: 68, potassium_mg: 90, source_label: "USDA FoodData Central", is_whole_food: 0 },
  // Lunch / Mains
  { id: "food_quinoa_chickpea_bowl", name: "Quinoa Chickpea Harvest Bowl", category: "Lunch", diet_type: "vegan", serving_unit: "1 large bowl", serving_grams: 340, calories: 445, protein_g: 17.5, carbs_g: 58, fat_g: 16, fiber_g: 11.4, sugar_g: 6.2, sodium_mg: 340, vitamin_c_mg: 28, iron_mg: 4.5, calcium_mg: 115, potassium_mg: 690, source_label: "USDA SR / reference estimate", is_whole_food: 1 },
  { id: "food_yellow_dal", name: "Yellow Lentil Dal (Tadka)", category: "Lunch", diet_type: "vegan", serving_unit: "1 medium bowl", serving_grams: 240, calories: 215, protein_g: 12.2, carbs_g: 31, fat_g: 4.8, fiber_g: 8.6, sugar_g: 2.9, sodium_mg: 380, vitamin_c_mg: 4.5, iron_mg: 3.1, calcium_mg: 38, potassium_mg: 380, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_basmati_rice", name: "Cooked White Basmati Rice", category: "Grain", diet_type: "vegan", serving_unit: "1 cup cooked", serving_grams: 160, calories: 208, protein_g: 4.3, carbs_g: 45, fat_g: 0.4, fiber_g: 0.6, sugar_g: 0.1, sodium_mg: 4, vitamin_c_mg: 0, iron_mg: 0.4, calcium_mg: 16, potassium_mg: 55, source_label: "USDA FoodData Central", is_whole_food: 0 },
  { id: "food_brown_rice", name: "Cooked Brown Rice", category: "Grain", diet_type: "vegan", serving_unit: "1 cup cooked", serving_grams: 195, calories: 216, protein_g: 5, carbs_g: 45, fat_g: 1.8, fiber_g: 3.5, sugar_g: 0.7, sodium_mg: 10, vitamin_c_mg: 0, iron_mg: 0.8, calcium_mg: 20, potassium_mg: 154, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_wheat_roti", name: "Whole Wheat Roti / Chapati (2 pcs)", category: "Grain", diet_type: "vegan", serving_unit: "2 rotis", serving_grams: 85, calories: 210, protein_g: 7.4, carbs_g: 38, fat_g: 2.9, fiber_g: 6, sugar_g: 0.8, sodium_mg: 140, vitamin_c_mg: 0, iron_mg: 2.2, calcium_mg: 24, potassium_mg: 175, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_chicken_tikka", name: "Grilled Chicken Tikka", category: "Protein", diet_type: "non-vegetarian", serving_unit: "150g portion", serving_grams: 150, calories: 245, protein_g: 36, carbs_g: 4.5, fat_g: 8.8, fiber_g: 0.8, sugar_g: 1.9, sodium_mg: 430, vitamin_c_mg: 6, iron_mg: 1.4, calcium_mg: 45, potassium_mg: 390, source_label: "USDA / reference estimate", is_whole_food: 1 },
  { id: "food_grilled_chicken", name: "Grilled Chicken Breast & Herbs", category: "Protein", diet_type: "non-vegetarian", serving_unit: "140g fillet", serving_grams: 140, calories: 230, protein_g: 42.5, carbs_g: 0, fat_g: 5, fiber_g: 0, sugar_g: 0, sodium_mg: 190, vitamin_c_mg: 0, iron_mg: 1.3, calcium_mg: 20, potassium_mg: 365, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_baked_salmon", name: "Lemon Herb Baked Salmon", category: "Dinner", diet_type: "non-vegetarian", serving_unit: "150g fillet", serving_grams: 150, calories: 310, protein_g: 34, carbs_g: 0.5, fat_g: 18.2, fiber_g: 0, sugar_g: 0, sodium_mg: 180, vitamin_c_mg: 4.2, iron_mg: 0.7, calcium_mg: 22, potassium_mg: 560, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_paneer_tikka", name: "Herb Roasted Paneer & Veggies", category: "Dinner", diet_type: "vegetarian", serving_unit: "1 plate (150g paneer)", serving_grams: 260, calories: 365, protein_g: 23, carbs_g: 14.5, fat_g: 23.5, fiber_g: 4.2, sugar_g: 5, sodium_mg: 340, vitamin_c_mg: 32, iron_mg: 1.6, calcium_mg: 410, potassium_mg: 350, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_palak_paneer", name: "Palak Paneer (Spinach & Cottage Cheese)", category: "Dinner", diet_type: "vegetarian", serving_unit: "1 bowl", serving_grams: 240, calories: 330, protein_g: 17.8, carbs_g: 12, fat_g: 24, fiber_g: 4.5, sugar_g: 3.1, sodium_mg: 495, vitamin_c_mg: 24, iron_mg: 3.9, calcium_mg: 380, potassium_mg: 485, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_rajma_chawal", name: "Rajma Chawal (Kidney Beans & Rice)", category: "Lunch", diet_type: "vegan", serving_unit: "1 plate", serving_grams: 340, calories: 415, protein_g: 15.8, carbs_g: 72, fat_g: 6.4, fiber_g: 11.2, sugar_g: 3.8, sodium_mg: 420, vitamin_c_mg: 7.2, iron_mg: 3.8, calcium_mg: 76, potassium_mg: 620, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_chana_masala", name: "Chana Masala (Spiced Chickpeas)", category: "Dinner", diet_type: "vegan", serving_unit: "1 bowl", serving_grams: 240, calories: 280, protein_g: 13, carbs_g: 40.5, fat_g: 7.6, fiber_g: 10.4, sugar_g: 6.5, sodium_mg: 450, vitamin_c_mg: 14.5, iron_mg: 3.5, calcium_mg: 82, potassium_mg: 465, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_tofu_stir_fry", name: "Tofu & Broccoli Vegetable Stir Fry", category: "Dinner", diet_type: "vegan", serving_unit: "1 large plate", serving_grams: 300, calories: 295, protein_g: 21.5, carbs_g: 19, fat_g: 14.8, fiber_g: 6.8, sugar_g: 4.5, sodium_mg: 410, vitamin_c_mg: 68, iron_mg: 3.4, calcium_mg: 285, potassium_mg: 515, source_label: "USDA SR / reference estimate", is_whole_food: 1 },
  { id: "food_cucumber_salad", name: "Cucumber Tomato Onion Salad", category: "Vegetable", diet_type: "vegan", serving_unit: "1 side bowl", serving_grams: 130, calories: 38, protein_g: 1.4, carbs_g: 7.8, fat_g: 0.3, fiber_g: 2.1, sugar_g: 4.2, sodium_mg: 18, vitamin_c_mg: 17, iron_mg: 0.5, calcium_mg: 22, potassium_mg: 265, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_steamed_broccolini", name: "Steamed Broccolini & Sweet Potato", category: "Vegetable", diet_type: "vegan", serving_unit: "1 side plate", serving_grams: 210, calories: 165, protein_g: 5.2, carbs_g: 32, fat_g: 2.1, fiber_g: 6.4, sugar_g: 6.8, sodium_mg: 65, vitamin_c_mg: 74, iron_mg: 1.6, calcium_mg: 68, potassium_mg: 690, source_label: "USDA FoodData Central", is_whole_food: 1 },
  // Snacks & Drinks
  { id: "food_roasted_almonds", name: "Roasted Unsalted Almonds", category: "Snack", diet_type: "vegan", serving_unit: "1 handful (28g)", serving_grams: 28, calories: 164, protein_g: 6, carbs_g: 6.1, fat_g: 14.2, fiber_g: 3.5, sugar_g: 1.2, sodium_mg: 1, vitamin_c_mg: 0, iron_mg: 1.1, calcium_mg: 76, potassium_mg: 208, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_sprouts_chaat", name: "Moong Sprouts Chaat", category: "Snack", diet_type: "vegan", serving_unit: "1 bowl", serving_grams: 160, calories: 145, protein_g: 9.8, carbs_g: 23, fat_g: 1.2, fiber_g: 6.4, sugar_g: 4.5, sodium_mg: 165, vitamin_c_mg: 26, iron_mg: 2.2, calcium_mg: 44, potassium_mg: 345, source_label: "IFCT / reference estimate", is_whole_food: 1 },
  { id: "food_banana", name: "Fresh Banana (1 medium)", category: "Snack", diet_type: "vegan", serving_unit: "1 medium", serving_grams: 118, calories: 105, protein_g: 1.3, carbs_g: 27, fat_g: 0.4, fiber_g: 3.1, sugar_g: 14.4, sodium_mg: 1, vitamin_c_mg: 10.3, iron_mg: 0.3, calcium_mg: 6, potassium_mg: 422, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_apple_pb", name: "Apple Slices & Peanut Butter", category: "Snack", diet_type: "vegan", serving_unit: "1 apple + 1 tbsp PB", serving_grams: 195, calories: 190, protein_g: 4.4, carbs_g: 28, fat_g: 8.3, fiber_g: 5.4, sugar_g: 20, sodium_mg: 72, vitamin_c_mg: 8.4, iron_mg: 0.5, calcium_mg: 18, potassium_mg: 295, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_orange", name: "Fresh Orange", category: "Snack", diet_type: "vegan", serving_unit: "1 medium", serving_grams: 131, calories: 62, protein_g: 1.2, carbs_g: 15.4, fat_g: 0.2, fiber_g: 3.1, sugar_g: 12.2, sodium_mg: 0, vitamin_c_mg: 69.7, iron_mg: 0.1, calcium_mg: 52, potassium_mg: 237, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_green_smoothie", name: "Spinach, Banana & Chia Smoothie", category: "Snack", diet_type: "vegan", serving_unit: "1 tall glass", serving_grams: 300, calories: 185, protein_g: 5.6, carbs_g: 29, fat_g: 5.4, fiber_g: 7.2, sugar_g: 13.5, sodium_mg: 45, vitamin_c_mg: 38, iron_mg: 2.3, calcium_mg: 145, potassium_mg: 520, source_label: "USDA SR / reference estimate", is_whole_food: 1 },
  { id: "food_sparkling_lime", name: "Infused Sparkling Lime Mint Water", category: "Snack", diet_type: "vegan", serving_unit: "1 glass (330ml)", serving_grams: 330, calories: 8, protein_g: 0.1, carbs_g: 2.2, fat_g: 0, fiber_g: 0.1, sugar_g: 0.4, sodium_mg: 8, vitamin_c_mg: 8.5, iron_mg: 0, calcium_mg: 8, potassium_mg: 35, source_label: "USDA FoodData Central", is_whole_food: 1 },
  { id: "food_sugary_soda", name: "Sweetened Cola / Soda", category: "Snack", diet_type: "vegan", serving_unit: "1 can (355ml)", serving_grams: 355, calories: 140, protein_g: 0, carbs_g: 39, fat_g: 0, fiber_g: 0, sugar_g: 39, sodium_mg: 45, vitamin_c_mg: 0, iron_mg: 0, calcium_mg: 8, potassium_mg: 7, source_label: "USDA FoodData Central", is_whole_food: 0 },
  { id: "food_potato_chips", name: "Fried Potato Chips", category: "Snack", diet_type: "vegan", serving_unit: "1 small bag (42g)", serving_grams: 42, calories: 225, protein_g: 2.8, carbs_g: 22.4, fat_g: 14.5, fiber_g: 1.8, sugar_g: 0.3, sodium_mg: 230, vitamin_c_mg: 6.5, iron_mg: 0.6, calcium_mg: 10, potassium_mg: 480, source_label: "USDA FoodData Central", is_whole_food: 0 },
  { id: "food_french_fries", name: "Deep-Fried French Fries", category: "Snack", diet_type: "vegan", serving_unit: "1 medium serving", serving_grams: 117, calories: 365, protein_g: 4, carbs_g: 48, fat_g: 17, fiber_g: 4.4, sugar_g: 0.3, sodium_mg: 246, vitamin_c_mg: 5.5, iron_mg: 1, calcium_mg: 21, potassium_mg: 675, source_label: "USDA FoodData Central", is_whole_food: 0 }
];
var REFERENCE_SWAPS = [
  { id: "swap_soda", from_food_id: "food_sugary_soda", to_food_id: "food_sparkling_lime", reason: "Cuts 38.6 g added sugar and 132 kcal per drink while keeping hydration refreshing.", tip: "Squeeze fresh lime and crush mint leaves in chilled sparkling water." },
  { id: "swap_chips", from_food_id: "food_potato_chips", to_food_id: "food_roasted_almonds", reason: "Adds +3.2 g protein, +1.7 g fiber, and replaces refined starch with unsaturated fats.", tip: "Portion a small handful (28 g) into a bowl instead of eating from the packet." },
  { id: "swap_rice", from_food_id: "food_basmati_rice", to_food_id: "food_brown_rice", reason: "Increases dietary fiber nearly 6\xD7 (3.5 g vs 0.6 g) for steadier post-meal energy.", tip: "Soak brown rice for 20 minutes before cooking for a softer, fluffier texture." },
  { id: "swap_bread", from_food_id: "food_white_bread", to_food_id: "food_avocado_toast", reason: "Adds +7.8 g fiber and cuts sugar by 17.7 g for significantly longer morning fullness.", tip: "Top whole-grain sourdough with mashed avocado, black pepper, and lemon." },
  { id: "swap_dosa", from_food_id: "food_masala_dosa", to_food_id: "food_ragi_dosa", reason: "Lowers calories by 180 kcal, boosts calcium nearly 4\xD7 (210 mg), and cuts sodium in half.", tip: "Pair ragi dosa with vegetable-rich sambar for extra plant protein." },
  { id: "swap_fries", from_food_id: "food_french_fries", to_food_id: "food_steamed_broccolini", reason: "Saves 200 kcal and 14.9 g fat while raising vitamin C from 5.5 mg to 74 mg.", tip: "Roast sweet potato wedges in 1 tsp olive oil and smoked paprika for crispness." },
  { id: "swap_croissant", from_food_id: "food_croissant", to_food_id: "food_greek_yogurt_bowl", reason: "Triples protein (+13.7 g) and adds 205 mg extra calcium with 67 fewer calories.", tip: "Swirl in berries and toasted seeds for crunch instead of flavored syrups." },
  { id: "swap_evening_fried", from_food_id: "food_potato_chips", to_food_id: "food_sprouts_chaat", reason: "Boosts protein by +7.0 g, triples fiber (+4.6 g), and reduces fat by 13.3 g.", tip: "Toss steamed moong sprouts with diced cucumber, tomato, lemon, and roasted cumin." }
];
function seedFoodsIfEmpty() {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM foods").get();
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
        f.id,
        f.name,
        f.category,
        f.diet_type,
        f.serving_unit,
        f.serving_grams,
        f.calories,
        f.protein_g,
        f.carbs_g,
        f.fat_g,
        f.fiber_g,
        f.sugar_g,
        f.sodium_mg,
        f.vitamin_c_mg,
        f.iron_mg,
        f.calcium_mg,
        f.potassium_mg,
        f.source_label,
        f.is_whole_food
      );
    }
  }
  const swapCount = db.prepare("SELECT COUNT(*) as cnt FROM health_swaps").get();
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
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}
function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1e3;
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  db.prepare("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").run(
    token,
    userId,
    expiresAt,
    (/* @__PURE__ */ new Date()).toISOString()
  );
  return token;
}
function getUserByToken(token) {
  const row = db.prepare(`
    SELECT u.id, u.email, u.full_name, u.is_demo, u.created_at, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    isDemo: row.is_demo === 1,
    createdAt: row.created_at
  };
}
function calculateNutritionTargets(params) {
  const sexOffset = params.sex === "male" ? 5 : params.sex === "female" ? -161 : -78;
  const bmr = 10 * params.weight_kg + 6.25 * params.height_cm - 5 * params.age + sexOffset;
  const multipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9
  };
  const tdee = bmr * (multipliers[params.activity_level] ?? 1.55);
  let targetCalories = tdee;
  if (params.fitness_goal === "weight_loss") {
    targetCalories = Math.max(1200, tdee - 400);
  } else if (params.fitness_goal === "weight_gain") {
    targetCalories = tdee + 300;
  }
  targetCalories = Math.round(targetCalories / 10) * 10;
  const proteinRatio = params.fitness_goal === "weight_loss" ? 0.28 : params.fitness_goal === "weight_gain" ? 0.25 : 0.24;
  const fatRatio = 0.27;
  const carbsRatio = 1 - proteinRatio - fatRatio;
  const proteinTarget = Math.round(targetCalories * proteinRatio / 4);
  const fatTarget = Math.round(targetCalories * fatRatio / 9);
  const carbsTarget = Math.round(targetCalories * carbsRatio / 4);
  const fiberTarget = Math.max(25, Math.round(targetCalories / 1e3 * 14));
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
    water_target_ml: waterTarget
  };
}
function dateDaysAgo(daysAgo) {
  const d = /* @__PURE__ */ new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}
function buildDeterministicDietPlan(profile, foods) {
  const allowed = foods.filter((f) => {
    if (profile.dietary_preference === "vegan") return f.diet_type === "vegan";
    if (profile.dietary_preference === "vegetarian") return f.diet_type === "vegetarian" || f.diet_type === "vegan";
    return true;
  });
  const restrictionTokens = profile.restrictions.toLowerCase().split(/[,;/]+/).map((s) => s.trim()).filter(Boolean);
  const safeFoods = allowed.filter((f) => {
    const lower = f.name.toLowerCase();
    return !restrictionTokens.some((token) => lower.includes(token));
  });
  const pool = safeFoods.length >= 6 ? safeFoods : allowed;
  const pick = (categories, fallbackIdx, preferWhole = true) => {
    const matches = pool.filter(
      (f) => categories.includes(f.category) && (!preferWhole || f.is_whole_food === 1)
    );
    if (matches.length > 0) {
      return matches[fallbackIdx % matches.length];
    }
    return pool[fallbackIdx % pool.length];
  };
  const daySeed = (/* @__PURE__ */ new Date()).getDate();
  const breakfast = pick(["Breakfast"], daySeed);
  const lunchMain = pick(["Lunch"], daySeed + 1);
  const lunchSide = pick(["Vegetable"], daySeed);
  const snack = pick(["Snack"], daySeed + 2);
  const dinnerMain = pick(["Dinner", "Protein"], daySeed + 3);
  const dinnerSide = pick(["Grain"], daySeed + 1);
  const rawItems = [
    { slot: "breakfast", time: "8:00 AM", food: breakfast, note: "Steady-release carbohydrates and morning protein." },
    { slot: "lunch", time: "1:00 PM", food: lunchMain, note: "Balanced primary meal with fiber and micronutrients." },
    { slot: "lunch", time: "1:00 PM", food: lunchSide, note: "Adds volume, vitamin C, and hydration." },
    { slot: "snack", time: "4:30 PM", food: snack, note: "Prevents late-afternoon energy dips." },
    { slot: "dinner", time: "7:30 PM", food: dinnerMain, note: "Protein-forward evening recovery meal." },
    { slot: "dinner", time: "7:30 PM", food: dinnerSide, note: "Supports evening satiety without excess sugar." }
  ];
  const baseSum = rawItems.reduce((sum, item) => sum + item.food.calories, 0) || 1;
  const scaleFactor = Math.min(1.6, Math.max(0.75, profile.daily_calorie_target / baseSum));
  const meals = rawItems.map((item) => {
    const mult = Math.round(scaleFactor * 4) / 4;
    return {
      mealType: item.slot,
      suggestedTime: item.time,
      foodId: item.food.id,
      name: item.food.name,
      servingDescription: `${mult === 1 ? "" : `${mult}\xD7 `}${item.food.serving_unit} (~${Math.round(item.food.serving_grams * mult)}g)`,
      servingMultiplier: mult,
      calories: Math.round(item.food.calories * mult),
      proteinG: Number((item.food.protein_g * mult).toFixed(1)),
      carbsG: Number((item.food.carbs_g * mult).toFixed(1)),
      fatG: Number((item.food.fat_g * mult).toFixed(1)),
      fiberG: Number((item.food.fiber_g * mult).toFixed(1)),
      rationale: item.note
    };
  });
  const totals = meals.reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      proteinG: Number((acc.proteinG + m.proteinG).toFixed(1)),
      carbsG: Number((acc.carbsG + m.carbsG).toFixed(1)),
      fatG: Number((acc.fatG + m.fatG).toFixed(1)),
      fiberG: Number((acc.fiberG + m.fiberG).toFixed(1))
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
  );
  return {
    summary: `Structured ${profile.dietary_preference} day plan aligned to ${profile.fitness_goal.replace("_", " ")} (${profile.daily_calorie_target} kcal target).`,
    hydrationTip: `Aim for ${(profile.water_target_ml / 1e3).toFixed(1)} L of water spread across waking hours, including one glass before each main meal.`,
    meals,
    totals
  };
}
function createDemoWorkspace() {
  const userId = `demo_${crypto.randomUUID().slice(0, 8)}`;
  const email = `demo+${userId}@nutriai.local`;
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  const passwordHash = hashPassword(crypto.randomBytes(32).toString("hex"));
  db.prepare("INSERT INTO users (id, email, password_hash, full_name, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)").run(
    userId,
    email,
    passwordHash,
    "Aarav Sharma (Sample Profile)",
    createdAt
  );
  const profileInput = {
    age: 22,
    sex: "male",
    height_cm: 175,
    weight_kg: 71,
    activity_level: "moderate",
    dietary_preference: "non-vegetarian",
    fitness_goal: "weight_loss",
    restrictions: "shellfish"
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
    userId,
    profileInput.age,
    profileInput.sex,
    profileInput.height_cm,
    profileInput.weight_kg,
    profileInput.activity_level,
    profileInput.dietary_preference,
    profileInput.fitness_goal,
    profileInput.restrictions,
    targets.daily_calorie_target,
    targets.protein_target_g,
    targets.carbs_target_g,
    targets.fat_target_g,
    targets.fiber_target_g,
    targets.water_target_ml,
    createdAt
  );
  const getFood = db.prepare("SELECT * FROM foods WHERE id = ?");
  const insertMeal = db.prepare(`
    INSERT INTO meal_records (
      id, user_id, food_id, meal_name, meal_type, entry_date, serving_multiplier, serving_grams,
      calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
      vitamin_c_mg, iron_mg, calcium_mg, potassium_mg, source, ai_predicted_name, ai_confidence, ai_corrected, notes, logged_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const sampleSchedule = [
    // Today (partial day so remaining calories are meaningful!)
    { dayOffset: 0, foodId: "food_oats_berries", mealType: "breakfast", mult: 1, source: "manual", note: "Sample log \u2014 morning breakfast" },
    { dayOffset: 0, foodId: "food_boiled_eggs", mealType: "breakfast", mult: 1, source: "manual", note: "Sample log \u2014 added protein" },
    { dayOffset: 0, foodId: "food_chicken_tikka", mealType: "lunch", mult: 1, source: "ai_scan", note: "Sample AI photo scan" },
    { dayOffset: 0, foodId: "food_yellow_dal", mealType: "lunch", mult: 1, source: "ai_scan", note: "Sample AI photo scan" },
    { dayOffset: 0, foodId: "food_basmati_rice", mealType: "lunch", mult: 0.75, source: "ai_scan", note: "Sample log \u2014 adjusted portion" },
    { dayOffset: 0, foodId: "food_roasted_almonds", mealType: "snack", mult: 1, source: "manual", note: "Sample log \u2014 study break" },
    // Yesterday
    { dayOffset: 1, foodId: "food_idli_sambar", mealType: "breakfast", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 1, foodId: "food_quinoa_chickpea_bowl", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 1, foodId: "food_apple_pb", mealType: "snack", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 1, foodId: "food_baked_salmon", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 1, foodId: "food_steamed_broccolini", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    // 2 days ago
    { dayOffset: 2, foodId: "food_poha", mealType: "breakfast", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 2, foodId: "food_rajma_chawal", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 2, foodId: "food_potato_chips", mealType: "snack", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 2, foodId: "food_paneer_tikka", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 2, foodId: "food_wheat_roti", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    // 3 days ago
    { dayOffset: 3, foodId: "food_greek_yogurt_bowl", mealType: "breakfast", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 3, foodId: "food_grilled_chicken", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 3, foodId: "food_brown_rice", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 3, foodId: "food_sprouts_chaat", mealType: "snack", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 3, foodId: "food_chana_masala", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 3, foodId: "food_wheat_roti", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    // 4 days ago
    { dayOffset: 4, foodId: "food_avocado_toast", mealType: "breakfast", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 4, foodId: "food_tofu_stir_fry", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 4, foodId: "food_sugary_soda", mealType: "snack", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 4, foodId: "food_palak_paneer", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 4, foodId: "food_wheat_roti", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    // 5 days ago
    { dayOffset: 5, foodId: "food_masala_dosa", mealType: "breakfast", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 5, foodId: "food_quinoa_chickpea_bowl", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 5, foodId: "food_banana", mealType: "snack", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 5, foodId: "food_baked_salmon", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" },
    // 6 days ago
    { dayOffset: 6, foodId: "food_ragi_dosa", mealType: "breakfast", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 6, foodId: "food_chicken_tikka", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 6, foodId: "food_brown_rice", mealType: "lunch", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 6, foodId: "food_green_smoothie", mealType: "snack", mult: 1, source: "manual", note: "Sample history" },
    { dayOffset: 6, foodId: "food_tofu_stir_fry", mealType: "dinner", mult: 1, source: "manual", note: "Sample history" }
  ];
  for (const item of sampleSchedule) {
    const food = getFood.get(item.foodId);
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
      item.source === "ai_scan" ? food.name : null,
      item.source === "ai_scan" ? 0.89 : null,
      0,
      item.note,
      (/* @__PURE__ */ new Date()).toISOString()
    );
  }
  const allFoods = db.prepare("SELECT * FROM foods").all();
  const profileRow = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(userId);
  const plan = buildDeterministicDietPlan(profileRow, allFoods);
  db.prepare("INSERT INTO diet_plans (id, user_id, plan_date, summary, target_calories, plan_json, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    crypto.randomUUID(),
    userId,
    dateDaysAgo(0),
    plan.summary,
    profileRow.daily_calorie_target,
    JSON.stringify(plan),
    "engine",
    createdAt
  );
  const token = createSession(userId);
  return {
    user: { id: userId, email, fullName: "Aarav Sharma (Sample Profile)", isDemo: true, createdAt },
    token
  };
}

// server/gemini.ts
import { GoogleGenAI } from "@google/genai";
var cachedAi = null;
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
  }
  return cachedAi;
}
async function analyzeFoodImage(base64Data, mimeType, knownFoods) {
  const ai = getAiClient();
  const catalogList = knownFoods.map((f) => `${f.id}: ${f.name} (${f.calories} kcal per ${f.serving_grams}g)`).join("\n");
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
    model: "gemini-helium",
    input: [
      {
        type: "image",
        mime_type: mimeType,
        data: base64Data
      },
      {
        type: "text",
        text: prompt
      }
    ],
    system_instruction: "You are an honest, scientifically careful nutrition vision system. Distinguish visual estimates from exact lab measurements. Never invent extreme confidence when items are obscured, blended, or ambiguous.",
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          isFoodImage: { type: "boolean" },
          predictedFood: { type: "string" },
          overallConfidence: { type: "number" },
          estimatedServingGrams: { type: "number" },
          detectedItems: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                estimatedGrams: { type: "number" },
                confidence: { type: "number" },
                calories: { type: "number" },
                proteinG: { type: "number" },
                carbsG: { type: "number" },
                fatG: { type: "number" },
                fiberG: { type: "number" },
                matchedFoodId: { type: "string", nullable: true }
              },
              required: ["name", "estimatedGrams", "confidence", "calories", "proteinG", "carbsG", "fatG", "fiberG"]
            }
          },
          alternatives: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                confidence: { type: "number" }
              },
              required: ["label", "confidence"]
            }
          },
          nutritionEstimate: {
            type: "object",
            properties: {
              calories: { type: "number" },
              proteinG: { type: "number" },
              carbsG: { type: "number" },
              fatG: { type: "number" },
              fiberG: { type: "number" },
              sugarG: { type: "number" },
              sodiumMg: { type: "number" },
              vitaminCMg: { type: "number" },
              ironMg: { type: "number" },
              calciumMg: { type: "number" },
              potassiumMg: { type: "number" }
            },
            required: [
              "calories",
              "proteinG",
              "carbsG",
              "fatG",
              "fiberG",
              "sugarG",
              "sodiumMg",
              "vitaminCMg",
              "ironMg",
              "calciumMg",
              "potassiumMg"
            ]
          },
          uncertaintyNote: { type: "string" },
          healthyTip: { type: "string" }
        },
        required: [
          "isFoodImage",
          "predictedFood",
          "overallConfidence",
          "estimatedServingGrams",
          "detectedItems",
          "alternatives",
          "nutritionEstimate",
          "uncertaintyNote",
          "healthyTip"
        ]
      }
    }
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("Empty response returned from food recognition model.");
  }
  const parsed = JSON.parse(text);
  return {
    ...parsed,
    overallConfidence: Math.max(0, Math.min(1, Number(parsed.overallConfidence ?? 0))),
    estimatedServingGrams: Math.max(0, Math.round(Number(parsed.estimatedServingGrams ?? 0))),
    estimationSource: "model_visual_estimate"
  };
}
async function generateAiDietPlan(profile, foods) {
  const ai = getAiClient();
  const eligible = foods.filter((f) => {
    if (profile.dietary_preference === "vegan") return f.diet_type === "vegan";
    if (profile.dietary_preference === "vegetarian") return f.diet_type === "vegetarian" || f.diet_type === "vegan";
    return true;
  });
  const foodList = eligible.filter((f) => f.is_whole_food === 1).map((f) => `${f.id} | ${f.name} | ${f.category} | ${f.serving_unit} (${f.serving_grams}g) | ${f.calories} kcal | P:${f.protein_g}g C:${f.carbs_g}g F:${f.fat_g}g Fiber:${f.fiber_g}g`).join("\n");
  const prompt = `Create a realistic, balanced 1-day meal plan (breakfast, lunch, evening snack, dinner) strictly tailored to this user profile:
- Age: ${profile.age}, Sex: ${profile.sex}, Height: ${profile.height_cm} cm, Weight: ${profile.weight_kg} kg
- Activity level: ${profile.activity_level}
- Dietary preference: ${profile.dietary_preference} (STRICTLY obey this!)
- Fitness goal: ${profile.fitness_goal.replace("_", " ")}
- Dietary restrictions / allergies: ${profile.restrictions || "None specified"} (STRICTLY avoid these!)
- Daily targets: ${profile.daily_calorie_target} kcal, ${profile.protein_target_g}g protein, ${profile.carbs_target_g}g carbs, ${profile.fat_target_g}g fat, ${profile.fiber_target_g}g fiber, ${profile.water_target_ml}ml water.

Pick meals primarily from this verified food catalog so macros match accurately. You may adjust servingMultiplier (e.g. 0.75, 1, 1.25, 1.5) to get total calories within roughly +/-10% of ${profile.daily_calorie_target} kcal. Provide 5 to 6 meal entries covering breakfast, lunch, snack, and dinner.

Food Catalog:
${foodList}`;
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: "You are a careful nutrition planner. Respect dietary preferences and allergies strictly. Use realistic everyday foods and practical portion sizes. Keep copy concise and encouraging without exaggerated medical claims.",
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          summary: { type: "string" },
          hydrationTip: { type: "string" },
          meals: {
            type: "array",
            items: {
              type: "object",
              properties: {
                mealType: { type: "string", enum: ["breakfast", "lunch", "snack", "dinner"] },
                suggestedTime: { type: "string" },
                foodId: { type: "string", nullable: true },
                name: { type: "string" },
                servingDescription: { type: "string" },
                servingMultiplier: { type: "number" },
                calories: { type: "number" },
                proteinG: { type: "number" },
                carbsG: { type: "number" },
                fatG: { type: "number" },
                fiberG: { type: "number" },
                rationale: { type: "string" }
              },
              required: [
                "mealType",
                "suggestedTime",
                "name",
                "servingDescription",
                "servingMultiplier",
                "calories",
                "proteinG",
                "carbsG",
                "fatG",
                "fiberG",
                "rationale"
              ]
            }
          }
        },
        required: ["summary", "hydrationTip", "meals"]
      }
    }
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("Empty response returned from diet planner model.");
  }
  const parsed = JSON.parse(text);
  const foodById = new Map(eligible.map((f) => [f.id, f]));
  const normalizedMeals = parsed.meals.map((m) => {
    const matched = m.foodId ? foodById.get(m.foodId) : void 0;
    const mult = Math.max(0.25, Math.min(3, Number(m.servingMultiplier) || 1));
    if (matched) {
      return {
        ...m,
        servingMultiplier: mult,
        calories: Math.round(matched.calories * mult),
        proteinG: Number((matched.protein_g * mult).toFixed(1)),
        carbsG: Number((matched.carbs_g * mult).toFixed(1)),
        fatG: Number((matched.fat_g * mult).toFixed(1)),
        fiberG: Number((matched.fiber_g * mult).toFixed(1))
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
      fiberG: Number((Number(m.fiberG) || 0).toFixed(1))
    };
  });
  const totals = normalizedMeals.reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      proteinG: Number((acc.proteinG + m.proteinG).toFixed(1)),
      carbsG: Number((acc.carbsG + m.carbsG).toFixed(1)),
      fatG: Number((acc.fatG + m.fatG).toFixed(1)),
      fiberG: Number((acc.fiberG + m.fiberG).toFixed(1))
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
  );
  return {
    summary: parsed.summary,
    hydrationTip: parsed.hydrationTip,
    meals: normalizedMeals,
    totals
  };
}

// server/app.ts
var initialized = false;
function ensureInitialized() {
  if (!initialized) {
    initDatabase();
    initialized = true;
  }
}
function createApiApp() {
  ensureInitialized();
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.disable("x-powered-by");
  app2.use(express.json({ limit: "12mb" }));
  app2.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  function requireAuth(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      res.status(401).json({ error: "Authentication required. Please sign in." });
      return;
    }
    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      res.status(401).json({ error: "Invalid session token." });
      return;
    }
    const user = getUserByToken(token);
    if (!user) {
      res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
      return;
    }
    req.user = user;
    req.authToken = token;
    next();
  }
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  function parseDateParam(raw) {
    if (typeof raw === "string" && dateRegex.test(raw)) {
      return raw;
    }
    return dateDaysAgo(0);
  }
  function formatProfileResponse(row) {
    const metrics = calculateNutritionTargets({
      age: row.age,
      sex: row.sex,
      height_cm: row.height_cm,
      weight_kg: row.weight_kg,
      activity_level: row.activity_level,
      fitness_goal: row.fitness_goal
    });
    return {
      userId: row.user_id,
      age: row.age,
      sex: row.sex,
      heightCm: row.height_cm,
      weightKg: row.weight_kg,
      activityLevel: row.activity_level,
      dietaryPreference: row.dietary_preference,
      fitnessGoal: row.fitness_goal,
      restrictions: row.restrictions,
      dailyCalorieTarget: row.daily_calorie_target,
      proteinTargetG: row.protein_target_g,
      carbsTargetG: row.carbs_target_g,
      fatTargetG: row.fat_target_g,
      fiberTargetG: row.fiber_target_g,
      waterTargetMl: row.water_target_ml,
      onboardingCompleted: row.onboarding_completed === 1,
      updatedAt: row.updated_at,
      bmr: metrics.bmr,
      tdee: metrics.tdee,
      bmi: metrics.bmi
    };
  }
  function formatFood(f) {
    return {
      id: f.id,
      name: f.name,
      category: f.category,
      dietType: f.diet_type,
      servingUnit: f.serving_unit,
      servingGrams: f.serving_grams,
      calories: f.calories,
      proteinG: f.protein_g,
      carbsG: f.carbs_g,
      fatG: f.fat_g,
      fiberG: f.fiber_g,
      sugarG: f.sugar_g,
      sodiumMg: f.sodium_mg,
      vitaminCMg: f.vitamin_c_mg,
      ironMg: f.iron_mg,
      calciumMg: f.calcium_mg,
      potassiumMg: f.potassium_mg,
      sourceLabel: f.source_label,
      isWholeFood: f.is_whole_food === 1
    };
  }
  app2.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      database: "sqlite",
      runtime: process.env.VERCEL ? "vercel-serverless" : "node-server",
      visionConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  const registerSchema = z.object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    password: z.string().min(6).max(128)
  });
  app2.post("/api/auth/register", (req, res) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid registration details." });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existing) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }
      const userId = `usr_${crypto2.randomUUID()}`;
      const createdAt = (/* @__PURE__ */ new Date()).toISOString();
      const passwordHash = hashPassword(parsed.data.password);
      db.prepare("INSERT INTO users (id, email, password_hash, full_name, is_demo, created_at) VALUES (?, ?, ?, ?, 0, ?)").run(
        userId,
        email,
        passwordHash,
        parsed.data.fullName,
        createdAt
      );
      db.prepare(`
        INSERT INTO user_profiles (
          user_id, age, sex, height_cm, weight_kg, activity_level, dietary_preference,
          fitness_goal, restrictions, daily_calorie_target, protein_target_g,
          carbs_target_g, fat_target_g, fiber_target_g, water_target_ml,
          onboarding_completed, updated_at
        ) VALUES (?, 22, 'female', 166, 62, 'moderate', 'vegetarian', 'maintenance', '', 2030, 122, 249, 61, 28, 2170, 0, ?)
      `).run(userId, createdAt);
      const token = createSession(userId);
      const profile = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(userId);
      res.status(201).json({
        token,
        user: { id: userId, email, fullName: parsed.data.fullName, isDemo: false, createdAt },
        profile: formatProfileResponse(profile)
      });
    } catch (err) {
      console.error("[auth/register] error:", err);
      res.status(500).json({ error: "Unable to create account right now. Please try again." });
    }
  });
  const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1)
  });
  app2.post("/api/auth/login", (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Enter a valid email and password." });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const row = db.prepare("SELECT id, email, password_hash, full_name, is_demo, created_at FROM users WHERE email = ?").get(email);
      if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
        res.status(401).json({ error: "Incorrect email or password." });
        return;
      }
      const token = createSession(row.id);
      const profile = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(row.id);
      res.json({
        token,
        user: { id: row.id, email: row.email, fullName: row.full_name, isDemo: row.is_demo === 1, createdAt: row.created_at },
        profile: formatProfileResponse(profile)
      });
    } catch (err) {
      console.error("[auth/login] error:", err);
      res.status(500).json({ error: "Unable to sign in right now. Please try again." });
    }
  });
  app2.post("/api/auth/demo", (_req, res) => {
    try {
      const { user, token } = createDemoWorkspace();
      const profile = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(user.id);
      res.json({
        token,
        user,
        profile: formatProfileResponse(profile)
      });
    } catch (err) {
      console.error("[auth/demo] error:", err);
      res.status(500).json({ error: "Unable to initialize sample workspace. Please try again." });
    }
  });
  app2.post("/api/auth/logout", requireAuth, (req, res) => {
    if (req.authToken) {
      db.prepare("DELETE FROM sessions WHERE token = ?").run(req.authToken);
    }
    res.json({ ok: true });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    const profile = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    res.json({
      user: req.user,
      profile: formatProfileResponse(profile)
    });
  });
  const profileUpdateSchema = z.object({
    fullName: z.string().trim().min(2).max(80).optional(),
    age: z.number().int().min(13).max(110),
    sex: z.enum(["female", "male", "other"]),
    heightCm: z.number().min(100).max(250),
    weightKg: z.number().min(25).max(300),
    activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
    dietaryPreference: z.enum(["vegetarian", "non-vegetarian", "vegan"]),
    fitnessGoal: z.enum(["weight_loss", "weight_gain", "maintenance"]),
    restrictions: z.string().max(300).default("")
  });
  app2.get("/api/profile", requireAuth, (req, res) => {
    const row = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    res.json({ profile: formatProfileResponse(row) });
  });
  app2.put("/api/profile", requireAuth, (req, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid profile values." });
      return;
    }
    const d = parsed.data;
    const targets = calculateNutritionTargets({
      age: d.age,
      sex: d.sex,
      height_cm: d.heightCm,
      weight_kg: d.weightKg,
      activity_level: d.activityLevel,
      fitness_goal: d.fitnessGoal
    });
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (d.fullName) {
      db.prepare("UPDATE users SET full_name = ? WHERE id = ?").run(d.fullName, req.user.id);
    }
    db.prepare(`
      UPDATE user_profiles SET
        age = ?, sex = ?, height_cm = ?, weight_kg = ?,
        activity_level = ?, dietary_preference = ?, fitness_goal = ?,
        restrictions = ?, daily_calorie_target = ?, protein_target_g = ?,
        carbs_target_g = ?, fat_target_g = ?, fiber_target_g = ?,
        water_target_ml = ?, onboarding_completed = 1, updated_at = ?
      WHERE user_id = ?
    `).run(
      d.age,
      d.sex,
      d.heightCm,
      d.weightKg,
      d.activityLevel,
      d.dietaryPreference,
      d.fitnessGoal,
      d.restrictions.trim(),
      targets.daily_calorie_target,
      targets.protein_target_g,
      targets.carbs_target_g,
      targets.fat_target_g,
      targets.fiber_target_g,
      targets.water_target_ml,
      now,
      req.user.id
    );
    const updated = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    const updatedUser = db.prepare("SELECT id, email, full_name, is_demo, created_at FROM users WHERE id = ?").get(req.user.id);
    res.json({
      user: { id: updatedUser.id, email: updatedUser.email, fullName: updatedUser.full_name, isDemo: updatedUser.is_demo === 1, createdAt: updatedUser.created_at },
      profile: formatProfileResponse(updated)
    });
  });
  app2.get("/api/foods", requireAuth, (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const diet = typeof req.query.diet === "string" ? req.query.diet.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const clauses = [];
    const params = [];
    if (q) {
      clauses.push("LOWER(name) LIKE ?");
      params.push(`%${q}%`);
    }
    if (diet === "vegan") {
      clauses.push("diet_type = ?");
      params.push("vegan");
    } else if (diet === "vegetarian") {
      clauses.push("diet_type IN ('vegetarian', 'vegan')");
    } else if (diet === "non-vegetarian") {
      clauses.push("diet_type = ?");
      params.push("non-vegetarian");
    }
    if (category && category !== "All") {
      clauses.push("category = ?");
      params.push(category);
    }
    const sql = `SELECT * FROM foods ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""} ORDER BY name ASC`;
    const rows = db.prepare(sql).all(...params);
    res.json({ foods: rows.map(formatFood) });
  });
  app2.get("/api/foods/:id", requireAuth, (req, res) => {
    const row = db.prepare("SELECT * FROM foods WHERE id = ?").get(String(req.params.id));
    if (!row) {
      res.status(404).json({ error: "Food item not found." });
      return;
    }
    res.json({ food: formatFood(row) });
  });
  const predictSchema = z.object({
    imageBase64: z.string().min(50).max(12e6),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"])
  });
  app2.post("/api/food/predict", requireAuth, async (req, res) => {
    const parsed = predictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please upload a valid JPEG, PNG, or WebP food photo." });
      return;
    }
    const raw = parsed.data.imageBase64;
    const base64Data = raw.includes(",") ? raw.split(",")[1] : raw;
    const knownFoods = db.prepare("SELECT * FROM foods ORDER BY name ASC").all();
    try {
      const prediction = await analyzeFoodImage(base64Data, parsed.data.mimeType, knownFoods);
      const foodMap = new Map(knownFoods.map((f) => [f.id, formatFood(f)]));
      const enrichedItems = prediction.detectedItems.map((item) => ({
        ...item,
        matchedCatalogFood: item.matchedFoodId ? foodMap.get(item.matchedFoodId) ?? null : null
      }));
      res.json({
        prediction: {
          ...prediction,
          detectedItems: enrichedItems
        },
        disclaimer: "Visual predictions are estimates generated from a single photograph. Actual calories and macros vary based on hidden cooking oils, exact weights, sauces, and preparation methods."
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to analyze the image right now.";
      console.error("[food/predict] error:", message);
      res.status(502).json({ error: message });
    }
  });
  function sumMeals(rows) {
    return rows.reduce(
      (acc, r) => ({
        calories: Math.round(acc.calories + Number(r.calories || 0)),
        proteinG: Number((acc.proteinG + Number(r.protein_g || 0)).toFixed(1)),
        carbsG: Number((acc.carbsG + Number(r.carbs_g || 0)).toFixed(1)),
        fatG: Number((acc.fatG + Number(r.fat_g || 0)).toFixed(1)),
        fiberG: Number((acc.fiberG + Number(r.fiber_g || 0)).toFixed(1)),
        sugarG: Number((acc.sugarG + Number(r.sugar_g || 0)).toFixed(1)),
        sodiumMg: Math.round(acc.sodiumMg + Number(r.sodium_mg || 0)),
        vitaminCMg: Number((acc.vitaminCMg + Number(r.vitamin_c_mg || 0)).toFixed(1)),
        ironMg: Number((acc.ironMg + Number(r.iron_mg || 0)).toFixed(1)),
        calciumMg: Math.round(acc.calciumMg + Number(r.calcium_mg || 0)),
        potassiumMg: Math.round(acc.potassiumMg + Number(r.potassium_mg || 0))
      }),
      {
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        sugarG: 0,
        sodiumMg: 0,
        vitaminCMg: 0,
        ironMg: 0,
        calciumMg: 0,
        potassiumMg: 0
      }
    );
  }
  function formatMeal(r) {
    return {
      id: r.id,
      foodId: r.food_id,
      mealName: r.meal_name,
      mealType: r.meal_type,
      entryDate: r.entry_date,
      servingMultiplier: r.serving_multiplier,
      servingGrams: r.serving_grams,
      calories: Math.round(r.calories),
      proteinG: r.protein_g,
      carbsG: r.carbs_g,
      fatG: r.fat_g,
      fiberG: r.fiber_g,
      sugarG: r.sugar_g,
      sodiumMg: Math.round(r.sodium_mg),
      vitaminCMg: r.vitamin_c_mg,
      ironMg: r.iron_mg,
      calciumMg: Math.round(r.calcium_mg),
      potassiumMg: Math.round(r.potassium_mg),
      source: r.source,
      aiPredictedName: r.ai_predicted_name,
      aiConfidence: r.ai_confidence,
      aiCorrected: r.ai_corrected === 1,
      notes: r.notes,
      loggedAt: r.logged_at
    };
  }
  app2.get("/api/meals", requireAuth, (req, res) => {
    const date = parseDateParam(req.query.date);
    const rows = db.prepare(
      "SELECT * FROM meal_records WHERE user_id = ? AND entry_date = ? ORDER BY logged_at ASC"
    ).all(req.user.id, date);
    res.json({
      date,
      meals: rows.map(formatMeal),
      totals: sumMeals(rows)
    });
  });
  app2.get("/api/meals/history", requireAuth, (req, res) => {
    const days = Math.min(30, Math.max(3, Number(req.query.days) || 14));
    const sinceDate = dateDaysAgo(days - 1);
    const rows = db.prepare(`
      SELECT entry_date,
        COUNT(*) as meal_count,
        ROUND(SUM(calories)) as calories,
        ROUND(SUM(protein_g), 1) as protein_g,
        ROUND(SUM(carbs_g), 1) as carbs_g,
        ROUND(SUM(fat_g), 1) as fat_g,
        ROUND(SUM(fiber_g), 1) as fiber_g
      FROM meal_records
      WHERE user_id = ? AND entry_date >= ?
      GROUP BY entry_date
      ORDER BY entry_date DESC
    `).all(req.user.id, sinceDate);
    res.json({
      history: rows.map((r) => ({
        date: r.entry_date,
        mealCount: r.meal_count,
        calories: r.calories,
        proteinG: r.protein_g,
        carbsG: r.carbs_g,
        fatG: r.fat_g,
        fiberG: r.fiber_g
      }))
    });
  });
  const createMealSchema = z.object({
    foodId: z.string().nullable().optional(),
    mealName: z.string().trim().min(1).max(120),
    mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
    entryDate: z.string().regex(dateRegex).optional(),
    servingMultiplier: z.number().min(0.1).max(10).default(1),
    servingGrams: z.number().min(1).max(5e3).default(100),
    calories: z.number().min(0).max(5e3),
    proteinG: z.number().min(0).max(500).default(0),
    carbsG: z.number().min(0).max(1e3).default(0),
    fatG: z.number().min(0).max(500).default(0),
    fiberG: z.number().min(0).max(200).default(0),
    sugarG: z.number().min(0).max(500).default(0),
    sodiumMg: z.number().min(0).max(1e4).default(0),
    vitaminCMg: z.number().min(0).max(2e3).default(0),
    ironMg: z.number().min(0).max(200).default(0),
    calciumMg: z.number().min(0).max(5e3).default(0),
    potassiumMg: z.number().min(0).max(1e4).default(0),
    source: z.enum(["manual", "ai_scan", "diet_plan"]).default("manual"),
    aiPredictedName: z.string().max(120).nullable().optional(),
    aiConfidence: z.number().min(0).max(1).nullable().optional(),
    aiCorrected: z.boolean().optional(),
    notes: z.string().max(300).optional()
  });
  app2.post("/api/meals", requireAuth, (req, res) => {
    const parsed = createMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid meal entry." });
      return;
    }
    const d = parsed.data;
    const entryDate = d.entryDate ?? dateDaysAgo(0);
    const validFood = d.foodId ? db.prepare("SELECT id FROM foods WHERE id = ?").get(d.foodId) : void 0;
    const id = crypto2.randomUUID();
    const loggedAt = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare(`
      INSERT INTO meal_records (
        id, user_id, food_id, meal_name, meal_type, entry_date, serving_multiplier, serving_grams,
        calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
        vitamin_c_mg, iron_mg, calcium_mg, potassium_mg, source,
        ai_predicted_name, ai_confidence, ai_corrected, notes, logged_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user.id,
      validFood?.id ?? null,
      d.mealName,
      d.mealType,
      entryDate,
      d.servingMultiplier,
      Math.round(d.servingGrams),
      Math.round(d.calories),
      Number(d.proteinG.toFixed(1)),
      Number(d.carbsG.toFixed(1)),
      Number(d.fatG.toFixed(1)),
      Number(d.fiberG.toFixed(1)),
      Number(d.sugarG.toFixed(1)),
      Math.round(d.sodiumMg),
      Number(d.vitaminCMg.toFixed(1)),
      Number(d.ironMg.toFixed(1)),
      Math.round(d.calciumMg),
      Math.round(d.potassiumMg),
      d.source,
      d.aiPredictedName ?? null,
      d.aiConfidence ?? null,
      d.aiCorrected ? 1 : 0,
      d.notes?.trim() ?? "",
      loggedAt
    );
    const created = db.prepare("SELECT * FROM meal_records WHERE id = ?").get(id);
    res.status(201).json({ meal: formatMeal(created) });
  });
  const patchMealSchema = z.object({
    mealName: z.string().trim().min(1).max(120).optional(),
    mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]).optional(),
    servingMultiplier: z.number().min(0.1).max(10).optional(),
    notes: z.string().max(300).optional()
  });
  app2.patch("/api/meals/:id", requireAuth, (req, res) => {
    const parsed = patchMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid update payload." });
      return;
    }
    const existing = db.prepare("SELECT * FROM meal_records WHERE id = ? AND user_id = ?").get(
      String(req.params.id),
      req.user.id
    );
    if (!existing) {
      res.status(404).json({ error: "Meal entry not found." });
      return;
    }
    const nextName = parsed.data.mealName ?? existing.meal_name;
    const nextType = parsed.data.mealType ?? existing.meal_type;
    const nextNotes = parsed.data.notes !== void 0 ? parsed.data.notes.trim() : existing.notes;
    const ratio = parsed.data.servingMultiplier !== void 0 ? parsed.data.servingMultiplier / (existing.serving_multiplier || 1) : 1;
    const nextMult = parsed.data.servingMultiplier ?? existing.serving_multiplier;
    const aiCorrected = existing.source === "ai_scan" && nextName !== existing.ai_predicted_name ? 1 : existing.ai_corrected;
    db.prepare(`
      UPDATE meal_records SET
        meal_name = ?, meal_type = ?, serving_multiplier = ?, serving_grams = ?,
        calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fiber_g = ?,
        sugar_g = ?, sodium_mg = ?, vitamin_c_mg = ?, iron_mg = ?, calcium_mg = ?,
        potassium_mg = ?, ai_corrected = ?, notes = ?
      WHERE id = ? AND user_id = ?
    `).run(
      nextName,
      nextType,
      nextMult,
      Math.round(existing.serving_grams * ratio),
      Math.round(existing.calories * ratio),
      Number((existing.protein_g * ratio).toFixed(1)),
      Number((existing.carbs_g * ratio).toFixed(1)),
      Number((existing.fat_g * ratio).toFixed(1)),
      Number((existing.fiber_g * ratio).toFixed(1)),
      Number((existing.sugar_g * ratio).toFixed(1)),
      Math.round(existing.sodium_mg * ratio),
      Number((existing.vitamin_c_mg * ratio).toFixed(1)),
      Number((existing.iron_mg * ratio).toFixed(1)),
      Math.round(existing.calcium_mg * ratio),
      Math.round(existing.potassium_mg * ratio),
      aiCorrected,
      nextNotes,
      existing.id,
      req.user.id
    );
    const updated = db.prepare("SELECT * FROM meal_records WHERE id = ?").get(existing.id);
    res.json({ meal: formatMeal(updated) });
  });
  app2.delete("/api/meals/:id", requireAuth, (req, res) => {
    const result = db.prepare("DELETE FROM meal_records WHERE id = ? AND user_id = ?").run(
      String(req.params.id),
      req.user.id
    );
    if (result.changes === 0) {
      res.status(404).json({ error: "Meal entry not found." });
      return;
    }
    res.json({ ok: true });
  });
  app2.get("/api/dashboard", requireAuth, (req, res) => {
    const date = parseDateParam(req.query.date);
    const profileRow = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    const profile = formatProfileResponse(profileRow);
    const todayRows = db.prepare(
      "SELECT * FROM meal_records WHERE user_id = ? AND entry_date = ? ORDER BY logged_at ASC"
    ).all(req.user.id, date);
    const todayTotals = sumMeals(todayRows);
    const weekly = [];
    const startDate = /* @__PURE__ */ new Date(`${date}T12:00:00Z`);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startDate);
      d.setUTCDate(d.getUTCDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const rows = db.prepare("SELECT * FROM meal_records WHERE user_id = ? AND entry_date = ?").all(req.user.id, iso);
      const sums = sumMeals(rows);
      weekly.push({
        date: iso,
        label: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
        calories: sums.calories,
        target: profile.dailyCalorieTarget,
        proteinG: sums.proteinG,
        carbsG: sums.carbsG,
        fatG: sums.fatG,
        fiberG: sums.fiberG
      });
    }
    const remainingCalories = profile.dailyCalorieTarget - todayTotals.calories;
    const tips = [];
    if (todayRows.length === 0) {
      tips.push("No meals logged for this date yet. Add your first meal manually or scan a plate photo.");
    } else {
      if (todayTotals.proteinG < profile.proteinTargetG * 0.65 && remainingCalories > 250) {
        const gap = Math.round(profile.proteinTargetG - todayTotals.proteinG);
        tips.push(
          profile.dietaryPreference === "vegan" ? `About ${gap} g of protein remaining today. Consider tofu stir-fry, roasted chickpeas, or lentil dal.` : profile.dietaryPreference === "vegetarian" ? `About ${gap} g of protein remaining today. Greek yogurt, paneer tikka, or lentil dal can close the gap.` : `About ${gap} g of protein remaining today. Grilled chicken, eggs, salmon, or moong sprouts fit cleanly.`
        );
      }
      if (todayTotals.fiberG < profile.fiberTargetG * 0.55) {
        tips.push("Fiber intake is below half of your daily goal. Adding a vegetable side or whole fruit helps steady energy.");
      }
      if (todayTotals.sodiumMg > 2e3) {
        tips.push("Sodium is running high today. Favor fresh herbs, lemon juice, and steamed sides at your next meal.");
      }
      if (remainingCalories >= 0 && remainingCalories <= 650 && todayRows.length >= 2) {
        tips.push(`You have ${remainingCalories} kcal left\u2014right in range for a balanced dinner or evening snack.`);
      }
    }
    if (tips.length === 0) {
      tips.push(`Balanced pace so far. Stay hydrated toward your ${(profile.waterTargetMl / 1e3).toFixed(1)} L daily target.`);
    }
    const loggedDaysRow = db.prepare("SELECT COUNT(DISTINCT entry_date) as cnt FROM meal_records WHERE user_id = ?").get(req.user.id);
    res.json({
      date,
      profile,
      today: {
        totals: todayTotals,
        remainingCalories,
        mealCount: todayRows.length,
        meals: todayRows.map(formatMeal)
      },
      weekly,
      loggedDaysCount: loggedDaysRow.cnt,
      suggestions: tips
    });
  });
  app2.get("/api/analysis", requireAuth, (req, res) => {
    const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
    const endDate = parseDateParam(req.query.date);
    const endObj = /* @__PURE__ */ new Date(`${endDate}T12:00:00Z`);
    const startObj = new Date(endObj);
    startObj.setUTCDate(startObj.getUTCDate() - (days - 1));
    const startDate = startObj.toISOString().slice(0, 10);
    const profileRow = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    const profile = formatProfileResponse(profileRow);
    const rows = db.prepare(
      "SELECT * FROM meal_records WHERE user_id = ? AND entry_date >= ? AND entry_date <= ? ORDER BY entry_date ASC"
    ).all(req.user.id, startDate, endDate);
    const dayCount = new Set(rows.map((r) => r.entry_date)).size || 1;
    const totalSums = sumMeals(rows);
    const dailyAverage = {
      calories: Math.round(totalSums.calories / dayCount),
      proteinG: Number((totalSums.proteinG / dayCount).toFixed(1)),
      carbsG: Number((totalSums.carbsG / dayCount).toFixed(1)),
      fatG: Number((totalSums.fatG / dayCount).toFixed(1)),
      fiberG: Number((totalSums.fiberG / dayCount).toFixed(1)),
      sugarG: Number((totalSums.sugarG / dayCount).toFixed(1)),
      sodiumMg: Math.round(totalSums.sodiumMg / dayCount),
      vitaminCMg: Number((totalSums.vitaminCMg / dayCount).toFixed(1)),
      ironMg: Number((totalSums.ironMg / dayCount).toFixed(1)),
      calciumMg: Math.round(totalSums.calciumMg / dayCount),
      potassiumMg: Math.round(totalSums.potassiumMg / dayCount)
    };
    const slotMap = /* @__PURE__ */ new Map();
    for (const t of ["breakfast", "lunch", "snack", "dinner"]) {
      slotMap.set(t, { mealType: t, calories: 0, count: 0 });
    }
    for (const r of rows) {
      const entry = slotMap.get(r.meal_type);
      if (entry) {
        entry.calories += Math.round(r.calories);
        entry.count += 1;
      }
    }
    const series = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(endObj);
      d.setUTCDate(d.getUTCDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const dayRows = rows.filter((r) => r.entry_date === iso);
      const s = sumMeals(dayRows);
      series.push({
        date: iso,
        label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
        calories: s.calories,
        proteinG: s.proteinG,
        carbsG: s.carbsG,
        fatG: s.fatG,
        fiberG: s.fiberG
      });
    }
    const micronutrients = [
      { key: "vitaminC", label: "Vitamin C", average: dailyAverage.vitaminCMg, reference: 90, unit: "mg" },
      { key: "iron", label: "Iron", average: dailyAverage.ironMg, reference: profile.sex === "female" ? 18 : 8, unit: "mg" },
      { key: "calcium", label: "Calcium", average: dailyAverage.calciumMg, reference: 1e3, unit: "mg" },
      { key: "potassium", label: "Potassium", average: dailyAverage.potassiumMg, reference: 3400, unit: "mg" },
      { key: "sodium", label: "Sodium", average: dailyAverage.sodiumMg, reference: 2300, unit: "mg", isLimit: true },
      { key: "fiber", label: "Dietary Fiber", average: dailyAverage.fiberG, reference: profile.fiberTargetG, unit: "g" }
    ];
    res.json({
      days,
      loggedDays: new Set(rows.map((r) => r.entry_date)).size,
      totalMeals: rows.length,
      dailyAverage,
      macroTargets: {
        calories: profile.dailyCalorieTarget,
        proteinG: profile.proteinTargetG,
        carbsG: profile.carbsTargetG,
        fatG: profile.fatTargetG
      },
      macroCalorieShare: [
        { name: "Protein", calories: Math.round(dailyAverage.proteinG * 4), grams: dailyAverage.proteinG },
        { name: "Carbs", calories: Math.round(dailyAverage.carbsG * 4), grams: dailyAverage.carbsG },
        { name: "Fat", calories: Math.round(dailyAverage.fatG * 9), grams: dailyAverage.fatG }
      ],
      mealTypeBreakdown: Array.from(slotMap.values()).map((s) => ({
        mealType: s.mealType,
        avgCalories: Math.round(s.calories / dayCount),
        totalCalories: s.calories,
        count: s.count
      })),
      micronutrients,
      series
    });
  });
  app2.get("/api/diet-plan", requireAuth, (req, res) => {
    const row = db.prepare(
      "SELECT * FROM diet_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1"
    ).get(req.user.id);
    if (!row) {
      res.json({ plan: null });
      return;
    }
    res.json({
      plan: {
        id: row.id,
        planDate: row.plan_date,
        summary: row.summary,
        targetCalories: row.target_calories,
        source: row.source,
        createdAt: row.created_at,
        ...JSON.parse(row.plan_json)
      }
    });
  });
  app2.post("/api/diet-plan/generate", requireAuth, async (req, res) => {
    const mode = req.body?.mode === "engine" ? "engine" : "ai";
    const profileRow = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    const allFoods = db.prepare("SELECT * FROM foods").all();
    const planDate = dateDaysAgo(0);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    try {
      let generated;
      let source = mode;
      if (mode === "ai" && process.env.GEMINI_API_KEY) {
        generated = await generateAiDietPlan(profileRow, allFoods);
        source = "ai";
      } else {
        generated = buildDeterministicDietPlan(profileRow, allFoods);
        source = "engine";
      }
      const id = crypto2.randomUUID();
      db.prepare(`
        INSERT INTO diet_plans (id, user_id, plan_date, summary, target_calories, plan_json, source, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, req.user.id, planDate, generated.summary, profileRow.daily_calorie_target, JSON.stringify(generated), source, now);
      res.status(201).json({
        plan: {
          id,
          planDate,
          targetCalories: profileRow.daily_calorie_target,
          source,
          createdAt: now,
          ...generated
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to generate diet plan.";
      console.error("[diet-plan/generate] error:", message);
      res.status(502).json({ error: message });
    }
  });
  app2.get("/api/suggestions", requireAuth, (req, res) => {
    const profileRow = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.user.id);
    const swapRows = db.prepare(`
      SELECT s.id, s.reason, s.tip,
        f.id as f_id, f.name as f_name, f.serving_unit as f_unit, f.diet_type as f_diet,
        f.calories as f_cal, f.protein_g as f_pro, f.carbs_g as f_carb, f.fat_g as f_fat, f.fiber_g as f_fib, f.sugar_g as f_sug, f.sodium_mg as f_sod,
        t.id as t_id, t.name as t_name, t.serving_unit as t_unit, t.diet_type as t_diet,
        t.calories as t_cal, t.protein_g as t_pro, t.carbs_g as t_carb, t.fat_g as t_fat, t.fiber_g as t_fib, t.sugar_g as t_sug, t.sodium_mg as t_sod
      FROM health_swaps s
      JOIN foods f ON f.id = s.from_food_id
      JOIN foods t ON t.id = s.to_food_id
    `).all();
    const swaps = swapRows.filter((row) => {
      if (profileRow.dietary_preference === "vegan") return row.t_diet === "vegan";
      if (profileRow.dietary_preference === "vegetarian") return row.t_diet === "vegetarian" || row.t_diet === "vegan";
      return true;
    }).map((r) => ({
      id: String(r.id),
      reason: String(r.reason),
      tip: String(r.tip),
      from: {
        id: String(r.f_id),
        name: String(r.f_name),
        servingUnit: String(r.f_unit),
        calories: Number(r.f_cal),
        proteinG: Number(r.f_pro),
        carbsG: Number(r.f_carb),
        fatG: Number(r.f_fat),
        fiberG: Number(r.f_fib),
        sugarG: Number(r.f_sug),
        sodiumMg: Number(r.f_sod)
      },
      to: {
        id: String(r.t_id),
        name: String(r.t_name),
        servingUnit: String(r.t_unit),
        calories: Number(r.t_cal),
        proteinG: Number(r.t_pro),
        carbsG: Number(r.t_carb),
        fatG: Number(r.t_fat),
        fiberG: Number(r.t_fib),
        sugarG: Number(r.t_sug),
        sodiumMg: Number(r.t_sod)
      },
      deltas: {
        calories: Math.round(Number(r.t_cal) - Number(r.f_cal)),
        proteinG: Number((Number(r.t_pro) - Number(r.f_pro)).toFixed(1)),
        fiberG: Number((Number(r.t_fib) - Number(r.f_fib)).toFixed(1)),
        sugarG: Number((Number(r.t_sug) - Number(r.f_sug)).toFixed(1)),
        fatG: Number((Number(r.t_fat) - Number(r.f_fat)).toFixed(1))
      }
    }));
    const tips = [
      { title: "Build plates with the 50-25-25 rule", body: "Fill half your plate with non-starchy vegetables, one quarter with lean or plant protein, and one quarter with whole grains or legumes." },
      { title: "Pair carbs with protein or fiber", body: "Eating fruit with nuts or whole grains with dal slows digestion and keeps afternoon blood glucose steadier." },
      { title: "Watch liquid calories first", body: "Swapping one sweetened drink per day for lime-infused water trims roughly 140 kcal and 39 g of added sugar effortlessly." },
      { title: "Standardize serving awareness", body: "Using a single small bowl or palm reference for rice, oils, and nuts prevents unintentional portion drift over the week." }
    ];
    res.json({ swaps, tips });
  });
  app2.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  app2.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed" || err?.status === 400) {
      res.status(400).json({ error: "Invalid JSON request payload." });
      return;
    }
    console.error("[server error]", err.message);
    res.status(500).json({ error: "Internal server error." });
  });
  return app2;
}

// server/vercel-entry.ts
var app = createApiApp();
var vercel_entry_default = app;
export {
  vercel_entry_default as default
};
