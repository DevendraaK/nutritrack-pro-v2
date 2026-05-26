# anomalies.py
from fastapi import APIRouter, HTTPException
from app.models.schemas import AnomalyDetectionRequest, AnomalyDetectionResponse
from app.services.anomaly_service import AnomalyDetectionService

router = APIRouter()
service = AnomalyDetectionService()


@router.post("/detect", response_model=AnomalyDetectionResponse)
async def detect_anomalies(request: AnomalyDetectionRequest):
    """
    Detect nutritional anomalies using Isolation Forest + rule-based detection.
    Identifies calorie spikes, skipped days, low protein, dehydration patterns.
    """
    if not request.daily_logs:
        raise HTTPException(status_code=400, detail="Daily logs required")
    return service.detect(request)
