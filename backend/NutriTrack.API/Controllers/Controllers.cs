using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using NutriTrack.API.Data;
using NutriTrack.API.DTOs;
using NutriTrack.API.Hubs;
using NutriTrack.API.Models;
using NutriTrack.API.Services;

namespace NutriTrack.API.Controllers;

// ── Base ──────────────────────────────────────────────────
[ApiController]
public abstract class BaseController : ControllerBase
{
    protected int UserId => int.Parse(User.FindFirst("userId")!.Value);
}

// ── Auth ──────────────────────────────────────────────────
[ApiController, Route("api/auth")]
public class AuthController(ApplicationDbContext db, IConfiguration config) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Register([FromBody] RegisterRequest req)
    {
        if (await db.Users.AnyAsync(u => u.Email == req.Email))
            return BadRequest(ApiResponse<AuthResponse>.Fail("Email already registered"));

        var user = new User
        {
            Name = req.Name, Email = req.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            DailyCalorieGoal = req.DailyCalorieGoal,
            Gender = req.Gender, WeightKg = req.WeightKg,
            HeightCm = req.HeightCm, Age = req.Age,
            ActivityLevel = req.ActivityLevel ?? "moderate"
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        if (Enum.TryParse<GoalType>(req.GoalType, out var goalType))
        {
            db.UserGoals.Add(new UserGoal { UserId = user.UserId, GoalType = goalType, DailyCalorieGoal = req.DailyCalorieGoal });
            await db.SaveChangesAsync();
        }

        return Ok(ApiResponse<AuthResponse>.Ok(GenerateResponse(user, config), "Registration successful"));
    }

    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Login([FromBody] LoginRequest req)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == req.Email && u.IsActive);
        if (user == null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(ApiResponse<AuthResponse>.Fail("Invalid credentials"));

        return Ok(ApiResponse<AuthResponse>.Ok(GenerateResponse(user, config), "Login successful"));
    }

    private static AuthResponse GenerateResponse(User user, IConfiguration config)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var claims = new[]
        {
            new Claim("userId", user.UserId.ToString()),
            new Claim("name", user.Name),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role.ToString())
        };
        var token = new JwtSecurityToken(
            config["Jwt:Issuer"], config["Jwt:Audience"], claims,
            expires: DateTime.UtcNow.AddDays(1),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return new AuthResponse(new JwtSecurityTokenHandler().WriteToken(token),
            user.Name, user.Email, user.Role.ToString(), user.UserId, user.DailyCalorieGoal);
    }
}

// ── Food ──────────────────────────────────────────────────
[ApiController, Route("api/food"), Authorize]
public class FoodController(ApplicationDbContext db) : ControllerBase
{
    private static FoodSearchResult Map(FoodItem f)
    {
        var opts = JsonSerializer.Deserialize<List<string>>(f.ServingUnitOptions) ?? [];
        return new FoodSearchResult(f.FoodId, f.Name, f.Category, f.CaloriesPer100g, f.ProteinPer100g, f.CarbsPer100g, f.FatsPer100g, f.FiberPer100g, opts);
    }

    [HttpGet("search")]
    public async Task<ActionResult<ApiResponse<List<FoodSearchResult>>>> Search([FromQuery] string q, [FromQuery] int limit = 10)
    {
        var results = await db.FoodItems
            .Where(f => f.IsVerified && f.Name.Contains(q))
            .Take(limit).ToListAsync();
        return Ok(ApiResponse<List<FoodSearchResult>>.Ok(results.Select(Map).ToList()));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<FoodSearchResult>>> GetById(int id)
    {
        var f = await db.FoodItems.FindAsync(id);
        return f == null ? NotFound(ApiResponse<FoodSearchResult>.Fail("Not found")) : Ok(ApiResponse<FoodSearchResult>.Ok(Map(f)));
    }

    [HttpPost, Authorize(Roles = "Admin,Dietitian")]
    public async Task<ActionResult<ApiResponse<FoodSearchResult>>> Create([FromBody] CreateFoodRequest req)
    {
        var food = new FoodItem
        {
            Name = req.Name, Category = req.Category,
            CaloriesPer100g = req.CaloriesPer100g, ProteinPer100g = req.ProteinPer100g,
            CarbsPer100g = req.CarbsPer100g, FatsPer100g = req.FatsPer100g,
            FiberPer100g = req.FiberPer100g,
            ServingUnitOptions = JsonSerializer.Serialize(req.ServingUnitOptions)
        };
        db.FoodItems.Add(food);
        await db.SaveChangesAsync();
        return Ok(ApiResponse<FoodSearchResult>.Ok(Map(food), "Created"));
    }
}

// ── Food Log ──────────────────────────────────────────────
[ApiController, Route("api/food-log"), Authorize]
public class FoodLogController(ApplicationDbContext db, IHubContext<NutritionHub> hub) : BaseController
{
    private static double Calc(double per100g, double portion, PortionUnit unit) =>
        Math.Round(per100g * (unit switch { PortionUnit.Grams => portion, PortionUnit.Unit => 100, PortionUnit.Plate => 250, PortionUnit.Cup => 240, _ => portion }) / 100.0, 1);

