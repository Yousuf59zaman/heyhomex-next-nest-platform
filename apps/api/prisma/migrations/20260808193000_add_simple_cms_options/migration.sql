-- CreateEnum
CREATE TYPE "CmsOptionType" AS ENUM ('GENDER', 'TAG', 'YEAR', 'PROFESSION');

-- CreateTable
CREATE TABLE "CmsOption" (
    "id" TEXT NOT NULL,
    "type" "CmsOptionType" NOT NULL,
    "value" TEXT NOT NULL,
    "normalizedValue" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CmsOption_type_normalizedValue_key" ON "CmsOption"("type", "normalizedValue");

-- CreateIndex
CREATE INDEX "CmsOption_type_active_deletedAt_idx" ON "CmsOption"("type", "active", "deletedAt");

-- CreateIndex
CREATE INDEX "CmsOption_type_createdAt_idx" ON "CmsOption"("type", "createdAt");
