using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using NutriTrack.API.Data;
using NutriTrack.API.DTOs;

namespace NutriTrack.API.Services;

// ── DTOs for Python ML Service ─────────────────────────────
public record PyFoodItem(string Name, double PortionGrams, double? CaloriesPer100g = null, double? ProteinPer100g = null, double? CarbsPer100g = null, double? FatsPer100g = null);
public record PyCaloriePredictRequest(List<PyFoodItem> Foods, double? UserWeightKg = null, double? UserHeightCm = null, int? UserAge = null, string ActivityLevel = "moderate");
public record PyMacroBreakdown(double ProteinG, double CarbsG, double FatsG, double FiberG);
public record PyCaloriePredictResponse(double PredictedCalories, double ConfidenceScore, PyMacroBreakdown MacroBreakdown, double? Bmr, double? Tdee, double? CalorieDeficitSurplus);

public record PyDailyLog(string Date, double TotalCalories, double TotalProtein, double TotalCarbs, double TotalFats, double WaterMl, int MealCount);
public record PyAnomalyRequest(int UserId, List<PyDailyLog> DailyLogs, double CalorieGoal, double WaterGoalMl);
public record PyAnomalyItem(string Date, string AnomalyType, string Severity, string Message, double? DeviationPercent);
public record PyAnomalyResponse(int UserId, List<PyAnomalyItem> Anomalies, double RiskScore, string OverallPattern);

public record PyUserPattern(double AvgDailyCalories, double AvgProtein, double AvgCarbs, double AvgFats, double AvgWaterMl, double CalorieGoal, double ProteinGoal, double WaterGoalMl, string GoalType, int DaysData);
public record PySuggestionRequest(int UserId, PyUserPattern Pattern, double? RecentWeightKg = null, double? TargetWeightKg = null);
public record PyActionItem(string Action, string Priority, string Category);
public record PySuggestionResponse(int UserId, string Summary, double CurrentAvgCalories, double TargetCalories, double CalorieAdjustment, List<PyActionItem> ActionItems, Dictionary<string, object> MacroSuggestions, double? PredictedWeightChangeKg, int? WeeksToGoal);

// ── ML Service ─────────────────────────────────────────────
public interface IMLService
{
    Task<PyCaloriePredictResponse?> PredictCaloriesAsync(PyCaloriePredictRequest request);
    Task<PyAnomalyResponse?> DetectAnomaliesAsync(int userId);
    Task<PySuggestionResponse?> GetSuggestionsAsync(int userId);
}

public class MLService(HttpClient httpClient, ApplicationDbContext db, IConfiguration config) : IMLService
{
    private readonly string _mlBaseUrl = config["MLService:BaseUrl"] ?? "http://localhost:8000";
    private static readonly JsonSerializerOptions _jsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower };

    private async Task<T?> PostAsync<T>(string path, object body)
    {
        try
        {
            var json = JsonSerializer.Serialize(body, _jsonOpts);
            var content = new StringContent(json, Encoding.UTF8, "application/json");
            var response = await httpClient.PostAsync($"{_mlBaseUrl}{path}", content);
            if (!response.IsSuccessStatusCode) return default;
            var responseJson = await response.Content.ReadAsStringAsync();
            return JsonSerializer.Deserialize<T>(responseJson, _jsonOpts);
        }
        catch
        {
            return default; // Graceful fallback if Python service is down
        }
    }

    public Task<PyCaloriePredictResponse?> PredictCaloriesAsync(PyCaloriePredictRequest request)
        => PostAsync<PyCaloriePredictResponse>("/api/predict/calories", request);

    public async Task<PyAnomalyResponse?> DetectAnomaliesAsync(int userId)
    {
        var from = DateTime.UtcNow.Date.AddDays(-14);
        var logs = await db.FoodLogs
            .Where(f => f.UserId == userId && f.LoggedAt >= from)
            .ToListAsync();

        var water = await db.WaterLogs
            .Where(w => w.UserId == userId && w.LoggedAt >= from)
            .ToListAsync();

        var user = await db.Users.FindAsync(userId);
        if (user == null) return null;

        var dailyLogs = Enumerable.Range(0, 14).Select(i =>
        {
            var date = from.AddDays(i);
            var dayLogs = logs.Where(l => l.LoggedAt.Date == date).ToList();
            var dayWater = water.Where(w => w.LoggedAt.Date == date).Sum(w => w.AmountMl);
            return new PyDailyLog(
                date.ToString("yyyy-MM-dd"),
                dayLogs.Sum(l => l.TotalCalories),
                dayLogs.Sum(l => l.TotalProtein),
                dayLogs.Sum(l => l.TotalCarbs),
                dayLogs.Sum(l => l.TotalFats),
                dayWater,
                dayLogs.Select(l => l.MealType).Distinct().Count()
            );
        }).ToList();

        var request = new PyAnomalyRequest(userId, dailyLogs, user.DailyCalorieGoal, user.DailyWaterGoalMl);
        return await PostAsync<PyAnomalyResponse>("/api/anomaly/detect", request);
    }

    public async Task<PySuggestionResponse?> GetSuggestionsAsync(int userId)
    {
        var from = DateTime.UtcNow.Date.AddDays(-7);
        var logs = await db.FoodLogs.Where(f => f.UserId == userId && f.LoggedAt >= from).ToListAsync();
        var water = await db.WaterLogs.Where(w => w.UserId == userId && w.LoggedAt >= from).ToListAsync();
        var user = await db.Users.FindAsync(userId);
        var goal = await db.UserGoals.Where(g => g.UserId == userId).OrderByDescending(g => g.CreatedAt).FirstOrDefaultAsync();

        if (user == null) return null;

        var avgCal = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalCalories)) : 0;
        var avgProt = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalProtein)) : 0;
        var avgCarbs = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalCarbs)) : 0;
        var avgFats = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalFats)) : 0;
        var avgWater = water.Any() ? water.GroupBy(w => w.LoggedAt.Date).Average(g => g.Sum(w => w.AmountMl)) : 0;

        var pattern = new PyUserPattern(avgCal, avgProt, avgCarbs, avgFats, avgWater,
            goal?.DailyCalorieGoal ?? user.DailyCalorieGoal,
            goal?.DailyProteinGoal ?? 50,
            goal?.DailyWaterGoalMl ?? user.DailyWaterGoalMl,
            goal?.GoalType.ToString() ?? "Maintain",
            7);

        var request = new PySuggestionRequest(userId, pattern, user.WeightKg, goal?.TargetWeightKg);
        return await PostAsync<PySuggestionResponse>("/api/suggestions/personalized", request);
    }
}
