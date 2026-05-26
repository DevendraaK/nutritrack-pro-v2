import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from typing import List
from app.models.schemas import (
    AnomalyDetectionRequest, AnomalyDetectionResponse,
    AnomalyItem, DailyLog
)


class AnomalyDetectionService:
    """
    Uses scikit-learn Isolation Forest for detecting
    nutritional anomalies in user eating patterns.
    """

    def __init__(self):
        self.model = IsolationForest(
            contamination=0.15,
            random_state=42,
            n_estimators=100
        )
        self.scaler = StandardScaler()

    def detect(self, request: AnomalyDetectionRequest) -> AnomalyDetectionResponse:
        anomalies = []
        logs = request.daily_logs

        if not logs:
            return AnomalyDetectionResponse(
                user_id=request.user_id,
                anomalies=[],
                risk_score=0.0,
                overall_pattern="No data available"
            )

        # Rule-based anomaly detection
        rule_anomalies = self._rule_based_detection(logs, request)

        # ML-based anomaly detection (if enough data)
        ml_anomalies = []
        if len(logs) >= 7:
            ml_anomalies = self._ml_based_detection(logs, request)

        # Merge and deduplicate
        all_dates = {a.date for a in rule_anomalies}
        for ma in ml_anomalies:
            if ma.date not in all_dates:
                anomalies.append(ma)

        anomalies = rule_anomalies + anomalies
        anomalies.sort(key=lambda x: x.date, reverse=True)

        risk_score = self._calculate_risk_score(anomalies, logs, request)
        pattern = self._describe_pattern(logs, request)

        return AnomalyDetectionResponse(
            user_id=request.user_id,
            anomalies=anomalies[:20],  # Top 20 anomalies
            risk_score=round(risk_score, 1),
            overall_pattern=pattern
        )

    def _rule_based_detection(
        self,
        logs: List[DailyLog],
        request: AnomalyDetectionRequest
    ) -> List[AnomalyItem]:
        anomalies = []
        goal = request.calorie_goal
        water_goal = request.water_goal_ml

        for log in logs:
            # Calorie spike (>150% of goal)
            if log.total_calories > goal * 1.5:
                pct = round((log.total_calories / goal - 1) * 100, 1)
                anomalies.append(AnomalyItem(
                    date=log.date,
                    anomaly_type="CalorieSpike",
                    severity="High",
                    message=f"Consumed {log.total_calories:.0f} kcal — {pct}% over goal.",
                    deviation_percent=pct
                ))

            # Very low calories (<40% of goal) — potential crash diet
            elif log.total_calories > 0 and log.total_calories < goal * 0.4:
                pct = round((1 - log.total_calories / goal) * 100, 1)
                anomalies.append(AnomalyItem(
                    date=log.date,
                    anomaly_type="VeryLowCalories",
                    severity="High",
                    message=f"Only {log.total_calories:.0f} kcal logged — potentially too restrictive.",
                    deviation_percent=pct
                ))

            # Skipped day
            elif log.total_calories == 0 and log.meal_count == 0:
                anomalies.append(AnomalyItem(
                    date=log.date,
                    anomaly_type="SkippedDay",
                    severity="Medium",
                    message="No food logged for this day.",
                    deviation_percent=100.0
                ))

            # Low protein
            if log.total_calories > 500 and log.total_protein < 25:
                anomalies.append(AnomalyItem(
                    date=log.date,
                    anomaly_type="LowProtein",
                    severity="Low",
                    message=f"Only {log.total_protein:.1f}g protein — aim for at least 50g.",
                    deviation_percent=None
                ))

            # Dehydration
            if log.water_ml > 0 and log.water_ml < water_goal * 0.4:
                anomalies.append(AnomalyItem(
                    date=log.date,
                    anomaly_type="LowHydration",
                    severity="Medium",
                    message=f"Only {log.water_ml:.0f}ml water — less than 40% of daily goal.",
                    deviation_percent=round((1 - log.water_ml / water_goal) * 100, 1)
                ))

        return anomalies

    def _ml_based_detection(
        self,
        logs: List[DailyLog],
        request: AnomalyDetectionRequest
    ) -> List[AnomalyItem]:
        """Use Isolation Forest for pattern-based anomaly detection"""
        try:
            features = np.array([
                [
                    log.total_calories / request.calorie_goal,
                    log.total_protein / 50.0,
                    log.total_carbs / 250.0,
                    log.total_fats / 70.0,
                    log.water_ml / request.water_goal_ml,
                    log.meal_count / 4.0
                ]
                for log in logs
            ])

            scaled = self.scaler.fit_transform(features)
            predictions = self.model.fit_predict(scaled)
            scores = self.model.score_samples(scaled)

            anomalies = []
            for i, (pred, score) in enumerate(zip(predictions, scores)):
                if pred == -1:  # Anomaly detected
                    log = logs[i]
                    severity = "High" if score < -0.3 else "Medium"
                    anomalies.append(AnomalyItem(
                        date=log.date,
                        anomaly_type="PatternAnomaly",
                        severity=severity,
                        message=f"Unusual eating pattern detected — significantly different from your normal routine.",
                        deviation_percent=round(abs(score) * 100, 1)
                    ))

            return anomalies
        except Exception:
            return []

    def _calculate_risk_score(
        self,
        anomalies: List[AnomalyItem],
        logs: List[DailyLog],
        request: AnomalyDetectionRequest
    ) -> float:
        if not anomalies:
            return 0.0

        score = 0.0
        severity_weights = {"High": 15, "Medium": 8, "Low": 3}

        for anomaly in anomalies:
            score += severity_weights.get(anomaly.severity, 5)

        # Normalize to 0-100
        max_possible = len(logs) * 15
        return min(100.0, (score / max(max_possible, 1)) * 100)

    def _describe_pattern(
        self,
        logs: List[DailyLog],
        request: AnomalyDetectionRequest
    ) -> str:
        if not logs:
            return "Insufficient data"

        calorie_data = [l.total_calories for l in logs if l.total_calories > 0]
        if not calorie_data:
            return "No food logged"

        avg_cal = np.mean(calorie_data)
        goal = request.calorie_goal
        consistency = np.std(calorie_data) / avg_cal if avg_cal > 0 else 1.0

        if consistency < 0.15:
            consistency_str = "very consistent"
        elif consistency < 0.3:
            consistency_str = "moderately consistent"
        else:
            consistency_str = "inconsistent"

        if avg_cal < goal * 0.85:
            cal_str = "under your calorie goal"
        elif avg_cal > goal * 1.15:
            cal_str = "over your calorie goal"
        else:
            cal_str = "on track with your calorie goal"

        return f"Your eating pattern is {consistency_str} and generally {cal_str}."