    [HttpPost]
    public async Task<ActionResult<ApiResponse<FoodLogItem>>> Create([FromBody] CreateFoodLogRequest req)
    {
        var food = await db.FoodItems.FindAsync(req.FoodItemId);
        if (food == null) return NotFound(ApiResponse<FoodLogItem>.Fail("Food not found"));
        if (!Enum.TryParse<MealType>(req.MealType, out var mealType)) return BadRequest(ApiResponse<FoodLogItem>.Fail("Invalid meal type"));
        if (!Enum.TryParse<PortionUnit>(req.PortionUnit, out var portionUnit)) return BadRequest(ApiResponse<FoodLogItem>.Fail("Invalid portion unit"));

        var log = new FoodLog
        {
            UserId = UserId, FoodItemId = food.FoodId, MealType = mealType,
            PortionSize = req.PortionSize, PortionUnit = portionUnit,
            TotalCalories = Calc(food.CaloriesPer100g, req.PortionSize, portionUnit),
            TotalProtein = Calc(food.ProteinPer100g, req.PortionSize, portionUnit),
            TotalCarbs = Calc(food.CarbsPer100g, req.PortionSize, portionUnit),
            TotalFats = Calc(food.FatsPer100g, req.PortionSize, portionUnit),
            Notes = req.Notes
        };
        db.FoodLogs.Add(log);

        var recent = await db.RecentFoodLogs.FirstOrDefaultAsync(r => r.UserId == UserId && r.FoodItemId == food.FoodId);
        if (recent == null) db.RecentFoodLogs.Add(new RecentFoodLog { UserId = UserId, FoodItemId = food.FoodId });
        else { recent.UseCount++; recent.LastUsed = DateTime.UtcNow; }

        await db.SaveChangesAsync();
        await hub.Clients.Group($"user-{UserId}").SendAsync("DashboardUpdated", new { type = "FoodLog" });

        return Ok(ApiResponse<FoodLogItem>.Ok(new FoodLogItem(log.LogId, food.FoodId, food.Name, food.Category, log.PortionSize, log.PortionUnit.ToString(), log.TotalCalories, log.TotalProtein, log.TotalCarbs, log.TotalFats, log.LoggedAt, log.Notes)));
    }

    [HttpGet("today")]
    public async Task<ActionResult<ApiResponse<TodayLogResponse>>> GetToday()
    {
        var today = DateTime.UtcNow.Date;
        var logs = await db.FoodLogs.Include(f => f.FoodItem)
            .Where(f => f.UserId == UserId && f.LoggedAt >= today && f.LoggedAt < today.AddDays(1))
            .OrderBy(f => f.LoggedAt).ToListAsync();

        var user = await db.Users.FindAsync(UserId);
        var water = await db.WaterLogs.Where(w => w.UserId == UserId && w.LoggedAt >= today && w.LoggedAt < today.AddDays(1)).SumAsync(w => w.AmountMl);

        MealGroup Build(MealType mt)
        {
            var items = logs.Where(l => l.MealType == mt).Select(l => new FoodLogItem(l.LogId, l.FoodItemId, l.FoodItem.Name, l.FoodItem.Category, l.PortionSize, l.PortionUnit.ToString(), l.TotalCalories, l.TotalProtein, l.TotalCarbs, l.TotalFats, l.LoggedAt, l.Notes)).ToList();
            return new MealGroup(mt.ToString(), items, items.Sum(i => i.TotalCalories), items.Sum(i => i.TotalProtein), items.Sum(i => i.TotalCarbs), items.Sum(i => i.TotalFats));
        }

        var b = Build(MealType.Breakfast); var l2 = Build(MealType.Lunch); var s = Build(MealType.Snacks); var d = Build(MealType.Dinner);
        var totalCal = b.SubtotalCalories + l2.SubtotalCalories + s.SubtotalCalories + d.SubtotalCalories;
        var goal = user?.DailyCalorieGoal ?? 2000;

        return Ok(ApiResponse<TodayLogResponse>.Ok(new TodayLogResponse(b, l2, s, d, totalCal, b.SubtotalProtein + l2.SubtotalProtein + s.SubtotalProtein + d.SubtotalProtein, b.SubtotalCarbs + l2.SubtotalCarbs + s.SubtotalCarbs + d.SubtotalCarbs, b.SubtotalFats + l2.SubtotalFats + s.SubtotalFats + d.SubtotalFats, goal, Math.Max(0, goal - totalCal), water)));
    }

