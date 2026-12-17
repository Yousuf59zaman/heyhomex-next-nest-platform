ALTER TABLE "AdPlacement"
ADD COLUMN "deletedAt" TIMESTAMP(3),
ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "AdPlacement_active_deletedAt_createdAt_idx" ON "AdPlacement"("active", "deletedAt", "createdAt");

CREATE TABLE "AdSetting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "cpcValue" DECIMAL(10,5) NOT NULL,
    "cpmValue" DECIMAL(10,5) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdSetting_pkey" PRIMARY KEY ("id")
);
