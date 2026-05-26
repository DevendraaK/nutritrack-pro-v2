using Microsoft.EntityFrameworkCore;
using NutriTrack.API.Models;

namespace NutriTrack.API.Data;

public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<FoodItem> FoodItems => Set<FoodItem>();
    public DbSet<FoodLog> FoodLogs => Set<FoodLog>();
    public DbSet<WaterLog> WaterLogs => Set<WaterLog>();
    public DbSet<WeightLog> WeightLogs => Set<WeightLog>();
    public DbSet<UserGoal> UserGoals => Set<UserGoal>();
    public DbSet<RecentFoodLog> RecentFoodLogs => Set<RecentFoodLog>();
    public DbSet<DietCorrection> DietCorrections => Set<DietCorrection>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>().HasIndex(u => u.Email).IsUnique();
        modelBuilder.Entity<FoodItem>().HasIndex(f => f.Name);
        modelBuilder.Entity<RecentFoodLog>().HasIndex(r => new { r.UserId, r.FoodItemId }).IsUnique();

        modelBuilder.Entity<FoodLog>()
            .HasOne(fl => fl.User).WithMany(u => u.FoodLogs)
            .HasForeignKey(fl => fl.UserId).OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<FoodLog>()
            .HasOne(fl => fl.FoodItem).WithMany(fi => fi.FoodLogs)
            .HasForeignKey(fl => fl.FoodItemId).OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<DietCorrection>()
            .HasOne(dc => dc.User).WithMany()
            .HasForeignKey(dc => dc.UserId).OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<DietCorrection>()
            .HasOne(dc => dc.Dietitian).WithMany()
            .HasForeignKey(dc => dc.DietitianId).OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<User>().Property(u => u.Role).HasConversion<string>();
        modelBuilder.Entity<FoodLog>().Property(f => f.MealType).HasConversion<string>();
        modelBuilder.Entity<FoodLog>().Property(f => f.PortionUnit).HasConversion<string>();
        modelBuilder.Entity<UserGoal>().Property(g => g.GoalType).HasConversion<string>();
    }
}
