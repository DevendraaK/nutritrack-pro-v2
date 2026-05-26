namespace NutriTrack.API.DTOs;

public class ApiResponse<T>
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public List<string> Errors { get; set; } = [];
    public static ApiResponse<T> Ok(T data, string message = "Success") => new() { Success = true, Data = data, Message = message };
    public static ApiResponse<T> Fail(string error) => new() { Success = false, Errors = [error] };
}

public record RegisterRequest(string Name, string Email, string Password, double DailyCalorieGoal, string GoalType, string? Gender, double? WeightKg, double? HeightCm, int? Age, string? ActivityLevel);
public record LoginRequest(string Email, string Password);
public record AuthResponse(string Token, string Name, string Email, string Role, int UserId, double DailyCalorieGoal);

public record FoodSearchResult(int FoodId, string Name, string Category, double CaloriesPer100g, double ProteinPer100g, double CarbsPer100g, double FatsPer100g, double FiberPer100g, List<string> ServingOptions);
public record CreateFoodRequest(string Name, string Category, double CaloriesPer100g, double ProteinPer100g, double CarbsPer100g, double FatsPer100g, double FiberPer100g, List<string> ServingUnitOptions);

public record CreateFoodLogRequest(int FoodItemId, string MealType, double PortionSize, string PortionUnit, string? Notes);
public record FoodLogItem(int LogId, int FoodItemId, string FoodName, string Category, double PortionSize, string PortionUnit, double TotalCalories, double TotalProtein, double TotalCarbs, double TotalFats, DateTime LoggedAt, string? Notes);
public record MealGroup(string MealType, List<FoodLogItem> Items, double SubtotalCalories, double SubtotalProtein, double SubtotalCarbs, double SubtotalFats);
public record TodayLogResponse(MealGroup Breakfast, MealGroup Lunch, MealGroup Snacks, MealGroup Dinner, double TotalCalories, double TotalProtein, double TotalCarbs, double TotalFats, double DailyGoal, double Remaining, double WaterConsumedMl);
public record RecentFoodItem(int FoodItemId, string FoodName, string Category, double CaloriesPer100g, int UseCount, DateTime LastUsed, double LastPortionSize, string LastPortionUnit);

public record CreateWaterLogRequest(double AmountMl);
public record WaterLogEntry(int WaterLogId, double AmountMl, DateTime LoggedAt);
public record TodayWaterResponse(double TotalMl, double GoalMl, double Percentage, List<WaterLogEntry> Logs);

public record CreateWeightLogRequest(double WeightKg, string? Notes);
public record WeightLogEntry(int WeightLogId, double WeightKg, DateTime LoggedAt, string? Notes);
public record WeightHistoryResponse(List<WeightLogEntry> Logs, List<WeightCaloriePoint> CorrelationData);
public record WeightCaloriePoint(DateTime Date, double WeightKg, double Calories);

public record CreateGoalRequest(string GoalType, double? TargetWeightKg, DateTime? TargetDate, double DailyCalorieGoal, double DailyProteinGoal, double DailyWaterGoalMl);
public record GoalResponse(int GoalId, string GoalType, double? TargetWeightKg, DateTime? TargetDate, double DailyCalorieGoal, double DailyProteinGoal, double DailyWaterGoalMl, DateTime CreatedAt);

public record WeeklySummaryResponse(double AvgDailyCalories, double AvgProtein, double AvgCarbs, double AvgFats, double AvgWaterMl, string BestDay, string WorstDay, int Streak);
public record MealDistributionResponse(double BreakfastPercent, double LunchPercent, double SnacksPercent, double DinnerPercent);
public record DailyNutritionPoint(DateTime Date, double Calories, double Protein, double Carbs, double Fats, double WaterMl);

public record ClientSummary(int UserId, string Name, string Email, double DailyCalorieGoal, double AvgCalories7Days, DateTime LastLogDate);
public record SendCorrectionRequest(int UserId, string Message, string? Suggestion);
public record CorrectionResponse(int CorrectionId, string DietitianName, string Message, string? Suggestion, DateTime SentAt, bool IsRead);
public record AdminUserItem(int UserId, string Name, string Email, string Role, bool IsActive, DateTime CreatedAt);
public record UpdateRoleRequest(string Role);
