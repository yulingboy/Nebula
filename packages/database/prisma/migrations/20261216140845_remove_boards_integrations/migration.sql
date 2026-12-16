/*
  Warnings:

  - You are about to drop the column `defaultBoardId` on the `user_preferences` table. All the data in the column will be lost.
  - You are about to drop the `board_group_access` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `board_layouts` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `boards` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `integration_credentials` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `integration_group_access` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `integrations` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `widget_instances` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "board_group_access" DROP CONSTRAINT "board_group_access_boardId_fkey";

-- DropForeignKey
ALTER TABLE "board_group_access" DROP CONSTRAINT "board_group_access_groupId_fkey";

-- DropForeignKey
ALTER TABLE "board_layouts" DROP CONSTRAINT "board_layouts_boardId_fkey";

-- DropForeignKey
ALTER TABLE "boards" DROP CONSTRAINT "boards_ownerId_fkey";

-- DropForeignKey
ALTER TABLE "integration_credentials" DROP CONSTRAINT "integration_credentials_integrationId_fkey";

-- DropForeignKey
ALTER TABLE "integration_group_access" DROP CONSTRAINT "integration_group_access_groupId_fkey";

-- DropForeignKey
ALTER TABLE "integration_group_access" DROP CONSTRAINT "integration_group_access_integrationId_fkey";

-- DropForeignKey
ALTER TABLE "widget_instances" DROP CONSTRAINT "widget_instances_appId_fkey";

-- DropForeignKey
ALTER TABLE "widget_instances" DROP CONSTRAINT "widget_instances_boardId_fkey";

-- DropForeignKey
ALTER TABLE "widget_instances" DROP CONSTRAINT "widget_instances_integrationId_fkey";

-- AlterTable
ALTER TABLE "user_preferences" DROP COLUMN "defaultBoardId";

-- DropTable
DROP TABLE "board_group_access";

-- DropTable
DROP TABLE "board_layouts";

-- DropTable
DROP TABLE "boards";

-- DropTable
DROP TABLE "integration_credentials";

-- DropTable
DROP TABLE "integration_group_access";

-- DropTable
DROP TABLE "integrations";

-- DropTable
DROP TABLE "widget_instances";

-- DropEnum
DROP TYPE "BoardAccessLevel";

-- DropEnum
DROP TYPE "BoardVisibility";

-- DropEnum
DROP TYPE "IntegrationAccessLevel";

-- These permissions only belonged to the removed board, widget and integration features.
DELETE FROM "group_permissions"
WHERE "permission" IN (
  'board:list',
  'board:create',
  'board:manage-all',
  'widget:use',
  'widget:manage',
  'integration:list',
  'integration:create',
  'integration:manage-all',
  'integration:execute'
);