    [HttpGet("history")]
    public async Task<ActionResult<ApiResponse<List<DailyNutritionPoint>>>> GetHistory([FromQuery] int days = 7)
    {
        var from = DateTime.UtcNow.Date.AddDays(-days);
        var logs = await db.FoodLogs.Where(f => f.UserId == UserId && f.LoggedAt >= from).ToListAsync();
        var water = await db.WaterLogs.Where(w => w.UserId == UserId && w.LoggedAt >= from).ToListAsync();
        var points = Enumerable.Range(0, days).Select(i =>
        {
            var date = from.AddDays(i);
            var dl = logs.Where(l => l.LoggedAt.Date == date).ToList();
            return new DailyNutritionPoint(date, dl.Sum(l => l.TotalCalories), dl.Sum(l => l.TotalProtein), dl.Sum(l => l.TotalCarbs), dl.Sum(l => l.TotalFats), water.Where(w => w.LoggedAt.Date == date).Sum(w => w.AmountMl));
        }).ToList();
        return Ok(ApiResponse<List<DailyNutritionPoint>>.Ok(points));
    }

    [HttpDelete("{logId:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(int logId)
    {
        var log = await db.FoodLogs.FirstOrDefaultAsync(l => l.LogId == logId && l.UserId == UserId);
        if (log == null) return NotFound(ApiResponse<bool>.Fail("Not found"));
        db.FoodLogs.Remove(log);
        await db.SaveChangesAsync();
        return Ok(ApiResponse<bool>.Ok(true));
    }

    [HttpGet("recent")]
    public async Task<ActionResult<ApiResponse<List<RecentFoodItem>>>> GetRecent()
    {
        var items = await db.RecentFoodLogs.Include(r => r.FoodItem)
            .Where(r => r.UserId == UserId).OrderByDescending(r => r.LastUsed).Take(10)
            .Select(r => new RecentFoodItem(r.FoodItemId, r.FoodItem.Name, r.FoodItem.Category, r.FoodItem.CaloriesPer100g, r.UseCount, r.LastUsed, 100, "Grams"))
            .ToListAsync();
        return Ok(ApiResponse<List<RecentFoodItem>>.Ok(items));
    }
}

// ── Water ─────────────────────────────────────────────────
[ApiController, Route("api/water-log"), Authorize]
public class WaterLogController(ApplicationDbContext db, IHubContext<NutritionHub> hub) : BaseController
{
    [HttpPost]
    public async Task<ActionResult<ApiResponse<WaterLogEntry>>> Log([FromBody] CreateWaterLogRequest req)
    {
        var log = new WaterLog { UserId = UserId, AmountMl = req.AmountMl };
        db.WaterLogs.Add(log);
        await db.SaveChangesAsync();
        await hub.Clients.Group($"user-{UserId}").SendAsync("DashboardUpdated", new { type = "WaterLog" });
        return Ok(ApiResponse<WaterLogEntry>.Ok(new WaterLogEntry(log.WaterLogId, log.AmountMl, log.LoggedAt)));
    }

    [HttpGet("today")]
    public async Task<ActionResult<ApiResponse<TodayWaterResponse>>> GetToday()
    {
        var today = DateTime.UtcNow.Date;
        var user = await db.Users.FindAsync(UserId);
        var logs = await db.WaterLogs.Where(w => w.UserId == UserId && w.LoggedAt >= today && w.LoggedAt < today.AddDays(1))
            .OrderBy(w => w.LoggedAt).Select(w => new WaterLogEntry(w.WaterLogId, w.AmountMl, w.LoggedAt)).ToListAsync();
        var total = logs.Sum(l => l.AmountMl);
        var goal = user?.DailyWaterGoalMl ?? 2500;
        return Ok(ApiResponse<TodayWaterResponse>.Ok(new TodayWaterResponse(total, goal, Math.Round(total / goal * 100, 1), logs)));
    }
}

// ── Weight ────────────────────────────────────────────────
[ApiController, Route("api/weight-log"), Authorize]
public class WeightLogController(ApplicationDbContext db) : BaseController
{
    [HttpPost]
    public async Task<ActionResult<ApiResponse<WeightLogEntry>>> Log([FromBody] CreateWeightLogRequest req)
    {
        var log = new WeightLog { UserId = UserId, WeightKg = req.WeightKg, Notes = req.Notes };
        db.WeightLogs.Add(log);
        var user = await db.Users.FindAsync(UserId);
        if (user != null) user.WeightKg = req.WeightKg;
        await db.SaveChangesAsync();
        return Ok(ApiResponse<WeightLogEntry>.Ok(new WeightLogEntry(log.WeightLogId, log.WeightKg, log.LoggedAt, log.Notes)));
    }

    [HttpGet("history")]
    public async Task<ActionResult<ApiResponse<WeightHistoryResponse>>> GetHistory([FromQuery] int days = 30)
    {
        var from = DateTime.UtcNow.Date.AddDays(-days);
        var logs = await db.WeightLogs.Where(w => w.UserId == UserId && w.LoggedAt >= from).OrderBy(w => w.LoggedAt)
            .Select(w => new WeightLogEntry(w.WeightLogId, w.WeightKg, w.LoggedAt, w.Notes)).ToListAsync();
        var foodLogs = await db.FoodLogs.Where(f => f.UserId == UserId && f.LoggedAt >= from).ToListAsync();
        var correlation = logs.Select(wl => new WeightCaloriePoint(wl.LoggedAt.Date, wl.WeightKg, foodLogs.Where(f => f.LoggedAt.Date == wl.LoggedAt.Date).Sum(f => f.TotalCalories))).ToList();
        return Ok(ApiResponse<WeightHistoryResponse>.Ok(new WeightHistoryResponse(logs, correlation)));
    }
}

// ── Goals ─────────────────────────────────────────────────
[ApiController, Route("api/goals"), Authorize]
public class GoalsController(ApplicationDbContext db) : BaseController
{
    [HttpGet("my")]
    public async Task<ActionResult<ApiResponse<GoalResponse>>> GetMy()
    {
        var g = await db.UserGoals.Where(g => g.UserId == UserId).OrderByDescending(g => g.CreatedAt).FirstOrDefaultAsync();
        return g == null ? NotFound(ApiResponse<GoalResponse>.Fail("No goal")) : Ok(ApiResponse<GoalResponse>.Ok(new GoalResponse(g.GoalId, g.GoalType.ToString(), g.TargetWeightKg, g.TargetDate, g.DailyCalorieGoal, g.DailyProteinGoal, g.DailyWaterGoalMl, g.CreatedAt)));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<GoalResponse>>> Create([FromBody] CreateGoalRequest req)
    {
        if (!Enum.TryParse<GoalType>(req.GoalType, out var goalType)) return BadRequest(ApiResponse<GoalResponse>.Fail("Invalid goal type"));
        var g = new UserGoal { UserId = UserId, GoalType = goalType, TargetWeightKg = req.TargetWeightKg, TargetDate = req.TargetDate, DailyCalorieGoal = req.DailyCalorieGoal, DailyProteinGoal = req.DailyProteinGoal, DailyWaterGoalMl = req.DailyWaterGoalMl };
        db.UserGoals.Add(g);
        await db.SaveChangesAsync();
        return Ok(ApiResponse<GoalResponse>.Ok(new GoalResponse(g.GoalId, g.GoalType.ToString(), g.TargetWeightKg, g.TargetDate, g.DailyCalorieGoal, g.DailyProteinGoal, g.DailyWaterGoalMl, g.CreatedAt)));
    }
}

// ── Analytics ─────────────────────────────────────────────
[ApiController, Route("api/analytics"), Authorize]
public class AnalyticsController(ApplicationDbContext db) : BaseController
{
    [HttpGet("weekly-summary")]
    public async Task<ActionResult<ApiResponse<WeeklySummaryResponse>>> WeeklySummary()
    {
        var from = DateTime.UtcNow.Date.AddDays(-7);
        var logs = await db.FoodLogs.Where(f => f.UserId == UserId && f.LoggedAt >= from).ToListAsync();
        var water = await db.WaterLogs.Where(w => w.UserId == UserId && w.LoggedAt >= from).ToListAsync();

        var dailyCals = Enumerable.Range(0, 7).Select(i => new { Date = from.AddDays(i), Cal = logs.Where(l => l.LoggedAt.Date == from.AddDays(i)).Sum(l => l.TotalCalories) }).Where(d => d.Cal > 0).ToList();
        var avgCal = dailyCals.Any() ? dailyCals.Average(d => d.Cal) : 0;
        var avgProt = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalProtein)) : 0;
        var avgCarbs = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalCarbs)) : 0;
        var avgFats = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalFats)) : 0;
        var avgWater = water.Any() ? water.GroupBy(w => w.LoggedAt.Date).Average(g => g.Sum(w => w.AmountMl)) : 0;

        int streak = 0;
        for (int i = 0; i < 30; i++) { if (logs.Any(l => l.LoggedAt.Date == DateTime.UtcNow.Date.AddDays(-i))) streak++; else break; }

        return Ok(ApiResponse<WeeklySummaryResponse>.Ok(new WeeklySummaryResponse(Math.Round(avgCal, 0), Math.Round(avgProt, 1), Math.Round(avgCarbs, 1), Math.Round(avgFats, 1), Math.Round(avgWater, 0), dailyCals.MinBy(d => d.Cal)?.Date.ToString("ddd, MMM d") ?? "N/A", dailyCals.MaxBy(d => d.Cal)?.Date.ToString("ddd, MMM d") ?? "N/A", streak)));
    }

    [HttpGet("meal-distribution")]
    public async Task<ActionResult<ApiResponse<MealDistributionResponse>>> MealDistribution()
    {
        var from = DateTime.UtcNow.Date.AddDays(-30);
        var logs = await db.FoodLogs.Where(f => f.UserId == UserId && f.LoggedAt >= from).ToListAsync();
        var total = logs.Sum(l => l.TotalCalories);
        if (total == 0) return Ok(ApiResponse<MealDistributionResponse>.Ok(new MealDistributionResponse(25, 35, 10, 30)));
        double Pct(MealType mt) => Math.Round(logs.Where(l => l.MealType == mt).Sum(l => l.TotalCalories) / total * 100, 1);
        return Ok(ApiResponse<MealDistributionResponse>.Ok(new MealDistributionResponse(Pct(MealType.Breakfast), Pct(MealType.Lunch), Pct(MealType.Snacks), Pct(MealType.Dinner))));
    }

    [HttpGet("trend")]
    public async Task<ActionResult<ApiResponse<List<DailyNutritionPoint>>>> Trend([FromQuery] int days = 7)
    {
        var from = DateTime.UtcNow.Date.AddDays(-days);
        var logs = await db.FoodLogs.Where(f => f.UserId == UserId && f.LoggedAt >= from).ToListAsync();
        var water = await db.WaterLogs.Where(w => w.UserId == UserId && w.LoggedAt >= from).ToListAsync();
        var points = Enumerable.Range(0, days).Select(i =>
        {
            var date = from.AddDays(i);
            var dl = logs.Where(l => l.LoggedAt.Date == date).ToList();
            return new DailyNutritionPoint(date, dl.Sum(l => l.TotalCalories), dl.Sum(l => l.TotalProtein), dl.Sum(l => l.TotalCarbs), dl.Sum(l => l.TotalFats), water.Where(w => w.LoggedAt.Date == date).Sum(w => w.AmountMl));
        }).ToList();
        return Ok(ApiResponse<List<DailyNutritionPoint>>.Ok(points));
    }
}

