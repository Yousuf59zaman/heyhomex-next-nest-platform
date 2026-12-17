-- CreateEnum
CREATE TYPE "CmsCategoryType" AS ENUM ('EVENT', 'NEWS', 'PORTFOLIO', 'TUTORIAL');

-- CreateTable
CREATE TABLE "CmsCategory" (
    "id" TEXT NOT NULL,
    "type" "CmsCategoryType" NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "parentId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CmsCategory_type_slug_key" ON "CmsCategory"("type", "slug");

-- CreateIndex
CREATE INDEX "CmsCategory_type_active_deletedAt_idx" ON "CmsCategory"("type", "active", "deletedAt");

-- CreateIndex
CREATE INDEX "CmsCategory_type_parentId_idx" ON "CmsCategory"("type", "parentId");

-- AddForeignKey
ALTER TABLE "CmsCategory" ADD CONSTRAINT "CmsCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "CmsCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
