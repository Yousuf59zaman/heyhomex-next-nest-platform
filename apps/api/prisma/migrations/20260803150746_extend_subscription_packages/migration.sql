-- DropIndex
DROP INDEX "SubscriptionPlan_role_active_idx";

-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN     "availableRoles" "RoleSlug"[],
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "durationDays" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "productType" TEXT NOT NULL DEFAULT 'recurring';

-- CreateIndex
CREATE INDEX "SubscriptionPlan_role_active_deletedAt_idx" ON "SubscriptionPlan"("role", "active", "deletedAt");
