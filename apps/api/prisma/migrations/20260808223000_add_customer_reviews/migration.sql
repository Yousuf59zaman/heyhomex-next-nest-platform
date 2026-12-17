CREATE TABLE "CustomerReview" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "review" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerReview_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CustomerReview_planId_deletedAt_createdAt_idx" ON "CustomerReview"("planId", "deletedAt", "createdAt");
CREATE INDEX "CustomerReview_name_idx" ON "CustomerReview"("name");

ALTER TABLE "CustomerReview" ADD CONSTRAINT "CustomerReview_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
