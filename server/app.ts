import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  buildDeterministicDietPlan,
  calculateNutritionTargets,
  createDemoWorkspace,
  createSession,
  dateDaysAgo,
  db,
  getUserByToken,
  hashPassword,
  initDatabase,
  verifyPassword,
} from './db.ts';
import type { FoodRow, ProfileRow } from './db.ts';
import { analyzeFoodImage, generateAiDietPlan } from './gemini.ts';

let initialized = false;
function ensureInitialized() {
  if (!initialized) {
    initDatabase();
    initialized = true;
  }
}

export function createApiApp() {
  ensureInitialized();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  // Baseline security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  interface AuthedUser {
    id: string;
    email: string;
    fullName: string;
    isDemo: boolean;
    createdAt: string;
  }

  interface AuthedRequest extends Request {
    user?: AuthedUser;
    authToken?: string;
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    const user = getUserByToken(token);
    if (!user) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    req.user = user;
    req.authToken = token;
    next();
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  function parseDateParam(raw: unknown): string {
    if (typeof raw === 'string' && dateRegex.test(raw)) {
      return raw;
    }
    return dateDaysAgo(0);
  }

  function formatProfileResponse(row: ProfileRow) {
    const metrics = calculateNutritionTargets({
      age: row.age,
      sex: row.sex,
      height_cm: row.height_cm,
      weight_kg: row.weight_kg,
      activity_level: row.activity_level,
      fitness_goal: row.fitness_goal,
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
      bmi: metrics.bmi,
    };
  }

  function formatFood(f: FoodRow) {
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
      isWholeFood: f.is_whole_food === 1,
    };
  }

  // ---------- Health ----------
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      database: 'sqlite',
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
      visionConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // ---------- Authentication ----------
  const registerSchema = z.object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    password: z.string().min(6).max(128),
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      const userId = `usr_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      const passwordHash = hashPassword(parsed.data.password);

      db.prepare('INSERT INTO users (id, email, password_hash, full_name, is_demo, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(
        userId, email, passwordHash, parsed.data.fullName, createdAt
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
      const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId) as unknown as ProfileRow;

      res.status(201).json({
        token,
        user: { id: userId, email, fullName: parsed.data.fullName, isDemo: false, createdAt },
        profile: formatProfileResponse(profile),
      });
    } catch (err) {
      console.error('[auth/register] error:', err);
      res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
    }
  });

  const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Enter a valid email and password.' });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const row = db.prepare('SELECT id, email, password_hash, full_name, is_demo, created_at FROM users WHERE email = ?').get(email) as {
        id: string; email: string; password_hash: string; full_name: string; is_demo: number; created_at: string;
      } | undefined;

      if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
        res.status(401).json({ error: 'Incorrect email or password.' });
        return;
      }

      const token = createSession(row.id);
      const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(row.id) as unknown as ProfileRow;

      res.json({
        token,
        user: { id: row.id, email: row.email, fullName: row.full_name, isDemo: row.is_demo === 1, createdAt: row.created_at },
        profile: formatProfileResponse(profile),
      });
    } catch (err) {
      console.error('[auth/login] error:', err);
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.post('/api/auth/demo', (_req: Request, res: Response) => {
    try {
      const { user, token } = createDemoWorkspace();
      const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(user.id) as unknown as ProfileRow;
      res.json({
        token,
        user,
        profile: formatProfileResponse(profile),
      });
    } catch (err) {
      console.error('[auth/demo] error:', err);
      res.status(500).json({ error: 'Unable to initialize sample workspace. Please try again.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.authToken) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.authToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    res.json({
      user: req.user,
      profile: formatProfileResponse(profile),
    });
  });

  // ---------- Profile ----------
  const profileUpdateSchema = z.object({
    fullName: z.string().trim().min(2).max(80).optional(),
    age: z.number().int().min(13).max(110),
    sex: z.enum(['female', 'male', 'other']),
    heightCm: z.number().min(100).max(250),
    weightKg: z.number().min(25).max(300),
    activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']),
    dietaryPreference: z.enum(['vegetarian', 'non-vegetarian', 'vegan']),
    fitnessGoal: z.enum(['weight_loss', 'weight_gain', 'maintenance']),
    restrictions: z.string().max(300).default(''),
  });

  app.get('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const row = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    res.json({ profile: formatProfileResponse(row) });
  });

  app.put('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile values.' });
      return;
    }
    const d = parsed.data;
    const targets = calculateNutritionTargets({
      age: d.age,
      sex: d.sex,
      height_cm: d.heightCm,
      weight_kg: d.weightKg,
      activity_level: d.activityLevel,
      fitness_goal: d.fitnessGoal,
    });
    const now = new Date().toISOString();

    if (d.fullName) {
      db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(d.fullName, req.user!.id);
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
      d.age, d.sex, d.heightCm, d.weightKg,
      d.activityLevel, d.dietaryPreference, d.fitnessGoal,
      d.restrictions.trim(), targets.daily_calorie_target, targets.protein_target_g,
      targets.carbs_target_g, targets.fat_target_g, targets.fiber_target_g,
      targets.water_target_ml, now, req.user!.id
    );

    const updated = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    const updatedUser = db.prepare('SELECT id, email, full_name, is_demo, created_at FROM users WHERE id = ?').get(req.user!.id) as {
      id: string; email: string; full_name: string; is_demo: number; created_at: string;
    };
    res.json({
      user: { id: updatedUser.id, email: updatedUser.email, fullName: updatedUser.full_name, isDemo: updatedUser.is_demo === 1, createdAt: updatedUser.created_at },
      profile: formatProfileResponse(updated),
    });
  });

  // ---------- Food Nutrition Database ----------
  app.get('/api/foods', requireAuth, (req: AuthedRequest, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const diet = typeof req.query.diet === 'string' ? req.query.diet.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (q) {
      clauses.push('LOWER(name) LIKE ?');
      params.push(`%${q}%`);
    }
    if (diet === 'vegan') {
      clauses.push('diet_type = ?');
      params.push('vegan');
    } else if (diet === 'vegetarian') {
      clauses.push("diet_type IN ('vegetarian', 'vegan')");
    } else if (diet === 'non-vegetarian') {
      clauses.push('diet_type = ?');
      params.push('non-vegetarian');
    }
    if (category && category !== 'All') {
      clauses.push('category = ?');
      params.push(category);
    }

    const sql = `SELECT * FROM foods ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY name ASC`;
    const rows = db.prepare(sql).all(...params) as unknown as FoodRow[];
    res.json({ foods: rows.map(formatFood) });
  });

  app.get('/api/foods/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const row = db.prepare('SELECT * FROM foods WHERE id = ?').get(String(req.params.id)) as unknown as FoodRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Food item not found.' });
      return;
    }
    res.json({ food: formatFood(row) });
  });

  // ---------- AI Food Image Recognition ----------
  const predictSchema = z.object({
    imageBase64: z.string().min(50).max(12_000_000),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  });

  app.post('/api/food/predict', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = predictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP food photo.' });
      return;
    }

    const raw = parsed.data.imageBase64;
    const base64Data = raw.includes(',') ? raw.split(',')[1] : raw;
    const knownFoods = db.prepare('SELECT * FROM foods ORDER BY name ASC').all() as unknown as FoodRow[];

    try {
      const prediction = await analyzeFoodImage(base64Data, parsed.data.mimeType, knownFoods);
      const foodMap = new Map(knownFoods.map((f) => [f.id, formatFood(f)]));
      const enrichedItems = prediction.detectedItems.map((item) => ({
        ...item,
        matchedCatalogFood: item.matchedFoodId ? foodMap.get(item.matchedFoodId) ?? null : null,
      }));

      res.json({
        prediction: {
          ...prediction,
          detectedItems: enrichedItems,
        },
        disclaimer:
          'Visual predictions are estimates generated from a single photograph. Actual calories and macros vary based on hidden cooking oils, exact weights, sauces, and preparation methods.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze the image right now.';
      console.error('[food/predict] error:', message);
      res.status(502).json({ error: message });
    }
  });

  // ---------- Meals & Daily Food Tracker ----------
  function sumMeals(rows: Array<{
    calories: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number;
    sugar_g: number; sodium_mg: number; vitamin_c_mg: number; iron_mg: number; calcium_mg: number; potassium_mg: number;
  }>) {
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
        potassiumMg: Math.round(acc.potassiumMg + Number(r.potassium_mg || 0)),
      }),
      {
        calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0,
        sugarG: 0, sodiumMg: 0, vitaminCMg: 0, ironMg: 0, calciumMg: 0, potassiumMg: 0,
      }
    );
  }

  interface MealRow {
    id: string;
    user_id: string;
    food_id: string | null;
    meal_name: string;
    meal_type: string;
    entry_date: string;
    serving_multiplier: number;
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
    source: string;
    ai_predicted_name: string | null;
    ai_confidence: number | null;
    ai_corrected: number;
    notes: string;
    logged_at: string;
  }

  function formatMeal(r: MealRow) {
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
      loggedAt: r.logged_at,
    };
  }

  app.get('/api/meals', requireAuth, (req: AuthedRequest, res: Response) => {
    const date = parseDateParam(req.query.date);
    const rows = db.prepare(
      'SELECT * FROM meal_records WHERE user_id = ? AND entry_date = ? ORDER BY logged_at ASC'
    ).all(req.user!.id, date) as unknown as MealRow[];
    res.json({
      date,
      meals: rows.map(formatMeal),
      totals: sumMeals(rows),
    });
  });

  app.get('/api/meals/history', requireAuth, (req: AuthedRequest, res: Response) => {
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
    `).all(req.user!.id, sinceDate) as Array<{
      entry_date: string; meal_count: number; calories: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number;
    }>;

    res.json({
      history: rows.map((r) => ({
        date: r.entry_date,
        mealCount: r.meal_count,
        calories: r.calories,
        proteinG: r.protein_g,
        carbsG: r.carbs_g,
        fatG: r.fat_g,
        fiberG: r.fiber_g,
      })),
    });
  });

  const createMealSchema = z.object({
    foodId: z.string().nullable().optional(),
    mealName: z.string().trim().min(1).max(120),
    mealType: z.enum(['breakfast', 'lunch', 'snack', 'dinner']),
    entryDate: z.string().regex(dateRegex).optional(),
    servingMultiplier: z.number().min(0.1).max(10).default(1),
    servingGrams: z.number().min(1).max(5000).default(100),
    calories: z.number().min(0).max(5000),
    proteinG: z.number().min(0).max(500).default(0),
    carbsG: z.number().min(0).max(1000).default(0),
    fatG: z.number().min(0).max(500).default(0),
    fiberG: z.number().min(0).max(200).default(0),
    sugarG: z.number().min(0).max(500).default(0),
    sodiumMg: z.number().min(0).max(10000).default(0),
    vitaminCMg: z.number().min(0).max(2000).default(0),
    ironMg: z.number().min(0).max(200).default(0),
    calciumMg: z.number().min(0).max(5000).default(0),
    potassiumMg: z.number().min(0).max(10000).default(0),
    source: z.enum(['manual', 'ai_scan', 'diet_plan']).default('manual'),
    aiPredictedName: z.string().max(120).nullable().optional(),
    aiConfidence: z.number().min(0).max(1).nullable().optional(),
    aiCorrected: z.boolean().optional(),
    notes: z.string().max(300).optional(),
  });

  app.post('/api/meals', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = createMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid meal entry.' });
      return;
    }
    const d = parsed.data;
    const entryDate = d.entryDate ?? dateDaysAgo(0);
    const validFood = d.foodId
      ? (db.prepare('SELECT id FROM foods WHERE id = ?').get(d.foodId) as { id: string } | undefined)
      : undefined;

    const id = crypto.randomUUID();
    const loggedAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO meal_records (
        id, user_id, food_id, meal_name, meal_type, entry_date, serving_multiplier, serving_grams,
        calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
        vitamin_c_mg, iron_mg, calcium_mg, potassium_mg, source,
        ai_predicted_name, ai_confidence, ai_corrected, notes, logged_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, req.user!.id, validFood?.id ?? null, d.mealName, d.mealType, entryDate,
      d.servingMultiplier, Math.round(d.servingGrams), Math.round(d.calories),
      Number(d.proteinG.toFixed(1)), Number(d.carbsG.toFixed(1)), Number(d.fatG.toFixed(1)),
      Number(d.fiberG.toFixed(1)), Number(d.sugarG.toFixed(1)), Math.round(d.sodiumMg),
      Number(d.vitaminCMg.toFixed(1)), Number(d.ironMg.toFixed(1)),
      Math.round(d.calciumMg), Math.round(d.potassiumMg), d.source,
      d.aiPredictedName ?? null, d.aiConfidence ?? null, d.aiCorrected ? 1 : 0,
      d.notes?.trim() ?? '', loggedAt
    );

    const created = db.prepare('SELECT * FROM meal_records WHERE id = ?').get(id) as unknown as MealRow;
    res.status(201).json({ meal: formatMeal(created) });
  });

  const patchMealSchema = z.object({
    mealName: z.string().trim().min(1).max(120).optional(),
    mealType: z.enum(['breakfast', 'lunch', 'snack', 'dinner']).optional(),
    servingMultiplier: z.number().min(0.1).max(10).optional(),
    notes: z.string().max(300).optional(),
  });

  app.patch('/api/meals/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = patchMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM meal_records WHERE id = ? AND user_id = ?').get(
      String(req.params.id), req.user!.id
    ) as unknown as MealRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Meal entry not found.' });
      return;
    }

    const nextName = parsed.data.mealName ?? existing.meal_name;
    const nextType = parsed.data.mealType ?? existing.meal_type;
    const nextNotes = parsed.data.notes !== undefined ? parsed.data.notes.trim() : existing.notes;
    const ratio = parsed.data.servingMultiplier !== undefined
      ? parsed.data.servingMultiplier / (existing.serving_multiplier || 1)
      : 1;
    const nextMult = parsed.data.servingMultiplier ?? existing.serving_multiplier;
    const aiCorrected = existing.source === 'ai_scan' && nextName !== existing.ai_predicted_name ? 1 : existing.ai_corrected;

    db.prepare(`
      UPDATE meal_records SET
        meal_name = ?, meal_type = ?, serving_multiplier = ?, serving_grams = ?,
        calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fiber_g = ?,
        sugar_g = ?, sodium_mg = ?, vitamin_c_mg = ?, iron_mg = ?, calcium_mg = ?,
        potassium_mg = ?, ai_corrected = ?, notes = ?
      WHERE id = ? AND user_id = ?
    `).run(
      nextName, nextType, nextMult, Math.round(existing.serving_grams * ratio),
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
      aiCorrected, nextNotes, existing.id, req.user!.id
    );

    const updated = db.prepare('SELECT * FROM meal_records WHERE id = ?').get(existing.id) as unknown as MealRow;
    res.json({ meal: formatMeal(updated) });
  });

  app.delete('/api/meals/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = db.prepare('DELETE FROM meal_records WHERE id = ? AND user_id = ?').run(
      String(req.params.id), req.user!.id
    );
    if (result.changes === 0) {
      res.status(404).json({ error: 'Meal entry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------- Dashboard Statistics ----------
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const date = parseDateParam(req.query.date);
    const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    const profile = formatProfileResponse(profileRow);

    const todayRows = db.prepare(
      'SELECT * FROM meal_records WHERE user_id = ? AND entry_date = ? ORDER BY logged_at ASC'
    ).all(req.user!.id, date) as unknown as MealRow[];
    const todayTotals = sumMeals(todayRows);

    const weekly: Array<{ date: string; label: string; calories: number; target: number; proteinG: number; carbsG: number; fatG: number; fiberG: number }> = [];
    const startDate = new Date(`${date}T12:00:00Z`);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startDate);
      d.setUTCDate(d.getUTCDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const rows = db.prepare('SELECT * FROM meal_records WHERE user_id = ? AND entry_date = ?').all(req.user!.id, iso) as unknown as MealRow[];
      const sums = sumMeals(rows);
      weekly.push({
        date: iso,
        label: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        calories: sums.calories,
        target: profile.dailyCalorieTarget,
        proteinG: sums.proteinG,
        carbsG: sums.carbsG,
        fatG: sums.fatG,
        fiberG: sums.fiberG,
      });
    }

    const remainingCalories = profile.dailyCalorieTarget - todayTotals.calories;
    const tips: string[] = [];
    if (todayRows.length === 0) {
      tips.push('No meals logged for this date yet. Add your first meal manually or scan a plate photo.');
    } else {
      if (todayTotals.proteinG < profile.proteinTargetG * 0.65 && remainingCalories > 250) {
        const gap = Math.round(profile.proteinTargetG - todayTotals.proteinG);
        tips.push(
          profile.dietaryPreference === 'vegan'
            ? `About ${gap} g of protein remaining today. Consider tofu stir-fry, roasted chickpeas, or lentil dal.`
            : profile.dietaryPreference === 'vegetarian'
              ? `About ${gap} g of protein remaining today. Greek yogurt, paneer tikka, or lentil dal can close the gap.`
              : `About ${gap} g of protein remaining today. Grilled chicken, eggs, salmon, or moong sprouts fit cleanly.`
        );
      }
      if (todayTotals.fiberG < profile.fiberTargetG * 0.55) {
        tips.push('Fiber intake is below half of your daily goal. Adding a vegetable side or whole fruit helps steady energy.');
      }
      if (todayTotals.sodiumMg > 2000) {
        tips.push('Sodium is running high today. Favor fresh herbs, lemon juice, and steamed sides at your next meal.');
      }
      if (remainingCalories >= 0 && remainingCalories <= 650 && todayRows.length >= 2) {
        tips.push(`You have ${remainingCalories} kcal left—right in range for a balanced dinner or evening snack.`);
      }
    }
    if (tips.length === 0) {
      tips.push(`Balanced pace so far. Stay hydrated toward your ${(profile.waterTargetMl / 1000).toFixed(1)} L daily target.`);
    }

    const loggedDaysRow = db.prepare('SELECT COUNT(DISTINCT entry_date) as cnt FROM meal_records WHERE user_id = ?').get(req.user!.id) as { cnt: number };

    res.json({
      date,
      profile,
      today: {
        totals: todayTotals,
        remainingCalories,
        mealCount: todayRows.length,
        meals: todayRows.map(formatMeal),
      },
      weekly,
      loggedDaysCount: loggedDaysRow.cnt,
      suggestions: tips,
    });
  });

  // ---------- Nutrition Analysis ----------
  app.get('/api/analysis', requireAuth, (req: AuthedRequest, res: Response) => {
    const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
    const endDate = parseDateParam(req.query.date);
    const endObj = new Date(`${endDate}T12:00:00Z`);
    const startObj = new Date(endObj);
    startObj.setUTCDate(startObj.getUTCDate() - (days - 1));
    const startDate = startObj.toISOString().slice(0, 10);

    const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    const profile = formatProfileResponse(profileRow);

    const rows = db.prepare(
      'SELECT * FROM meal_records WHERE user_id = ? AND entry_date >= ? AND entry_date <= ? ORDER BY entry_date ASC'
    ).all(req.user!.id, startDate, endDate) as unknown as MealRow[];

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
      potassiumMg: Math.round(totalSums.potassiumMg / dayCount),
    };

    const slotMap = new Map<string, { mealType: string; calories: number; count: number }>();
    for (const t of ['breakfast', 'lunch', 'snack', 'dinner']) {
      slotMap.set(t, { mealType: t, calories: 0, count: 0 });
    }
    for (const r of rows) {
      const entry = slotMap.get(r.meal_type);
      if (entry) {
        entry.calories += Math.round(r.calories);
        entry.count += 1;
      }
    }

    const series: Array<{ date: string; label: string; calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number }> = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(endObj);
      d.setUTCDate(d.getUTCDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const dayRows = rows.filter((r) => r.entry_date === iso);
      const s = sumMeals(dayRows);
      series.push({
        date: iso,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        calories: s.calories,
        proteinG: s.proteinG,
        carbsG: s.carbsG,
        fatG: s.fatG,
        fiberG: s.fiberG,
      });
    }

    const micronutrients = [
      { key: 'vitaminC', label: 'Vitamin C', average: dailyAverage.vitaminCMg, reference: 90, unit: 'mg' },
      { key: 'iron', label: 'Iron', average: dailyAverage.ironMg, reference: profile.sex === 'female' ? 18 : 8, unit: 'mg' },
      { key: 'calcium', label: 'Calcium', average: dailyAverage.calciumMg, reference: 1000, unit: 'mg' },
      { key: 'potassium', label: 'Potassium', average: dailyAverage.potassiumMg, reference: 3400, unit: 'mg' },
      { key: 'sodium', label: 'Sodium', average: dailyAverage.sodiumMg, reference: 2300, unit: 'mg', isLimit: true },
      { key: 'fiber', label: 'Dietary Fiber', average: dailyAverage.fiberG, reference: profile.fiberTargetG, unit: 'g' },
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
        fatG: profile.fatTargetG,
      },
      macroCalorieShare: [
        { name: 'Protein', calories: Math.round(dailyAverage.proteinG * 4), grams: dailyAverage.proteinG },
        { name: 'Carbs', calories: Math.round(dailyAverage.carbsG * 4), grams: dailyAverage.carbsG },
        { name: 'Fat', calories: Math.round(dailyAverage.fatG * 9), grams: dailyAverage.fatG },
      ],
      mealTypeBreakdown: Array.from(slotMap.values()).map((s) => ({
        mealType: s.mealType,
        avgCalories: Math.round(s.calories / dayCount),
        totalCalories: s.calories,
        count: s.count,
      })),
      micronutrients,
      series,
    });
  });

  // ---------- Personalized Diet Planner ----------
  app.get('/api/diet-plan', requireAuth, (req: AuthedRequest, res: Response) => {
    const row = db.prepare(
      'SELECT * FROM diet_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1'
    ).get(req.user!.id) as { id: string; plan_date: string; summary: string; target_calories: number; plan_json: string; source: string; created_at: string } | undefined;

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
        ...JSON.parse(row.plan_json),
      },
    });
  });

  app.post('/api/diet-plan/generate', requireAuth, async (req: AuthedRequest, res: Response) => {
    const mode = req.body?.mode === 'engine' ? 'engine' : 'ai';
    const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    const allFoods = db.prepare('SELECT * FROM foods').all() as unknown as FoodRow[];
    const planDate = dateDaysAgo(0);
    const now = new Date().toISOString();

    try {
      let generated;
      let source: 'ai' | 'engine' = mode;
      if (mode === 'ai' && process.env.GEMINI_API_KEY) {
        generated = await generateAiDietPlan(profileRow, allFoods);
        source = 'ai';
      } else {
        generated = buildDeterministicDietPlan(profileRow, allFoods);
        source = 'engine';
      }

      const id = crypto.randomUUID();
      db.prepare(`
        INSERT INTO diet_plans (id, user_id, plan_date, summary, target_calories, plan_json, source, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, req.user!.id, planDate, generated.summary, profileRow.daily_calorie_target, JSON.stringify(generated), source, now);

      res.status(201).json({
        plan: {
          id,
          planDate,
          targetCalories: profileRow.daily_calorie_target,
          source,
          createdAt: now,
          ...generated,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate diet plan.';
      console.error('[diet-plan/generate] error:', message);
      res.status(502).json({ error: message });
    }
  });

  // ---------- Healthy Food Suggestions ----------
  app.get('/api/suggestions', requireAuth, (req: AuthedRequest, res: Response) => {
    const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as unknown as ProfileRow;
    const swapRows = db.prepare(`
      SELECT s.id, s.reason, s.tip,
        f.id as f_id, f.name as f_name, f.serving_unit as f_unit, f.diet_type as f_diet,
        f.calories as f_cal, f.protein_g as f_pro, f.carbs_g as f_carb, f.fat_g as f_fat, f.fiber_g as f_fib, f.sugar_g as f_sug, f.sodium_mg as f_sod,
        t.id as t_id, t.name as t_name, t.serving_unit as t_unit, t.diet_type as t_diet,
        t.calories as t_cal, t.protein_g as t_pro, t.carbs_g as t_carb, t.fat_g as t_fat, t.fiber_g as t_fib, t.sugar_g as t_sug, t.sodium_mg as t_sod
      FROM health_swaps s
      JOIN foods f ON f.id = s.from_food_id
      JOIN foods t ON t.id = s.to_food_id
    `).all() as Array<Record<string, string | number>>;

    const swaps = swapRows
      .filter((row) => {
        if (profileRow.dietary_preference === 'vegan') return row.t_diet === 'vegan';
        if (profileRow.dietary_preference === 'vegetarian') return row.t_diet === 'vegetarian' || row.t_diet === 'vegan';
        return true;
      })
      .map((r) => ({
        id: String(r.id),
        reason: String(r.reason),
        tip: String(r.tip),
        from: {
          id: String(r.f_id), name: String(r.f_name), servingUnit: String(r.f_unit),
          calories: Number(r.f_cal), proteinG: Number(r.f_pro), carbsG: Number(r.f_carb),
          fatG: Number(r.f_fat), fiberG: Number(r.f_fib), sugarG: Number(r.f_sug), sodiumMg: Number(r.f_sod),
        },
        to: {
          id: String(r.t_id), name: String(r.t_name), servingUnit: String(r.t_unit),
          calories: Number(r.t_cal), proteinG: Number(r.t_pro), carbsG: Number(r.t_carb),
          fatG: Number(r.t_fat), fiberG: Number(r.t_fib), sugarG: Number(r.t_sug), sodiumMg: Number(r.t_sod),
        },
        deltas: {
          calories: Math.round(Number(r.t_cal) - Number(r.f_cal)),
          proteinG: Number((Number(r.t_pro) - Number(r.f_pro)).toFixed(1)),
          fiberG: Number((Number(r.t_fib) - Number(r.f_fib)).toFixed(1)),
          sugarG: Number((Number(r.t_sug) - Number(r.f_sug)).toFixed(1)),
          fatG: Number((Number(r.t_fat) - Number(r.f_fat)).toFixed(1)),
        },
      }));

    const tips = [
      { title: 'Build plates with the 50-25-25 rule', body: 'Fill half your plate with non-starchy vegetables, one quarter with lean or plant protein, and one quarter with whole grains or legumes.' },
      { title: 'Pair carbs with protein or fiber', body: 'Eating fruit with nuts or whole grains with dal slows digestion and keeps afternoon blood glucose steadier.' },
      { title: 'Watch liquid calories first', body: 'Swapping one sweetened drink per day for lime-infused water trims roughly 140 kcal and 39 g of added sugar effortlessly.' },
      { title: 'Standardize serving awareness', body: 'Using a single small bowl or palm reference for rice, oils, and nuts prevents unintentional portion drift over the week.' },
    ];

    res.json({ swaps, tips });
  });

  // Unknown API routes return JSON 404
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err?.type === 'entity.parse.failed' || err?.status === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    console.error('[server error]', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
