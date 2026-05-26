# app/routers/health.py
from fastapi import APIRouter

router = APIRouter()

@router.get("")
async def health_check():
    return {"status": "healthy", "service": "NutriTrack ML Service", "version": "1.0.0"}
