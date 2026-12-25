"""Sample pytest verification suite for the NutriAI FastAPI backend."""
import pytest
from app.recommender import calculate_targets, generate_meal_plan


def test_mifflin_weight_loss_target():
    res = calculate_targets(
        age=22,
        sex="male",
        height_cm=175,
        weight_kg=71,
        activity_level="moderate",
        fitness_goal="weight_loss",
    )
    assert res["daily_calorie_target"] >= 1200
    assert res["protein_target_g"] > 0
    assert res["carbs_target_g"] > 0
    assert res["fat_target_g"] > 0


def test_diet_plan_respects_vegan_and_restrictions():
    foods = [
        {"name": "Grilled Chicken", "category": "Dinner", "diet_type": "non-vegetarian", "calories": 230, "protein_g": 42, "carbs_g": 0, "fat_g": 5},
        {"name": "Peanut Butter Toast", "category": "Breakfast", "diet_type": "vegan", "calories": 280, "protein_g": 9, "carbs_g": 30, "fat_g": 14},
        {"name": "Oatmeal with Berries", "category": "Breakfast", "diet_type": "vegan", "calories": 340, "protein_g": 13, "carbs_g": 52, "fat_g": 9},
        {"name": "Quinoa Chickpea Bowl", "category": "Lunch", "diet_type": "vegan", "calories": 445, "protein_g": 17, "carbs_g": 58, "fat_g": 16},
        {"name": "Roasted Almonds", "category": "Snack", "diet_type": "vegan", "calories": 164, "protein_g": 6, "carbs_g": 6, "fat_g": 14},
        {"name": "Tofu Stir Fry", "category": "Dinner", "diet_type": "vegan", "calories": 295, "protein_g": 21, "carbs_g": 19, "fat_g": 15},
    ]
    plan = generate_meal_plan(foods, dietary_preference="vegan", restrictions="peanut", target_calories=1800)
    names = [m["name"].lower() for m in plan["meals"]]
    assert not any("chicken" in n for n in names)
    assert not any("peanut" in n for n in names)
    assert len(plan["meals"]) == 4


def test_weight_gain_target_exceeds_maintenance():
    maint = calculate_targets(24, "female", 165, 58, "light", "maintenance")
    gain = calculate_targets(24, "female", 165, 58, "light", "weight_gain")
    assert gain["daily_calorie_target"] > maint["daily_calorie_target"]
