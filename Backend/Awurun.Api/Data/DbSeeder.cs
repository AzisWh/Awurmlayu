using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        var community = await db.Communities
            .FirstOrDefaultAsync(c => c.Name == "Awurawurun Demo Community", cancellationToken);

        if (community is null)
        {
            community = new Community
            {
                Name = "Awurawurun Demo Community",
                Description = "Default seeded running community for testing Owner, Admin, and Member roles.",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            db.Communities.Add(community);
            await db.SaveChangesAsync(cancellationToken);
        }

        var demoAccounts = new (string Name, string Email, string Password, UserRole UserRole, CommunityRole CommunityRole)[]
        {
            ("Demo Owner", "owner@awurawurun.test", "OwnerPassword123!", UserRole.Owner, CommunityRole.Owner),
            ("Demo Admin", "admin@awurawurun.test", "AdminPassword123!", UserRole.Admin, CommunityRole.Admin),
            ("Demo Member", "member@awurawurun.test", "MemberPassword123!", UserRole.Member, CommunityRole.Member),
        };

        foreach (var (name, email, password, userRole, communityRole) in demoAccounts)
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
            if (user is null)
            {
                user = new User
                {
                    Name = name,
                    Email = email,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
                    Role = userRole,
                    EmailVerifiedAt = DateTime.UtcNow,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };
                db.Users.Add(user);
                await db.SaveChangesAsync(cancellationToken);
            }

            var membership = await db.CommunityMemberships
                .FirstOrDefaultAsync(m => m.CommunityId == community.Id && m.UserId == user.Id, cancellationToken);

            if (membership is null)
            {
                db.CommunityMemberships.Add(new CommunityMembership
                {
                    CommunityId = community.Id,
                    UserId = user.Id,
                    Role = communityRole,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });
                await db.SaveChangesAsync(cancellationToken);
            }
        }
    }
}
