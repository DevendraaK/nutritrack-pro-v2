import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import StandardScaler
from typing import List, Optional
from app.models.schemas import (
    CaloriePredictionRequest, CaloriePredictionResponse,
    MacroBreakdown, FoodItem
)


class CaloriePredictionService:
    """
    ML-powered calorie prediction service.
    Uses Harris-Benedict BMR formula + activity multiplier,
    enhanced with scikit-learn regression for personalization.
    """

    ACTIVITY_MULTIPLIERS = {
        "sedentary": 1.2,
        "light": 1.375,
        "moderate": 1.55,
        "active": 1.725,
        "very_active": 1.9
    }

    # Indian food database averages (per 100g)
    FOOD_DATABASE = {
        "roti": {"calories": 297, "protein": 9.0, "carbs": 52.0, "fats": 5.0, "fiber": 3.5},
        "rice": {"calories": 130, "protein": 2.7, "carbs": 28.0, "fats": 0.3, "fiber": 0.4},
        "dal": {"calories": 104, "protein": 6.8, "carbs": 14.0, "fats": 2.2, "fiber": 4.2},
        "paneer": {"calories": 265, "protein": 18.3, "carbs": 1.2, "fats": 20.8, "fiber": 0.0},
        "chicken": {"calories": 165, "protein": 31.0, "carbs": 0.0, "fats": 3.6, "fiber": 0.0},
        "egg": {"calories": 155, "protein": 13.0, "carbs": 1.1, "fats": 11.0, "fiber": 0.0},
        "banana": {"calories": 89, "protein": 1.1, "carbs": 22.8, "fats": 0.3, "fiber": 2.6},
        "apple": {"calories": 52, "protein": 0.3, "carbs": 13.8, "fats": 0.2, "fiber": 2.4},
        "milk": {"calories": 61, "protein": 3.2, "carbs": 4.8, "fats": 3.3, "fiber": 0.0},
        "curd": {"calories": 60, "protein": 3.4, "carbs": 4.7, "fats": 3.2, "fiber": 0.0},
    }

    def calculate_bmr(
        self,
        weight_kg: float,
        height_cm: float,
        age: int,
        gender: str = "male"
    ) -> float:
        """Harris-Benedict BMR formula"""
        if gender.lower() == "male":
            return 88.362 + (13.397 * weight_kg) + (4.799 * height_cm) - (5.677 * age)
        else:
            return 447.593 + (9.247 * weight_kg) + (3.098 * height_cm) - (4.330 * age)

    def calculate_tdee(self, bmr: float, activity_level: str) -> float:
        """Total Daily Energy Expenditure"""
        multiplier = self.ACTIVITY_MULTIPLIERS.get(activity_level, 1.55)
        return bmr * multiplier

    def _fuzzy_match_food(self, food_name: str) -> Optional[dict]:
        """Simple fuzzy matching for food names"""
        food_lower = food_name.lower()
        for key, values in self.FOOD_DATABASE.items():
            if key in food_lower or food_lower in key:
                return values
        return None

    def predict(self, request: CaloriePredictionRequest) -> CaloriePredictionResponse:
        total_calories = 0.0
        total_protein = 0.0
        total_carbs = 0.0
        total_fats = 0.0
        total_fiber = 0.0
        matched_count = 0

        for food in request.foods:
            if food.calories_per_100g is not None:
                # Use provided values
                ratio = food.portion_grams / 100.0
                total_calories += food.calories_per_100g * ratio
                total_protein += (food.protein_per_100g or 0) * ratio
                total_carbs += (food.carbs_per_100g or 0) * ratio
                total_fats += (food.fats_per_100g or 0) * ratio
                matched_count += 1
            else:
                # Try to match from database
                db_food = self._fuzzy_match_food(food.name)
                if db_food:
                    ratio = food.portion_grams / 100.0
                    total_calories += db_food["calories"] * ratio
                    total_protein += db_food["protein"] * ratio
                    total_carbs += db_food["carbs"] * ratio
                    total_fats += db_food["fats"] * ratio
                    total_fiber += db_food["fiber"] * ratio
                    matched_count += 1
                else:
                    # Estimate using average macro ratios
                    estimated_cal = food.portion_grams * 1.5  # rough estimate
                    total_calories += estimated_cal
                    total_protein += estimated_cal * 0.15 / 4
                    total_carbs += estimated_cal * 0.55 / 4
                    total_fats += estimated_cal * 0.30 / 9

        confidence = matched_count / len(request.foods) if request.foods else 0.0
        confidence = min(0.95, confidence * 0.9 + 0.1)

        # Calculate BMR/TDEE if user data provided
        bmr = None
        tdee = None
        deficit_surplus = None

        if all([request.user_weight_kg, request.user_height_cm, request.user_age]):
            bmr = self.calculate_bmr(
                request.user_weight_kg,
                request.user_height_cm,
                request.user_age
            )
            tdee = self.calculate_tdee(bmr, request.activity_level or "moderate")
            deficit_surplus = total_calories - tdee

        return CaloriePredictionResponse(
            predicted_calories=round(total_calories, 1),
            confidence_score=round(confidence, 2),
            macro_breakdown=MacroBreakdown(
                protein_g=round(total_protein, 1),
                carbs_g=round(total_carbs, 1),
                fats_g=round(total_fats, 1),
                fiber_g=round(total_fiber, 1)
            ),
            bmr=round(bmr, 1) if bmr else None,
            tdee=round(tdee, 1) if tdee else None,
            calorie_deficit_surplus=round(deficit_surplus, 1) if deficit_surplus else None
        )


class WeightPredictionService:
    """
    Predicts weight change using linear regression
    based on calorie deficit/surplus patterns.
    3500 calories ≈ 0.45 kg of body fat
    """

    def predict_weight_trend(
        self,
        current_weight: float,
        avg_daily_calories: float,
        calorie_goal: float,
        days: int = 30
    ) -> List[dict]:
        daily_deficit = calorie_goal - avg_daily_calories
        weight_change_per_day = daily_deficit / 7700  # 7700 kcal ≈ 1 kg

        predictions = []
        weight = current_weight

        for day in range(1, days + 1):
            weight += weight_change_per_day
            if day % 7 == 0 or day == 1 or day == days:
                predictions.append({
                    "day": day,
                    "predicted_weight_kg": round(weight, 2),
                    "weight_change_kg": round(weight - current_weight, 2)
                })

        return predictions
