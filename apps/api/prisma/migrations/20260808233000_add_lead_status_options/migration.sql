CREATE TABLE "LeadStatusOption" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadStatusOption_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LeadStatusOption_normalizedName_key" ON "LeadStatusOption"("normalizedName");
CREATE INDEX "LeadStatusOption_active_deletedAt_createdAt_idx" ON "LeadStatusOption"("active", "deletedAt", "createdAt");
