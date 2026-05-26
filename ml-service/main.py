from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import predictions, anomalies, suggestions, health

app = FastAPI(
    title="NutriTrack ML Service",
    description="Python ML microservice for NutriTrack Pro - calorie prediction, anomaly detection, personalized suggestions",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/health", tags=["Health"])
app.include_router(predictions.router, prefix="/api/predict", tags=["Predictions"])
app.include_router(anomalies.router, prefix="/api/anomaly", tags=["Anomaly Detection"])
app.include_router(suggestions.router, prefix="/api/suggestions", tags=["Suggestions"])

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