// ── ML ─────────────────────────────────────────────────────
[ApiController, Route("api/ml"), Authorize]
public class MLController(IMLService mlService) : BaseController
{
    [HttpPost("predict-calories")]
public async Task<IActionResult> Predict([FromBody] object request)
{
    var result = await mlService.PredictCaloriesAsync(null!);
    object data = result is not null ? result : new { message = "ML service unavailable" };
    return Ok(ApiResponse<object>.Ok(data));
}

[HttpGet("anomaly-report/{userId:int}")]
public async Task<IActionResult> AnomalyReport(int userId)
{
    var result = await mlService.DetectAnomaliesAsync(userId);
    object data = result is not null ? result : new { anomalies = new List<object>(), riskScore = 0, overallPattern = "ML service unavailable" };
    return Ok(ApiResponse<object>.Ok(data));
}

[HttpGet("suggestions/{userId:int}")]
public async Task<IActionResult> Suggestions(int userId)
{
    var result = await mlService.GetSuggestionsAsync(userId);
    object data = result is not null ? result : new { summary = "ML service unavailable", actionItems = new List<string>() };
    return Ok(ApiResponse<object>.Ok(data));
}
}

// ── Dietitian ─────────────────────────────────────────────
[ApiController, Route("api/dietitian"), Authorize(Roles = "Dietitian,Admin")]
public class DietitianController(ApplicationDbContext db, IHubContext<NutritionHub> hub) : BaseController
{
    [HttpGet("clients")]
    public async Task<ActionResult<ApiResponse<List<ClientSummary>>>> GetClients()
    {
        var from7 = DateTime.UtcNow.Date.AddDays(-7);
        var clients = await db.Users.Where(u => u.Role == UserRole.User && u.IsActive).ToListAsync();
        var result = new List<ClientSummary>();
        foreach (var c in clients)
        {
            var logs = await db.FoodLogs.Where(f => f.UserId == c.UserId && f.LoggedAt >= from7).ToListAsync();
            var avg = logs.Any() ? logs.GroupBy(l => l.LoggedAt.Date).Average(g => g.Sum(l => l.TotalCalories)) : 0;
            result.Add(new ClientSummary(c.UserId, c.Name, c.Email, c.DailyCalorieGoal, Math.Round(avg, 0), logs.MaxBy(l => l.LoggedAt)?.LoggedAt ?? DateTime.MinValue));
        }
        return Ok(ApiResponse<List<ClientSummary>>.Ok(result));
    }

