using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using NutriTrack.API.Data;
using NutriTrack.API.Hubs;
using NutriTrack.API.Models;

namespace NutriTrack.API.BackgroundServices;

public class WaterReminderService(
    IServiceScopeFactory scopeFactory,
    IHubContext<NutritionHub> hub,
    ILogger<WaterReminderService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            await CheckAndRemind();
            await Task.Delay(TimeSpan.FromMinutes(30), ct);
        }
    }

    private async Task CheckAndRemind()
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var users = await db.Users.Where(u => u.IsActive && u.Role == UserRole.User).Select(u => u.UserId).ToListAsync();
        var twoHoursAgo = DateTime.UtcNow.AddHours(-2);

        foreach (var uid in users)
        {
            var last = await db.WaterLogs.Where(w => w.UserId == uid).OrderByDescending(w => w.LoggedAt).Select(w => (DateTime?)w.LoggedAt).FirstOrDefaultAsync();
            if (last == null || last < twoHoursAgo)
            {
                try
                {
                    await hub.Clients.Group($"user-{uid}").SendAsync("WaterReminder", new { message = "Time to hydrate! You haven't logged water in 2+ hours.", timestamp = DateTime.UtcNow });
                    logger.LogInformation("Water reminder sent to user {UserId}", uid);
                }
                catch (Exception ex) { logger.LogError(ex, "Failed to send reminder to {UserId}", uid); }
            }
        }
    }
}
