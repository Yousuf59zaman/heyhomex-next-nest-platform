CREATE TABLE "QuestionBank" (
    "id" TEXT NOT NULL,
    "questionGroupId" TEXT NOT NULL,
    "questionText" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionBank_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuestionBankAnswer" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "answerText" TEXT NOT NULL,
    "userTypeId" INTEGER,
    "minimumAmount" DECIMAL(14,2),
    "maximumAmount" DECIMAL(14,2),
    "area" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionBankAnswer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuestionBankOrder" (
    "id" TEXT NOT NULL,
    "questionBankId" TEXT NOT NULL,
    "showOrder" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionBankOrder_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "QuestionBank_questionGroupId_active_deletedAt_createdAt_idx" ON "QuestionBank"("questionGroupId", "active", "deletedAt", "createdAt");
CREATE INDEX "QuestionBank_active_deletedAt_createdAt_idx" ON "QuestionBank"("active", "deletedAt", "createdAt");
CREATE INDEX "QuestionBankAnswer_questionId_sortOrder_idx" ON "QuestionBankAnswer"("questionId", "sortOrder");
CREATE INDEX "QuestionBankAnswer_userTypeId_idx" ON "QuestionBankAnswer"("userTypeId");
CREATE UNIQUE INDEX "QuestionBankOrder_questionBankId_key" ON "QuestionBankOrder"("questionBankId");
CREATE INDEX "QuestionBankOrder_showOrder_idx" ON "QuestionBankOrder"("showOrder");
CREATE INDEX "QuestionBankOrder_active_showOrder_idx" ON "QuestionBankOrder"("active", "showOrder");

ALTER TABLE "QuestionBank" ADD CONSTRAINT "QuestionBank_questionGroupId_fkey" FOREIGN KEY ("questionGroupId") REFERENCES "QuestionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuestionBankAnswer" ADD CONSTRAINT "QuestionBankAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuestionBank"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionBankOrder" ADD CONSTRAINT "QuestionBankOrder_questionBankId_fkey" FOREIGN KEY ("questionBankId") REFERENCES "QuestionBank"("id") ON DELETE CASCADE ON UPDATE CASCADE;
