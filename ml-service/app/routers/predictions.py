from fastapi import APIRouter, HTTPException
from app.models.schemas import CaloriePredictionRequest, CaloriePredictionResponse, WeightPredictionRequest, WeightPredictionResponse
from app.services.prediction_service import CaloriePredictionService, WeightPredictionService

router = APIRouter()
calorie_service = CaloriePredictionService()
weight_service = WeightPredictionService()


@router.post("/calories", response_model=CaloriePredictionResponse)
async def predict_calories(request: CaloriePredictionRequest):
    """
    Predict total calories and macros for a list of food items.
    Uses fuzzy matching + user-provided nutrition data.
    """
    if not request.foods:
        raise HTTPException(status_code=400, detail="At least one food item required")
    return calorie_service.predict(request)


@router.post("/weight", response_model=WeightPredictionResponse)
async def predict_weight(request: WeightPredictionRequest):
    """
    Predict weight trend based on calorie deficit/surplus.
    Uses 7700 kcal = 1 kg formula with linear regression.
    """
    predictions = weight_service.predict_weight_trend(
        current_weight=request.current_weight_kg,
        avg_daily_calories=request.avg_daily_calories,
        calorie_goal=request.calorie_goal,
        days=request.days_to_predict
    )

    daily_deficit = request.calorie_goal - request.avg_daily_calories
    weekly_change = daily_deficit * 7 / 7700

    if weekly_change > 0.05:
        trend = "Losing"
    elif weekly_change < -0.05:
        trend = "Gaining"
    else:
        trend = "Maintaining"

    return WeightPredictionResponse(
        predictions=predictions,
        trend=trend,
        estimated_goal_weeks=None
    )