    [HttpPost("correction")]
    public async Task<ActionResult<ApiResponse<CorrectionResponse>>> SendCorrection([FromBody] SendCorrectionRequest req)
    {
        var dietitian = await db.Users.FindAsync(UserId);
        var correction = new DietCorrection { UserId = req.UserId, DietitianId = UserId, Message = req.Message, Suggestion = req.Suggestion };
        db.DietCorrections.Add(correction);
        await db.SaveChangesAsync();
        await hub.Clients.Group($"user-{req.UserId}").SendAsync("DietCorrection", new { message = req.Message, from = dietitian?.Name });
        return Ok(ApiResponse<CorrectionResponse>.Ok(new CorrectionResponse(correction.CorrectionId, dietitian?.Name ?? "Dietitian", correction.Message, correction.Suggestion, correction.SentAt, false)));
    }
}

// ── Admin ─────────────────────────────────────────────────
[ApiController, Route("api/admin"), Authorize(Roles = "Admin")]
public class AdminController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet("users")]
    public async Task<ActionResult<ApiResponse<List<AdminUserItem>>>> GetUsers()
    {
        var users = await db.Users.Select(u => new AdminUserItem(u.UserId, u.Name, u.Email, u.Role.ToString(), u.IsActive, u.CreatedAt)).ToListAsync();
        return Ok(ApiResponse<List<AdminUserItem>>.Ok(users));
    }

    [HttpPut("users/{id:int}/role")]
    public async Task<ActionResult<ApiResponse<bool>>> UpdateRole(int id, [FromBody] UpdateRoleRequest req)
    {
        if (!Enum.TryParse<UserRole>(req.Role, out var role)) return BadRequest(ApiResponse<bool>.Fail("Invalid role"));
        var user = await db.Users.FindAsync(id);
        if (user == null) return NotFound(ApiResponse<bool>.Fail("User not found"));
        user.Role = role;
        await db.SaveChangesAsync();
        return Ok(ApiResponse<bool>.Ok(true));
    }

    [HttpGet("food-items")]
    public async Task<ActionResult<ApiResponse<List<object>>>> GetPendingFoods()
    {
        var foods = await db.FoodItems.Where(f => !f.IsVerified).Select(f => new { f.FoodId, f.Name, f.Category, f.CaloriesPer100g, f.ProteinPer100g }).ToListAsync<object>();
        return Ok(ApiResponse<List<object>>.Ok(foods));
    }

    [HttpPut("food-items/{id:int}/verify")]
    public async Task<ActionResult<ApiResponse<bool>>> VerifyFood(int id)
    {
        var food = await db.FoodItems.FindAsync(id);
        if (food == null) return NotFound(ApiResponse<bool>.Fail("Not found"));
        food.IsVerified = true;
        await db.SaveChangesAsync();
        return Ok(ApiResponse<bool>.Ok(true));
    }
}
