/*
  Warnings:

  - Added the required column `updatedAt` to the `Lead` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Lead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "title" TEXT,
    "organization" TEXT,
    "category" TEXT,
    "region" TEXT,
    "whyFit" TEXT,
    "leadType" TEXT NOT NULL DEFAULT 'person',
    "suggestedSessionId" TEXT,
    "suggestedKeynoteId" TEXT,
    "suggestedAngle" TEXT,
    "suggestedOutreachType" TEXT,
    "isGroupLeader" BOOLEAN NOT NULL DEFAULT false,
    "relevanceScore" INTEGER,
    "email" TEXT,
    "linkedInUrl" TEXT,
    "notes" TEXT,
    "source" TEXT,
    "status" TEXT NOT NULL DEFAULT 'discovered',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Lead_suggestedSessionId_fkey" FOREIGN KEY ("suggestedSessionId") REFERENCES "Session" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lead_suggestedKeynoteId_fkey" FOREIGN KEY ("suggestedKeynoteId") REFERENCES "Keynote" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Lead" ("createdAt", "id", "isGroupLeader", "name", "organization", "source", "status", "suggestedAngle", "suggestedKeynoteId", "suggestedOutreachType", "suggestedSessionId", "whyFit") SELECT "createdAt", "id", "isGroupLeader", "name", "organization", "source", "status", "suggestedAngle", "suggestedKeynoteId", "suggestedOutreachType", "suggestedSessionId", "whyFit" FROM "Lead";
DROP TABLE "Lead";
ALTER TABLE "new_Lead" RENAME TO "Lead";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
