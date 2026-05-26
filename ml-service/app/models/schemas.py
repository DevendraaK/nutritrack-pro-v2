from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


class FoodItem(BaseModel):
    name: str
    portion_grams: float
    calories_per_100g: Optional[float] = None
    protein_per_100g: Optional[float] = None
    carbs_per_100g: Optional[float] = None
    fats_per_100g: Optional[float] = None


class CaloriePredictionRequest(BaseModel):
    foods: List[FoodItem]
    user_weight_kg: Optional[float] = None
    user_height_cm: Optional[float] = None
    user_age: Optional[int] = None
    activity_level: Optional[str] = "moderate"  # sedentary, light, moderate, active, very_active


class MacroBreakdown(BaseModel):
    protein_g: float
    carbs_g: float
    fats_g: float
    fiber_g: Optional[float] = 0.0


class CaloriePredictionResponse(BaseModel):
    predicted_calories: float
    confidence_score: float
    macro_breakdown: MacroBreakdown
    bmr: Optional[float] = None
    tdee: Optional[float] = None
    calorie_deficit_surplus: Optional[float] = None


class DailyLog(BaseModel):
    date: str
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fats: float
    water_ml: float
    meal_count: int


class AnomalyDetectionRequest(BaseModel):
    user_id: int
    daily_logs: List[DailyLog]
    calorie_goal: float
    water_goal_ml: float


class AnomalyItem(BaseModel):
    date: str
    anomaly_type: str
    severity: str  # Low, Medium, High
    message: str
    deviation_percent: Optional[float] = None


class AnomalyDetectionResponse(BaseModel):
    user_id: int
    anomalies: List[AnomalyItem]
    risk_score: float  # 0-100
    overall_pattern: str


class UserPattern(BaseModel):
    avg_daily_calories: float
    avg_protein: float
    avg_carbs: float
    avg_fats: float
    avg_water_ml: float
    calorie_goal: float
    protein_goal: float
    water_goal_ml: float
    goal_type: str  # WeightLoss, WeightGain, Maintain
    days_data: int


class SuggestionRequest(BaseModel):
    user_id: int
    pattern: UserPattern
    recent_weight_kg: Optional[float] = None
    target_weight_kg: Optional[float] = None


class ActionItem(BaseModel):
    action: str
    priority: str  # High, Medium, Low
    category: str  # Nutrition, Hydration, Protein, Calories


class SuggestionResponse(BaseModel):
    user_id: int
    summary: str
    current_avg_calories: float
    target_calories: float
    calorie_adjustment: float
    action_items: List[ActionItem]
    macro_suggestions: dict
    predicted_weight_change_kg: Optional[float] = None
    weeks_to_goal: Optional[int] = None


class WeightPredictionRequest(BaseModel):
    current_weight_kg: float
    avg_daily_calories: float
    calorie_goal: float
    goal_type: str
    days_to_predict: int = 30


class WeightPredictionResponse(BaseModel):
    predictions: List[dict]
    trend: str  # Losing, Gaining, Maintaining
    estimated_goal_weeks: Optional[int] = None
