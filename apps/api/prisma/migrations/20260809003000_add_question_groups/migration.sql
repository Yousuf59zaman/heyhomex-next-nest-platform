CREATE TABLE "QuestionGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionGroup_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "QuestionGroup_normalizedName_key" ON "QuestionGroup"("normalizedName");
CREATE INDEX "QuestionGroup_active_deletedAt_createdAt_idx" ON "QuestionGroup"("active", "deletedAt", "createdAt");
