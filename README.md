# NutriAI — AI-Powered Personalized Diet and Healthy Eating Assistant

A responsive full-stack nutrition assistant designed for everyday healthy eating and university-level CSE (AI & ML) IDP evaluation.

## Key Features
- **User Authentication & Onboarding**: Registration, login, isolated sample-data workspace, Mifflin-St Jeor calorie/macro target calculator, BMI/BMR/TDEE metrics, dietary preferences (`vegetarian`, `vegan`, `non-vegetarian`), and allergy/restriction tracking.
- **AI Food Scanner**: Upload food photos or capture from a device camera, inspect predicted dish labels with confidence scores and per-item breakdowns, review explicit visual-estimate disclaimers, correct predictions against the reference nutrition database, and log directly to the daily diary.
- **Dashboard**: Calorie target, consumed vs. remaining budget, protein/carbs/fat/fiber progress bars, 7-day Recharts calorie chart, logged meals table, and contextual suggestions.
- **Nutrition Analysis & Healthy Swaps**: 7/14/30-day trend analysis, macro calorie distribution donut chart, meal-slot breakdown, micronutrient intake vs. adult reference values, and side-by-side healthier food swaps.
- **Personalized Diet Planner**: Generates tailored breakfast, lunch, evening snack, and dinner plans respecting preferences, restrictions, and calorie goals—with 1-click logging to the diary.
- **Food Diary**: Searchable USDA/IFCT-referenced food catalog, custom manual meal entry, portion multipliers, and 14-day history rollup.

## Project Structure

```text
├── src/                      # React + TypeScript + Tailwind CSS + Recharts frontend
│   ├── components/           # Landing, Auth, Onboarding, Dashboard, Scanner, Analysis, Planner, Diary, Profile
│   ├── assets/images/        # High-resolution editorial food photography assets
│   ├── api.ts                # Typed REST client (in-memory Bearer session token)
│   └── types.ts              # Shared domain interfaces
├── server.ts                 # Live Express REST API + Vite middleware (:3000)
├── server/
│   ├── db.ts                 # SQLite (node:sqlite) schema, USDA/IFCT seed catalog, target & plan engine
│   └── gemini.ts             # Server-side @google/genai multimodal food recognition & diet planner
├── backend/                  # Complete Python FastAPI + SQLAlchemy + PyTorch reference backend
│   ├── app/
│   │   ├── main.py           # FastAPI endpoints & JWT/bcrypt authentication
│   │   ├── database.py       # SQLite default with 1-line PostgreSQL upgrade
│   │   ├── models.py         # Normalized ORM models
│   │   ├── ml_pipeline.py    # Pretrained PyTorch Food-101 ViT (nateraw/food) classifier
│   │   └── recommender.py    # Mifflin-St Jeor & constraint-filtered meal planner
│   ├── tests/test_api.py     # pytest unit tests
│   ├── requirements.txt
│   └── .env.example
└── docs/
    ├── ARCHITECTURE.md       # System architecture & ER schema Mermaid diagrams
    └── API_DOCS.md           # Full REST API specification
```

## Running the Live Web Application (Recommended)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `GEMINI_API_KEY`: Required for server-side food photo analysis and AI meal plan generation. (In AI Studio, this is injected automatically.)
3. Start the full-stack server on port 3000:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`. Click **Explore sample data** to immediately inspect 7 days of labeled demonstration logs in SQLite, or create your own account.

> **Local Alternative Without External AI Keys**: The food catalog search, manual diary logging, nutrition analytics, BMR/TDEE calculations, healthy food swaps, and **Quick catalog plan** generator all run completely locally on SQLite with zero external API calls.

## Running the Python FastAPI + PyTorch Reference Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI / Swagger docs will be available at `http://localhost:8000/docs`.

### Upgrading SQLite to PostgreSQL
In `backend/.env`, replace:
```env
DATABASE_URL=sqlite:///./nutriai.db
```
with your PostgreSQL connection string:
```env
DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/nutriai
```

### Running Unit Tests
```bash
cd backend
pytest -v
```

## Scientific Disclaimer
Visual food recognition estimates calories and macronutrients from a single photograph. Because hidden cooking oils, exact weights, sauces, and seasoning cannot be measured reliably from imagery alone, NutriAI clearly labels model estimates separately from reference database entries and always allows manual correction. All calorie targets and recommendations provide general wellness guidance, not medical advice.
