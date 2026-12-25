# NutriAI REST API Documentation

All protected endpoints require an `Authorization: Bearer <token>` header returned by `/api/auth/register`, `/api/auth/login`, or `/api/auth/demo`.

## Authentication
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Create user account (`fullName`, `email`, `password`). Returns token, user, and initial profile. |
| `POST` | `/api/auth/login` | Authenticate existing user via salted `scrypt` verification. |
| `POST` | `/api/auth/demo` | Provision an isolated sample workspace with 7 days of labeled demo meal logs. |
| `POST` | `/api/auth/logout` | Invalidate the active Bearer session token in SQLite. |
| `GET` | `/api/auth/me` | Return current authenticated user and profile. |

## Profile & Targets
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/profile` | Fetch biometric settings plus calculated BMR, TDEE, BMI, and macro targets. |
| `PUT` | `/api/profile` | Update age, sex, height, weight, activity level, diet preference, goal, and restrictions; recalculates targets. |

## Food Recognition & Nutrition Catalog
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/foods?q=&diet=&category=` | Search and filter the reference USDA/IFCT nutrition catalog. |
| `GET` | `/api/foods/:id` | Retrieve a single food item's full macro and micronutrient profile. |
| `POST` | `/api/food/predict` | Analyze an uploaded JPEG/PNG/WebP image (`imageBase64`, `mimeType`). Returns predicted food, confidence, detected components, alternatives, visual macro estimates, catalog matches, and uncertainty disclaimer. |

## Meal Tracking, Dashboard & Analysis
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/meals?date=YYYY-MM-DD` | List meals logged on a specific date with summed nutrition totals. |
| `GET` | `/api/meals/history?days=14` | Daily aggregated nutrition rollups for the past N days. |
| `POST` | `/api/meals` | Create a manual, photo-scan, or diet-plan meal entry (supports `aiPredictedName`, `aiConfidence`, `aiCorrected`). |
| `PATCH` | `/api/meals/:id` | Update meal name, slot, notes, or serving multiplier (rescaling all nutrients). |
| `DELETE` | `/api/meals/:id` | Remove a logged meal belonging to the authenticated user. |
| `GET` | `/api/dashboard?date=YYYY-MM-DD` | Return daily KPIs, macro progress, today's meals, 7-day rolling intake, and contextual guidance. |
| `GET` | `/api/analysis?days=7&date=YYYY-MM-DD` | Return daily averages, macro calorie shares, meal-slot distribution, micronutrients vs reference, and trend series. |

## Personalized Diet Planner & Swaps
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/diet-plan` | Retrieve the user's most recently saved diet plan. |
| `POST` | `/api/diet-plan/generate` | Generate and save a tailored 4-slot daily plan (`mode: "ai" | "engine"`). |
| `GET` | `/api/suggestions` | Return dietary-filtered healthier food swaps with exact nutrient deltas and daily tips. |

## Common HTTP Status Codes
- `200` / `201`: Success
- `400`: Input validation error (detailed message returned in `error`)
- `401`: Missing, invalid, or expired Bearer token
- `404`: Resource not found (or not owned by user)
- `409`: Duplicate email during registration
- `502`: Upstream vision or AI planner API error
