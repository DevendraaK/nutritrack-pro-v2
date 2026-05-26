import numpy as np
from typing import List
from app.models.schemas import (
    SuggestionRequest, SuggestionResponse, ActionItem, UserPattern
)


class SuggestionService:
    """
    Generates personalized nutrition suggestions using
    rule-based ML with pattern analysis.
    """

    MACRO_RATIOS = {
        "WeightLoss":  {"protein": 0.35, "carbs": 0.40, "fats": 0.25},
        "WeightGain":  {"protein": 0.30, "carbs": 0.50, "fats": 0.20},
        "Maintain":    {"protein": 0.25, "carbs": 0.50, "fats": 0.25},
    }

    def generate(self, request: SuggestionRequest) -> SuggestionResponse:
        pattern = request.pattern
        goal_type = pattern.goal_type
        avg_cal = pattern.avg_daily_calories
        target_cal = pattern.calorie_goal
        diff = target_cal - avg_cal

        action_items = []
        macro_suggestions = {}

        # Calorie suggestions
        if diff > 400:
            summary = "You're consuming significantly fewer calories than your goal. Add nutrient-dense meals to meet your target."
            action_items.extend([
                ActionItem(action="Add a protein-rich breakfast — eggs, paneer, or Greek yogurt", priority="High", category="Nutrition"),
                ActionItem(action="Include a mid-morning snack — banana with peanut butter", priority="Medium", category="Calories"),
                ActionItem(action="Don't skip dinner — try dal + roti + sabzi", priority="High", category="Nutrition"),
            ])
        elif diff < -400:
            summary = "You're exceeding your calorie goal consistently. Focus on portion control and reduce high-calorie snacks."
            action_items.extend([
                ActionItem(action="Reduce oil in cooking — use 1 tsp instead of 2-3 tsp", priority="High", category="Calories"),
                ActionItem(action="Replace fried snacks with roasted alternatives (makhana, chana)", priority="High", category="Nutrition"),
                ActionItem(action="Drink a glass of water 30 minutes before each meal", priority="Medium", category="Hydration"),
                ActionItem(action="Use smaller plates to control portion sizes naturally", priority="Medium", category="Nutrition"),
            ])
        else:
            summary = "You're on track! Maintain consistency and focus on macro balance for optimal results."
            action_items.extend([
                ActionItem(action="Keep logging every meal for accuracy", priority="Medium", category="Nutrition"),
                ActionItem(action="Ensure 25-35% of calories come from protein", priority="Medium", category="Protein"),
                ActionItem(action="Aim for 5+ servings of vegetables daily", priority="Low", category="Nutrition"),
            ])

        # Protein suggestions
        if pattern.avg_protein < pattern.protein_goal * 0.7:
            action_items.append(ActionItem(
                action=f"Increase protein intake — currently {pattern.avg_protein:.0f}g, target {pattern.protein_goal:.0f}g. Add chicken/dal/eggs.",
                priority="High",
                category="Protein"
            ))

        # Water suggestions
        if pattern.avg_water_ml < pattern.water_goal_ml * 0.7:
            action_items.append(ActionItem(
                action=f"Increase water intake — currently {pattern.avg_water_ml:.0f}ml, target {pattern.water_goal_ml:.0f}ml",
                priority="High",
                category="Hydration"
            ))

        # Macro ratio suggestions
        ratios = self.MACRO_RATIOS.get(goal_type, self.MACRO_RATIOS["Maintain"])
        macro_suggestions = {
            "protein_g": round(target_cal * ratios["protein"] / 4, 0),
            "carbs_g": round(target_cal * ratios["carbs"] / 4, 0),
            "fats_g": round(target_cal * ratios["fats"] / 9, 0),
            "protein_percent": int(ratios["protein"] * 100),
            "carbs_percent": int(ratios["carbs"] * 100),
            "fats_percent": int(ratios["fats"] * 100),
        }

        # Weight prediction
        predicted_change = None
        weeks_to_goal = None

        if request.recent_weight_kg and request.target_weight_kg:
            weight_diff = request.target_weight_kg - request.recent_weight_kg
            weekly_deficit = diff * 7 / 7700  # kg per week
            if abs(weekly_deficit) > 0.01:
                weeks_to_goal = abs(int(weight_diff / weekly_deficit))
                predicted_change = round(weekly_deficit * 4, 2)  # 4 weeks

        # Sort by priority
        priority_order = {"High": 0, "Medium": 1, "Low": 2}
        action_items.sort(key=lambda x: priority_order.get(x.priority, 2))

        return SuggestionResponse(
            user_id=request.user_id,
            summary=summary,
            current_avg_calories=round(avg_cal, 0),
            target_calories=target_cal,
            calorie_adjustment=round(diff, 0),
            action_items=action_items[:6],
            macro_suggestions=macro_suggestions,
            predicted_weight_change_kg=predicted_change,
            weeks_to_goal=weeks_to_goal
        )
