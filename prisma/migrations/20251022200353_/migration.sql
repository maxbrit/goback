/*
  Warnings:

  - A unique constraint covering the columns `[publicationId,title]` on the table `Issue` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[title]` on the table `Publication` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "IssueStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "Issue" ADD COLUMN     "status" "IssueStatus" NOT NULL DEFAULT 'DRAFT';

-- CreateIndex
CREATE UNIQUE INDEX "Issue_publicationId_title_key" ON "Issue"("publicationId", "title");

-- CreateIndex
CREATE UNIQUE INDEX "Publication_title_key" ON "Publication"("title");
