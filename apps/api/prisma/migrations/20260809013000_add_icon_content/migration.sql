CREATE TABLE "SiteFeature" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteFeature_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SocialLink" (
    "id" TEXT NOT NULL,
    "socialTitle" TEXT NOT NULL,
    "normalizedTitle" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "hierarchy" INTEGER NOT NULL,
    "icon" TEXT NOT NULL,
    "display" INTEGER NOT NULL,
    "color" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SiteFeature_normalizedName_key" ON "SiteFeature"("normalizedName");
CREATE INDEX "SiteFeature_active_deletedAt_createdAt_idx" ON "SiteFeature"("active", "deletedAt", "createdAt");
CREATE INDEX "SocialLink_active_deletedAt_hierarchy_idx" ON "SocialLink"("active", "deletedAt", "hierarchy");
CREATE INDEX "SocialLink_normalizedTitle_idx" ON "SocialLink"("normalizedTitle");
