CREATE TABLE "SeoMeta" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "ogTitle" TEXT NOT NULL,
    "ogDescription" TEXT NOT NULL,
    "ogImage" TEXT NOT NULL,
    "ogImageAlt" TEXT NOT NULL,
    "ogUrl" TEXT NOT NULL,
    "ogType" TEXT NOT NULL,
    "ogLocale" TEXT NOT NULL,
    "twitterCard" TEXT NOT NULL,
    "twitterTitle" TEXT NOT NULL,
    "twitterSite" TEXT NOT NULL,
    "twitterDescription" TEXT NOT NULL,
    "twitterImage" TEXT NOT NULL,
    "twitterImageAlt" TEXT NOT NULL,
    "twitterCreator" TEXT NOT NULL,
    "keywords" TEXT NOT NULL,
    "robots" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,
    "canonical" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeoMeta_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SeoMeta_slug_key" ON "SeoMeta"("slug");
CREATE INDEX "SeoMeta_active_deletedAt_createdAt_idx" ON "SeoMeta"("active", "deletedAt", "createdAt");
