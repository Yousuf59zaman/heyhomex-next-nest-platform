ALTER TABLE "Video"
ADD COLUMN "address" TEXT,
ADD COLUMN "latitude" DOUBLE PRECISION,
ADD COLUMN "longitude" DOUBLE PRECISION,
ADD COLUMN "deletedAt" TIMESTAMP(3);

DROP INDEX "Video_published_createdAt_idx";
CREATE INDEX "Video_published_deletedAt_createdAt_idx" ON "Video"("published", "deletedAt", "createdAt");

CREATE TABLE "VideoTag" (
    "id" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VideoTag_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VideoCategoryAssignment" (
    "id" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VideoCategoryAssignment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VideoTag_videoId_tagId_key" ON "VideoTag"("videoId", "tagId");
CREATE INDEX "VideoTag_tagId_createdAt_idx" ON "VideoTag"("tagId", "createdAt");
CREATE UNIQUE INDEX "VideoCategoryAssignment_videoId_categoryId_key" ON "VideoCategoryAssignment"("videoId", "categoryId");
CREATE INDEX "VideoCategoryAssignment_categoryId_createdAt_idx" ON "VideoCategoryAssignment"("categoryId", "createdAt");

ALTER TABLE "VideoTag" ADD CONSTRAINT "VideoTag_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VideoTag" ADD CONSTRAINT "VideoTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "CmsOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VideoCategoryAssignment" ADD CONSTRAINT "VideoCategoryAssignment_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VideoCategoryAssignment" ADD CONSTRAINT "VideoCategoryAssignment_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "VideoCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
