from typing import Any, Dict, List


ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
    "very_active": 1.9,
}


def calculate_targets(
    age: int,
    sex: str,
    height_cm: float,
    weight_kg: float,
    activity_level: str,
    fitness_goal: str,
) -> Dict[str, int]:
    """Compute BMR, TDEE, and daily macro targets using Mifflin-St Jeor."""
    offset = 5 if sex == "male" else -161 if sex == "female" else -78
    bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + offset
    tdee = bmr * ACTIVITY_MULTIPLIERS.get(activity_level, 1.55)

    if fitness_goal == "weight_loss":
        target_cal = max(1200, tdee - 400)
        p_ratio = 0.28
    elif fitness_goal == "weight_gain":
        target_cal = tdee + 300
        p_ratio = 0.25
    else:
        target_cal = tdee
        p_ratio = 0.24

    target_cal = int(round(target_cal / 10) * 10)
    f_ratio = 0.27
    c_ratio = 1.0 - p_ratio - f_ratio

    return {
        "daily_calorie_target": target_cal,
        "protein_target_g": int(round((target_cal * p_ratio) / 4)),
        "carbs_target_g": int(round((target_cal * c_ratio) / 4)),
        "fat_target_g": int(round((target_cal * f_ratio) / 9)),
    }


def generate_meal_plan(
    foods: List[Dict[str, Any]],
    dietary_preference: str,
    restrictions: str,
    target_calories: int,
) -> Dict[str, Any]:
    tokens = [t.strip().lower() for t in restrictions.split(",") if t.strip()]

    def is_allowed(item: Dict[str, Any]) -> bool:
        if dietary_preference == "vegan" and item["diet_type"] != "vegan":
            return False
        if dietary_preference == "vegetarian" and item["diet_type"] not in ("vegetarian", "vegan"):
            return False
        lower = item["name"].lower()
        return not any(tok in lower for tok in tokens)

    eligible = [f for f in foods if is_allowed(f)] or foods
    by_cat = lambda cat: [f for f in eligible if f["category"] == cat] or eligible

    selected = [
        ("breakfast", by_cat("Breakfast")[0]),
        ("lunch", by_cat("Lunch")[0]),
        ("snack", by_cat("Snack")[0]),
        ("dinner", by_cat("Dinner")[0]),
    ]

    base = sum(f["calories"] for _, f in selected) or 1
    mult = round(max(0.75, min(1.6, target_calories / base)) * 4) / 4

    meals = [
        {
            "meal_type": slot,
            "name": f["name"],
            "serving_multiplier": mult,
            "calories": round(f["calories"] * mult),
            "protein_g": round(f["protein_g"] * mult, 1),
            "carbs_g": round(f["carbs_g"] * mult, 1),
            "fat_g": round(f["fat_g"] * mult, 1),
        }
        for slot, f in selected
    ]
    return {"target_calories": target_calories, "meals": meals}
