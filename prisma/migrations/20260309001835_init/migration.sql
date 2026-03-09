-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "organization" TEXT,
    "title" TEXT,
    "university" TEXT,
    "linkedInUrl" TEXT,
    "pastAttendee" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "outreachType" TEXT NOT NULL DEFAULT 'individual',
    "status" TEXT NOT NULL DEFAULT 'not_contacted',
    "subjectLine" TEXT,
    "emailBody" TEXT,
    "linkedInMessage" TEXT,
    "signature" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
