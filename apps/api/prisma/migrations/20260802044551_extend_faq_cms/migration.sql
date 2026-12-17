-- AlterTable
ALTER TABLE "Faq" ADD COLUMN     "attachment" TEXT,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "embedUrl" TEXT,
ADD COLUMN     "type" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "FaqCategory" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "parentId" TEXT;

-- CreateIndex
CREATE INDEX "FaqCategory_parentId_active_sortOrder_idx" ON "FaqCategory"("parentId", "active", "sortOrder");

-- AddForeignKey
ALTER TABLE "FaqCategory" ADD CONSTRAINT "FaqCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "FaqCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
