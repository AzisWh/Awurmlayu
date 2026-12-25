using System;
using Microsoft.EntityFrameworkCore.Migrations;
using MySql.EntityFrameworkCore.Metadata;

#nullable disable

namespace Awurun.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddKalcerCheck : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "KalcerCheckCount",
                table: "running_activities",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "KalcerScore",
                table: "running_activities",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "KalcerVerdict",
                table: "running_activities",
                type: "varchar(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "kalcer_result_json",
                table: "running_activities",
                type: "longtext",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "kalcer_check_logs",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySQL:ValueGenerationStrategy", MySQLValueGenerationStrategy.IdentityColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    ActivityId = table.Column<long>(type: "bigint", nullable: false),
                    IsValid = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_kalcer_check_logs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_kalcer_check_logs_running_activities_ActivityId",
                        column: x => x.ActivityId,
                        principalTable: "running_activities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_kalcer_check_logs_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySQL:Charset", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_kalcer_check_logs_ActivityId",
                table: "kalcer_check_logs",
                column: "ActivityId");

            migrationBuilder.CreateIndex(
                name: "IX_kalcer_check_logs_UserId_CreatedAt",
                table: "kalcer_check_logs",
                columns: new[] { "UserId", "CreatedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "kalcer_check_logs");

            migrationBuilder.DropColumn(
                name: "KalcerCheckCount",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "KalcerScore",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "KalcerVerdict",
                table: "running_activities");

            migrationBuilder.DropColumn(
                name: "kalcer_result_json",
                table: "running_activities");
        }
    }
}
