-- Idempotent SQL migration for MonsterASP.NET MySQL (db89745)
-- Matches EF Core migration: 20261225060215_AddKalcerCheck

ALTER TABLE `running_activities` ADD `KalcerCheckCount` int NOT NULL DEFAULT 0;
ALTER TABLE `running_activities` ADD `KalcerScore` int NULL;
ALTER TABLE `running_activities` ADD `KalcerVerdict` varchar(32) NULL;
ALTER TABLE `running_activities` ADD `kalcer_result_json` longtext NULL;

CREATE TABLE IF NOT EXISTS `kalcer_check_logs` (
    `Id` bigint NOT NULL AUTO_INCREMENT,
    `UserId` bigint NOT NULL,
    `ActivityId` bigint NOT NULL,
    `IsValid` tinyint(1) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    PRIMARY KEY (`Id`),
    CONSTRAINT `FK_kalcer_check_logs_running_activities_ActivityId` FOREIGN KEY (`ActivityId`) REFERENCES `running_activities` (`Id`) ON DELETE CASCADE,
    CONSTRAINT `FK_kalcer_check_logs_users_UserId` FOREIGN KEY (`UserId`) REFERENCES `users` (`Id`) ON DELETE CASCADE
);

CREATE INDEX `IX_kalcer_check_logs_ActivityId` ON `kalcer_check_logs` (`ActivityId`);
CREATE INDEX `IX_kalcer_check_logs_UserId_CreatedAt` ON `kalcer_check_logs` (`UserId`, `CreatedAt`);

INSERT IGNORE INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261225060215_AddKalcerCheck', '10.0.16');
