from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), unique=True, index=True, nullable=False)
    full_name = Column(String(80), nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete")
    meals = relationship("MealRecord", back_populates="user", cascade="all, delete")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    age = Column(Integer, default=22)
    sex = Column(String(16), default="female")
    height_cm = Column(Float, default=166.0)
    weight_kg = Column(Float, default=62.0)
    activity_level = Column(String(24), default="moderate")
    dietary_preference = Column(String(24), default="vegetarian")
    fitness_goal = Column(String(24), default="maintenance")
    restrictions = Column(String(300), default="")
    daily_calorie_target = Column(Integer, default=2000)
    protein_target_g = Column(Integer, default=110)
    carbs_target_g = Column(Integer, default=235)
    fat_target_g = Column(Integer, default=62)

    user = relationship("User", back_populates="profile")


class FoodItem(Base):
    __tablename__ = "foods"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, index=True, nullable=False)
    category = Column(String(40), nullable=False)
    diet_type = Column(String(24), nullable=False)
    serving_unit = Column(String(40), default="1 serving")
    serving_grams = Column(Float, default=100.0)
    calories = Column(Float, nullable=False)
    protein_g = Column(Float, default=0.0)
    carbs_g = Column(Float, default=0.0)
    fat_g = Column(Float, default=0.0)
    fiber_g = Column(Float, default=0.0)
    vitamin_c_mg = Column(Float, default=0.0)
    iron_mg = Column(Float, default=0.0)
    calcium_mg = Column(Float, default=0.0)


class MealRecord(Base):
    __tablename__ = "meal_records"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    food_id = Column(Integer, ForeignKey("foods.id"), nullable=True)
    meal_name = Column(String(120), nullable=False)
    meal_type = Column(String(24), nullable=False)
    entry_date = Column(String(10), index=True, nullable=False)
    serving_multiplier = Column(Float, default=1.0)
    calories = Column(Float, nullable=False)
    protein_g = Column(Float, default=0.0)
    carbs_g = Column(Float, default=0.0)
    fat_g = Column(Float, default=0.0)
    fiber_g = Column(Float, default=0.0)
    source = Column(String(24), default="manual")
    ai_predicted_name = Column(String(120), nullable=True)
    ai_confidence = Column(Float, nullable=True)
    ai_corrected = Column(Boolean, default=False)
    logged_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="meals")


class DietRecommendation(Base):
    __tablename__ = "diet_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    plan_date = Column(String(10), nullable=False)
    target_calories = Column(Integer, nullable=False)
    plan_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
