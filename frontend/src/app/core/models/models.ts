export interface ApiResponse<T> { success: boolean; message: string; data: T; errors: string[]; }
export interface AuthResponse { token: string; name: string; email: string; role: string; userId: number; dailyCalorieGoal: number; }
export interface FoodLogItem { logId: number; foodItemId: number; foodName: string; category: string; portionSize: number; portionUnit: string; totalCalories: number; totalProtein: number; totalCarbs: number; totalFats: number; loggedAt: string; notes?: string; }
export interface MealGroup { mealType: string; items: FoodLogItem[]; subtotalCalories: number; subtotalProtein: number; subtotalCarbs: number; subtotalFats: number; }
export interface TodayLogResponse { breakfast: MealGroup; lunch: MealGroup; snacks: MealGroup; dinner: MealGroup; totalCalories: number; totalProtein: number; totalCarbs: number; totalFats: number; dailyGoal: number; remaining: number; waterConsumedMl: number; }
export interface FoodSearchResult { foodId: number; name: string; category: string; caloriesPer100g: number; proteinPer100g: number; carbsPer100g: number; fatsPer100g: number; fiberPer100g: number; servingOptions: string[]; }
export interface WaterLogEntry { waterLogId: number; amountMl: number; loggedAt: string; }
export interface TodayWaterResponse { totalMl: number; goalMl: number; percentage: number; logs: WaterLogEntry[]; }
export interface WeightLogEntry { weightLogId: number; weightKg: number; loggedAt: string; notes?: string; }
export interface WeightHistoryResponse { logs: WeightLogEntry[]; correlationData: { date: string; weightKg: number; calories: number }[]; }
export interface WeeklySummaryResponse { avgDailyCalories: number; avgProtein: number; avgCarbs: number; avgFats: number; avgWaterMl: number; bestDay: string; worstDay: string; streak: number; }
export interface MealDistributionResponse { breakfastPercent: number; lunchPercent: number; snacksPercent: number; dinnerPercent: number; }
export interface DailyNutritionPoint { date: string; calories: number; protein: number; carbs: number; fats: number; waterMl: number; }
export interface ClientSummary { userId: number; name: string; email: string; dailyCalorieGoal: number; avgCalories7Days: number; lastLogDate: string; }
export interface AdminUserItem { userId: number; name: string; email: string; role: string; isActive: boolean; createdAt: string; }
export interface MLSuggestionResponse { summary: string; currentAvgCalories: number; targetCalories: number; calorieAdjustment: number; actionItems: { action: string; priority: string; category: string }[]; macroSuggestions: any; predictedWeightChangeKg?: number; weeksToGoal?: number; }
export interface MLAnomalyResponse { anomalies: { date: string; anomalyType: string; severity: string; message: string; deviationPercent?: number }[]; riskScore: number; overallPattern: string; }
