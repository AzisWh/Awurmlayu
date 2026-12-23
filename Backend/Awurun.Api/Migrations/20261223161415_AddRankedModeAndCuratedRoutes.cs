using System;
using Microsoft.EntityFrameworkCore.Migrations;
using MySql.EntityFrameworkCore.Metadata;

#nullable disable

namespace Awurun.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddRankedModeAndCuratedRoutes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "RankedCompleted",
                table: "running_activities",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "RankedTier",
                table: "running_activities",
                type: "varchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "RecommendedRouteId",
                table: "running_activities",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "RouteMatchPercent",
                table: "running_activities",
                type: "double",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RunMode",
                table: "running_activities",
                type: "varchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "XpEarned",
                table: "running_activities",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "recommended_routes",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySQL:ValueGenerationStrategy", MySQLValueGenerationStrategy.IdentityColumn),
                    Slug = table.Column<string>(type: "varchar(120)", maxLength: 120, nullable: false),
                    Name = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false),
                    City = table.Column<string>(type: "varchar(80)", maxLength: 80, nullable: false),
                    Tier = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false),
                    Description = table.Column<string>(type: "varchar(1000)", maxLength: 1000, nullable: false),
                    StartLocationName = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false),
                    StartLat = table.Column<double>(type: "double", nullable: false),
                    StartLng = table.Column<double>(type: "double", nullable: false),
                    DistanceMeters = table.Column<double>(type: "double", nullable: false),
                    EstimatedElevationMeters = table.Column<int>(type: "int", nullable: false),
                    TargetPaceSecPerKm = table.Column<int>(type: "int", nullable: true),
                    XpReward = table.Column<int>(type: "int", nullable: false),
                    route_points = table.Column<string>(type: "longtext", nullable: false),
                    thumbnail_points = table.Column<string>(type: "longtext", nullable: false),
                    IsActive = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_recommended_routes", x => x.Id);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "user_badges",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySQL:ValueGenerationStrategy", MySQLValueGenerationStrategy.IdentityColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    BadgeCode = table.Column<string>(type: "varchar(120)", maxLength: 120, nullable: false),
                    BadgeName = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false),
                    Tier = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: true),
                    EarnedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ActivityId = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_badges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_user_badges_running_activities_ActivityId",
                        column: x => x.ActivityId,
                        principalTable: "running_activities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_user_badges_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "user_ranked_profiles",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySQL:ValueGenerationStrategy", MySQLValueGenerationStrategy.IdentityColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    TotalXp = table.Column<int>(type: "int", nullable: false),
                    CurrentLevel = table.Column<int>(type: "int", nullable: false),
                    CompletedRankedRuns = table.Column<int>(type: "int", nullable: false),
                    CompletedCuratedRoutesCount = table.Column<int>(type: "int", nullable: false),
                    HardRunsCompleted = table.Column<int>(type: "int", nullable: false),
                    PaceWilliUnlocked = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_ranked_profiles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_user_ranked_profiles_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_running_activities_RecommendedRouteId",
                table: "running_activities",
                column: "RecommendedRouteId");

            migrationBuilder.CreateIndex(
                name: "IX_running_activities_UserId_RunMode_RankedCompleted",
                table: "running_activities",
                columns: new[] { "UserId", "RunMode", "RankedCompleted" });

            migrationBuilder.CreateIndex(
                name: "IX_recommended_routes_Slug",
                table: "recommended_routes",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_recommended_routes_Tier_IsActive",
                table: "recommended_routes",
                columns: new[] { "Tier", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_user_badges_ActivityId",
                table: "user_badges",
                column: "ActivityId");

            migrationBuilder.CreateIndex(
                name: "IX_user_badges_UserId_BadgeCode",
                table: "user_badges",
                columns: new[] { "UserId", "BadgeCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_ranked_profiles_TotalXp",
                table: "user_ranked_profiles",
                column: "TotalXp");

            migrationBuilder.CreateIndex(
                name: "IX_user_ranked_profiles_UserId",
                table: "user_ranked_profiles",
                column: "UserId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_running_activities_recommended_routes_RecommendedRouteId",
                table: "running_activities",
                column: "RecommendedRouteId",
                principalTable: "recommended_routes",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_running_activities_recommended_routes_RecommendedRouteId",
                table: "running_activities");

            migrationBuilder.DropTable(
                name: "recommended_routes");

            migrationBuilder.DropTable(
                name: "user_badges");

            migrationBuilder.DropTable(
                name: "user_ranked_profiles");

            migrationBuilder.DropIndex(
                name: "IX_running_activities_RecommendedRouteId",
                table: "running_activities");

            migrationBuilder.DropIndex(
                name: "IX_running_activities_UserId_RunMode_RankedCompleted",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "RankedCompleted",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "RankedTier",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "RecommendedRouteId",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "RouteMatchPercent",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "RunMode",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "XpEarned",
                table: "running_activities");
        }
    }
}
