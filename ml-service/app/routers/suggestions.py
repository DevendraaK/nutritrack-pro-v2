from fastapi import APIRouter, HTTPException
from app.models.schemas import SuggestionRequest, SuggestionResponse
from app.services.suggestion_service import SuggestionService

router = APIRouter()
service = SuggestionService()


@router.post("/personalized", response_model=SuggestionResponse)
async def get_suggestions(request: SuggestionRequest):
    """
    Generate personalized nutrition suggestions based on eating patterns.
    Analyzes calorie deficit/surplus, macro balance, hydration, and goal type.
    """
    return service.generate(request)
