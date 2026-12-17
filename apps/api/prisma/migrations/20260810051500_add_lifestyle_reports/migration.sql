-- Persist one generated report per user/property/role/day and enforce a
-- server-owned daily generation allowance without relying on browser state.
CREATE TABLE "LifestyleReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "role" "RoleSlug" NOT NULL,
    "reportDate" DATE NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LifestyleReport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LifestyleReportUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "RoleSlug" NOT NULL,
    "reportDate" DATE NOT NULL,
    "reportCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LifestyleReportUsage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LifestyleReport_userId_propertyId_role_reportDate_key" ON "LifestyleReport"("userId", "propertyId", "role", "reportDate");
CREATE INDEX "LifestyleReport_userId_reportDate_idx" ON "LifestyleReport"("userId", "reportDate");
CREATE INDEX "LifestyleReport_propertyId_createdAt_idx" ON "LifestyleReport"("propertyId", "createdAt");
CREATE UNIQUE INDEX "LifestyleReportUsage_userId_role_reportDate_key" ON "LifestyleReportUsage"("userId", "role", "reportDate");
CREATE INDEX "LifestyleReportUsage_reportDate_role_idx" ON "LifestyleReportUsage"("reportDate", "role");

ALTER TABLE "LifestyleReport" ADD CONSTRAINT "LifestyleReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LifestyleReport" ADD CONSTRAINT "LifestyleReport_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LifestyleReportUsage" ADD CONSTRAINT "LifestyleReportUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
