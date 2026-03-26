-- AlterTable
ALTER TABLE "Contact" ADD COLUMN "inferredFirstName" TEXT;
ALTER TABLE "Contact" ADD COLUMN "inferredLastName" TEXT;
ALTER TABLE "Contact" ADD COLUMN "inferredProfileUrl" TEXT;
ALTER TABLE "Contact" ADD COLUMN "inferredTitle" TEXT;
ALTER TABLE "Contact" ADD COLUMN "personalizationConfidence" REAL;
ALTER TABLE "Contact" ADD COLUMN "personalizationSource" TEXT;
ALTER TABLE "Contact" ADD COLUMN "personalizationSummary" TEXT;
