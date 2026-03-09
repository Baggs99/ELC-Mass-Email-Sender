/*
  Warnings:

  - You are about to drop the column `emailBody` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `linkedInMessage` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `outreachType` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `pastAttendee` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `signature` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `status` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `subjectLine` on the `Contact` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "EventMetadata" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conferenceName" TEXT NOT NULL,
    "conferenceDate" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "registrationLink" TEXT,
    "generalDescription" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "manager1" TEXT,
    "manager2" TEXT
);

-- CreateTable
CREATE TABLE "Keynote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "speakerName" TEXT NOT NULL,
    "title" TEXT,
    "organization" TEXT,
    "description" TEXT
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ContactTag" (
    "contactId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    PRIMARY KEY ("contactId", "tagId"),
    CONSTRAINT "ContactTag_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ContactTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contactId" TEXT NOT NULL,
    "messageType" TEXT NOT NULL,
    "templateType" TEXT,
    "subject" TEXT,
    "body" TEXT,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" DATETIME,
    CONSTRAINT "Message_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "organization" TEXT,
    "whyFit" TEXT,
    "suggestedOutreachType" TEXT,
    "suggestedSessionId" TEXT,
    "suggestedKeynoteId" TEXT,
    "suggestedAngle" TEXT,
    "isGroupLeader" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'suggested',
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Lead_suggestedSessionId_fkey" FOREIGN KEY ("suggestedSessionId") REFERENCES "Session" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lead_suggestedKeynoteId_fkey" FOREIGN KEY ("suggestedKeynoteId") REFERENCES "Keynote" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeadTag" (
    "leadId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    PRIMARY KEY ("leadId", "tagId"),
    CONSTRAINT "LeadTag_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeadTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT,
    "email" TEXT NOT NULL,
    "title" TEXT,
    "organization" TEXT,
    "university" TEXT,
    "department" TEXT,
    "linkedInUrl" TEXT,
    "contactType" TEXT,
    "region" TEXT,
    "notes" TEXT,
    "source" TEXT,
    "outreachStatus" TEXT NOT NULL DEFAULT 'not_contacted',
    "relevantSessionId" TEXT,
    "relevantKeynoteId" TEXT,
    "personalizedAngle" TEXT,
    "isGroupLeader" BOOLEAN NOT NULL DEFAULT false,
    "replied" BOOLEAN NOT NULL DEFAULT false,
    "registered" BOOLEAN NOT NULL DEFAULT false,
    "lastContactedAt" DATETIME,
    "responseNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Contact_relevantSessionId_fkey" FOREIGN KEY ("relevantSessionId") REFERENCES "Session" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Contact_relevantKeynoteId_fkey" FOREIGN KEY ("relevantKeynoteId") REFERENCES "Keynote" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Contact" ("createdAt", "email", "firstName", "id", "lastName", "linkedInUrl", "notes", "organization", "title", "university", "updatedAt") SELECT "createdAt", "email", "firstName", "id", "lastName", "linkedInUrl", "notes", "organization", "title", "university", "updatedAt" FROM "Contact";
DROP TABLE "Contact";
ALTER TABLE "new_Contact" RENAME TO "Contact";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");
