# NutriAI System Architecture & Database Design

## 1. High-Level Architecture

```mermaid
flowchart LR
  subgraph Client["React + Tailwind + Recharts Frontend"]
    UI["Landing · Auth · Onboarding · Dashboard · Scanner · Analysis · Planner · Diary · Profile"]
  end

  subgraph LiveAPI["Live Full-Stack Runtime (Node / Express on :3000)"]
    EXP["REST API Router + Zod Validation + Scrypt Auth"]
    SQL["SQLite (node:sqlite) · Parameterized Prepared Statements"]
    GEM["Server-side @google/genai (gemini-helium multimodal)"]
  end

  subgraph RefAPI["University IDP Python Reference (/backend)"]
    FA["FastAPI + SQLAlchemy (SQLite -> PostgreSQL)"]
    PYT["PyTorch + HuggingFace Food-101 ViT (nateraw/food)"]
  end

  UI -->|HTTPS / Bearer Token| EXP
  EXP --> SQL
  EXP --> GEM
  UI -.->|Alternative Local Backend| FA
  FA --> PYT
```

## 2. Entity-Relationship Database Schema

```mermaid
erDiagram
  users ||--|| user_profiles : "has"
  users ||--o{ sessions : "owns"
  users ||--o{ meal_records : "logs"
  users ||--o{ diet_plans : "generates"
  foods ||--o{ meal_records : "referenced_by"
  foods ||--o{ health_swaps : "from_or_to"

  users {
    text id PK
    text email UK
    text password_hash
    text full_name
    int is_demo
    text created_at
  }

  user_profiles {
    text user_id PK,FK
    int age
    text sex
    real height_cm
    real weight_kg
    text activity_level
    text dietary_preference
    text fitness_goal
    text restrictions
    int daily_calorie_target
    int protein_target_g
    int carbs_target_g
    int fat_target_g
    int fiber_target_g
    int water_target_ml
    int onboarding_completed
  }

  foods {
    text id PK
    text name
    text category
    text diet_type
    text serving_unit
    real serving_grams
    real calories
    real protein_g
    real carbs_g
    real fat_g
    real fiber_g
    real sugar_g
    real sodium_mg
    real vitamin_c_mg
    real iron_mg
    real calcium_mg
    real potassium_mg
    text source_label
    int is_whole_food
  }

  meal_records {
    text id PK
    text user_id FK
    text food_id FK
    text meal_name
    text meal_type
    text entry_date
    real serving_multiplier
    real serving_grams
    real calories
    real protein_g
    real carbs_g
    real fat_g
    text source
    text ai_predicted_name
    real ai_confidence
    int ai_corrected
  }

  diet_plans {
    text id PK
    text user_id FK
    text plan_date
    text summary
    int target_calories
    text plan_json
    text source
  }
```

## 3. Food Image Recognition Pipeline

1. **Image Acquisition**: User uploads a JPEG/PNG/WebP photo or captures a frame via WebRTC `getUserMedia`.
2. **Preprocessing & Validation**: MIME type and payload size (`<= 8 MB`) verified before inference.
3. **Model Inference**:
   - **Live App**: Server-side multimodal Gemini Vision (`gemini-helium`) with strict JSON schema output returning detected items, estimated gram weights, calibrated confidence scores, and alternatives.
   - **Python IDP Backend**: Pretrained PyTorch Vision Transformer (`nateraw/food`, Food-101) with `AutoImageProcessor` normalization and softmax top-K probabilities.
4. **Database Cross-Matching**: Detected labels are matched against the USDA/IFCT reference `foods` table.
5. **Scientific Transparency & Human-in-the-Loop**: Visual estimates are explicitly labeled separately from reference data. Users can override the food label with a verified catalog item or adjust serving multipliers prior to persistence.
