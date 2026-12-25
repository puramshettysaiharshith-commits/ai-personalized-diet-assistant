"""
NutriAI FastAPI Backend — University CSE (AI & ML) IDP Reference Implementation
Run locally: uvicorn app.main:app --reload --port 8000
Interactive Swagger docs: http://localhost:8000/docs
"""

import json
import os
from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .ml_pipeline import classifier
from .models import DietRecommendation, FoodItem, MealRecord, User, UserProfile
from .recommender import calculate_targets, generate_meal_plan

Base.metadata.create_all(bind=engine)

SECRET_KEY = os.getenv("JWT_SECRET_KEY", os.urandom(32).hex())
ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 168

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer()

app = FastAPI(
    title="NutriAI API",
    description="AI-Powered Personalized Diet and Healthy Eating Assistant REST API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdateRequest(BaseModel):
    age: int = Field(ge=13, le=110)
    sex: str = Field(pattern="^(female|male|other)$")
    height_cm: float = Field(ge=100, le=250)
    weight_kg: float = Field(ge=25, le=300)
    activity_level: str = Field(pattern="^(sedentary|light|moderate|active|very_active)$")
    dietary_preference: str = Field(pattern="^(vegetarian|non-vegetarian|vegan)$")
    fitness_goal: str = Field(pattern="^(weight_loss|weight_gain|maintenance)$")
    restrictions: str = ""


class MealCreateRequest(BaseModel):
    food_id: Optional[int] = None
    meal_name: str = Field(min_length=1, max_length=120)
    meal_type: str = Field(pattern="^(breakfast|lunch|snack|dinner)$")
    entry_date: Optional[str] = None
    serving_multiplier: float = Field(default=1.0, ge=0.1, le=10.0)
    calories: float = Field(ge=0)
    protein_g: float = Field(default=0.0, ge=0)
    carbs_g: float = Field(default=0.0, ge=0)
    fat_g: float = Field(default=0.0, ge=0)
    fiber_g: float = Field(default=0.0, ge=0)
    source: str = Field(default="manual", pattern="^(manual|ai_scan|diet_plan)$")
    ai_predicted_name: Optional[str] = None
    ai_confidence: Optional[float] = None
    ai_corrected: bool = False


def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=TOKEN_EXPIRE_HOURS)
    return jwt.encode({"sub": str(user_id), "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    try:
        payload = jwt.decode(creds.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub", "0"))
    except (JWTError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


@app.get("/api/health")
def health():
    return {"status": "ok", "backend": "fastapi", "database": os.getenv("DATABASE_URL", "sqlite")}


@app.post("/api/auth/register", status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email is already registered")
    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=pwd_context.hash(payload.password),
    )
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    db.commit()
    return {"access_token": create_access_token(user.id), "token_type": "bearer", "user_id": user.id}


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not pwd_context.verify(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"access_token": create_access_token(user.id), "token_type": "bearer", "user_id": user.id}


@app.get("/api/profile")
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()


@app.put("/api/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    targets = calculate_targets(
        payload.age, payload.sex, payload.height_cm, payload.weight_kg,
        payload.activity_level, payload.fitness_goal,
    )
    for k, v in payload.model_dump().items():
        setattr(profile, k, v)
    for k, v in targets.items():
        setattr(profile, k, v)
    db.commit()
    db.refresh(profile)
    return profile


@app.get("/api/foods")
def list_foods(q: str = Query(default=""), db: Session = Depends(get_db)):
    query = db.query(FoodItem)
    if q.strip():
        query = query.filter(FoodItem.name.ilike(f"%{q.strip()}%"))
    return {"foods": query.order_by(FoodItem.name.asc()).all()}


@app.post("/api/food/predict")
async def predict_food(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are supported.")
    image_bytes = await file.read()
    if len(image_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 8 MB limit.")
    prediction = classifier.predict(image_bytes)
    match = db.query(FoodItem).filter(FoodItem.name.ilike(f"%{prediction['predicted_food']}%")).first()
    return {"prediction": prediction, "matched_nutrition": match}


@app.post("/api/meals", status_code=201)
def log_meal(
    payload: MealCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = MealRecord(
        user_id=current_user.id,
        food_id=payload.food_id,
        meal_name=payload.meal_name,
        meal_type=payload.meal_type,
        entry_date=payload.entry_date or date.today().isoformat(),
        serving_multiplier=payload.serving_multiplier,
        calories=payload.calories,
        protein_g=payload.protein_g,
        carbs_g=payload.carbs_g,
        fat_g=payload.fat_g,
        fiber_g=payload.fiber_g,
        source=payload.source,
        ai_predicted_name=payload.ai_predicted_name,
        ai_confidence=payload.ai_confidence,
        ai_corrected=payload.ai_corrected,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@app.get("/api/dashboard")
def dashboard(
    entry_date: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_date = entry_date or date.today().isoformat()
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    meals = db.query(MealRecord).filter(
        MealRecord.user_id == current_user.id,
        MealRecord.entry_date == target_date,
    ).all()
    consumed = round(sum(m.calories for m in meals))
    return {
        "date": target_date,
        "daily_calorie_target": profile.daily_calorie_target,
        "calories_consumed": consumed,
        "calories_remaining": profile.daily_calorie_target - consumed,
        "protein_g": round(sum(m.protein_g for m in meals), 1),
        "carbs_g": round(sum(m.carbs_g for m in meals), 1),
        "fat_g": round(sum(m.fat_g for m in meals), 1),
        "meals": meals,
    }


@app.post("/api/diet-plan/generate", status_code=201)
def create_diet_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    food_rows = db.query(FoodItem).all()
    foods = [
        {
            "name": f.name, "category": f.category, "diet_type": f.diet_type,
            "calories": f.calories, "protein_g": f.protein_g, "carbs_g": f.carbs_g, "fat_g": f.fat_g,
        }
        for f in food_rows
    ]
    if not foods:
        raise HTTPException(status_code=400, detail="Seed the foods table before generating a plan.")
    plan = generate_meal_plan(foods, profile.dietary_preference, profile.restrictions, profile.daily_calorie_target)
    rec = DietRecommendation(
        user_id=current_user.id,
        plan_date=date.today().isoformat(),
        target_calories=profile.daily_calorie_target,
        plan_json=json.dumps(plan),
    )
    db.add(rec)
    db.commit()
    return plan
