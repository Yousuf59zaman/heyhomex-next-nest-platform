CREATE TYPE "CmsContentType" AS ENUM ('EVENT', 'NEWS', 'PORTFOLIO', 'TUTORIAL');

CREATE TABLE "CmsContent" (
    "id" TEXT NOT NULL,
    "type" "CmsContentType" NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "photo" TEXT,
    "thumbnailImage" TEXT,
    "description" TEXT,
    "body" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "isExternal" BOOLEAN NOT NULL DEFAULT false,
    "externalUrl" TEXT,
    "onHeadline" BOOLEAN NOT NULL DEFAULT false,
    "seoEnabled" BOOLEAN NOT NULL DEFAULT false,
    "seo" JSONB,
    "clientName" TEXT,
    "projectUrl" TEXT,
    "completionDate" TIMESTAMP(3),
    "technologies" TEXT,
    "coverPhoto" TEXT,
    "embedCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsContent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CmsEventDetail" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "yearId" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsEventDetail_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CmsContent_type_slug_key" ON "CmsContent"("type", "slug");
CREATE INDEX "CmsContent_type_active_deletedAt_createdAt_idx" ON "CmsContent"("type", "active", "deletedAt", "createdAt");
CREATE INDEX "CmsContent_categoryId_createdAt_idx" ON "CmsContent"("categoryId", "createdAt");
CREATE INDEX "CmsEventDetail_contentId_startDate_idx" ON "CmsEventDetail"("contentId", "startDate");
CREATE INDEX "CmsEventDetail_yearId_startDate_idx" ON "CmsEventDetail"("yearId", "startDate");

ALTER TABLE "CmsContent" ADD CONSTRAINT "CmsContent_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CmsCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CmsEventDetail" ADD CONSTRAINT "CmsEventDetail_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "CmsContent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CmsEventDetail" ADD CONSTRAINT "CmsEventDetail_yearId_fkey" FOREIGN KEY ("yearId") REFERENCES "CmsOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
