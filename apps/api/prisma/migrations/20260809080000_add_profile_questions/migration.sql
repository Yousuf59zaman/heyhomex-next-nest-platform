CREATE TABLE "ProfileQuestion" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileQuestion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProfileQuestionAnswer" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "answerText" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileQuestionAnswer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProfileQuestion_active_deletedAt_createdAt_idx" ON "ProfileQuestion"("active", "deletedAt", "createdAt");
CREATE INDEX "ProfileQuestionAnswer_questionId_sortOrder_idx" ON "ProfileQuestionAnswer"("questionId", "sortOrder");
ALTER TABLE "ProfileQuestionAnswer" ADD CONSTRAINT "ProfileQuestionAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "ProfileQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
