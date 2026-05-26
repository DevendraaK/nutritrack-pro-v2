using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace NutriTrack.API.Models;

public enum UserRole { User, Dietitian, Admin }
public enum MealType { Breakfast, Lunch, Snacks, Dinner }
public enum PortionUnit { Grams, Unit, Plate, Cup }
public enum GoalType { WeightLoss, WeightGain, Maintain }
public enum DietPlanStatus { Active, Completed, Paused }

public class User
{
    [Key] public int UserId { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string Email { get; set; } = string.Empty;
    [Required] public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.User;
    public double DailyCalorieGoal { get; set; } = 2000;
    public double DailyWaterGoalMl { get; set; } = 2500;
    public double? WeightKg { get; set; }
    public double? HeightCm { get; set; }
    public int? Age { get; set; }
    [MaxLength(10)] public string? Gender { get; set; }
    [MaxLength(20)] public string ActivityLevel { get; set; } = "moderate";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsActive { get; set; } = true;
    public ICollection<FoodLog> FoodLogs { get; set; } = [];
    public ICollection<WaterLog> WaterLogs { get; set; } = [];
    public ICollection<WeightLog> WeightLogs { get; set; } = [];
    public ICollection<UserGoal> Goals { get; set; } = [];
    public ICollection<RecentFoodLog> RecentFoodLogs { get; set; } = [];
}

public class FoodItem
{
    [Key] public int FoodId { get; set; }
    [Required, MaxLength(200)] public string Name { get; set; } = string.Empty;
    [MaxLength(100)] public string Category { get; set; } = string.Empty;
    public double CaloriesPer100g { get; set; }
    public double ProteinPer100g { get; set; }
    public double CarbsPer100g { get; set; }
    public double FatsPer100g { get; set; }
    public double FiberPer100g { get; set; }
    public string ServingUnitOptions { get; set; } = "[]";
    public bool IsVerified { get; set; } = false;
    public int? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [ForeignKey("CreatedBy")] public User? Creator { get; set; }
    public ICollection<FoodLog> FoodLogs { get; set; } = [];
}

public class FoodLog
{
    [Key] public int LogId { get; set; }
    public int UserId { get; set; }
    public int FoodItemId { get; set; }
    public MealType MealType { get; set; }
    public double PortionSize { get; set; }
    public PortionUnit PortionUnit { get; set; } = PortionUnit.Grams;
    public double TotalCalories { get; set; }
    public double TotalProtein { get; set; }
    public double TotalCarbs { get; set; }
    public double TotalFats { get; set; }
    public DateTime LoggedAt { get; set; } = DateTime.UtcNow;
    [MaxLength(500)] public string? Notes { get; set; }
    [ForeignKey("UserId")] public User User { get; set; } = null!;
    [ForeignKey("FoodItemId")] public FoodItem FoodItem { get; set; } = null!;
}

public class WaterLog
{
    [Key] public int WaterLogId { get; set; }
    public int UserId { get; set; }
    public double AmountMl { get; set; }
    public DateTime LoggedAt { get; set; } = DateTime.UtcNow;
    [ForeignKey("UserId")] public User User { get; set; } = null!;
}

public class WeightLog
{
    [Key] public int WeightLogId { get; set; }
    public int UserId { get; set; }
    public double WeightKg { get; set; }
    public DateTime LoggedAt { get; set; } = DateTime.UtcNow;
    [MaxLength(500)] public string? Notes { get; set; }
    [ForeignKey("UserId")] public User User { get; set; } = null!;
}

public class UserGoal
{
    [Key] public int GoalId { get; set; }
    public int UserId { get; set; }
    public GoalType GoalType { get; set; }
    public double? TargetWeightKg { get; set; }
    public DateTime? TargetDate { get; set; }
    public double DailyCalorieGoal { get; set; } = 2000;
    public double DailyProteinGoal { get; set; } = 50;
    public double DailyWaterGoalMl { get; set; } = 2500;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [ForeignKey("UserId")] public User User { get; set; } = null!;
}

public class RecentFoodLog
{
    [Key] public int RecentId { get; set; }
    public int UserId { get; set; }
    public int FoodItemId { get; set; }
    public int UseCount { get; set; } = 1;
    public DateTime LastUsed { get; set; } = DateTime.UtcNow;
    [ForeignKey("UserId")] public User User { get; set; } = null!;
    [ForeignKey("FoodItemId")] public FoodItem FoodItem { get; set; } = null!;
}

public class DietCorrection
{
    [Key] public int CorrectionId { get; set; }
    public int UserId { get; set; }
    public int DietitianId { get; set; }
    [Required, MaxLength(1000)] public string Message { get; set; } = string.Empty;
    [MaxLength(2000)] public string? Suggestion { get; set; }
    public DateTime SentAt { get; set; } = DateTime.UtcNow;
    public bool IsRead { get; set; } = false;
    [ForeignKey("UserId")] public User User { get; set; } = null!;
    [ForeignKey("DietitianId")] public User Dietitian { get; set; } = null!;
}
