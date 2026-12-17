ALTER TYPE "CmsOptionType" ADD VALUE 'RELIGION';

ALTER TABLE "User"
ADD COLUMN "middleName" TEXT,
ADD COLUMN "countryCode" TEXT,
ADD COLUMN "dateOfBirth" TIMESTAMP(3),
ADD COLUMN "genderId" TEXT,
ADD COLUMN "religionId" TEXT,
ADD COLUMN "nationalityId" TEXT,
ADD COLUMN "vulnerabilityInfo" TEXT,
ADD COLUMN "presentCountryId" TEXT,
ADD COLUMN "presentStreet" TEXT,
ADD COLUMN "presentCity" TEXT,
ADD COLUMN "presentProvince" TEXT,
ADD COLUMN "presentPostalCode" TEXT,
ADD COLUMN "sameAsPresent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "permanentCountryId" TEXT,
ADD COLUMN "permanentStreet" TEXT,
ADD COLUMN "permanentCity" TEXT,
ADD COLUMN "permanentProvince" TEXT,
ADD COLUMN "permanentPostalCode" TEXT,
ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE INDEX "User_deletedAt_status_createdAt_idx" ON "User"("deletedAt", "status", "createdAt");
CREATE INDEX "User_genderId_idx" ON "User"("genderId");
CREATE INDEX "User_religionId_idx" ON "User"("religionId");
CREATE INDEX "User_nationalityId_idx" ON "User"("nationalityId");
CREATE INDEX "User_presentCountryId_idx" ON "User"("presentCountryId");
CREATE INDEX "User_permanentCountryId_idx" ON "User"("permanentCountryId");

ALTER TABLE "User" ADD CONSTRAINT "User_genderId_fkey" FOREIGN KEY ("genderId") REFERENCES "CmsOption"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_religionId_fkey" FOREIGN KEY ("religionId") REFERENCES "CmsOption"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_nationalityId_fkey" FOREIGN KEY ("nationalityId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_presentCountryId_fkey" FOREIGN KEY ("presentCountryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_permanentCountryId_fkey" FOREIGN KEY ("permanentCountryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;
