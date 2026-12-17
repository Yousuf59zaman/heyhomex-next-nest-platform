CREATE TABLE "TrustedBrand" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "photo" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustedBrand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Partner" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "shortDesc" TEXT NOT NULL,
    "logo" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Partner_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReleaseNote" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "versionName" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReleaseNote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TrustedBrand_slug_key" ON "TrustedBrand"("slug");
CREATE INDEX "TrustedBrand_active_deletedAt_createdAt_idx" ON "TrustedBrand"("active", "deletedAt", "createdAt");
CREATE UNIQUE INDEX "Partner_normalizedName_key" ON "Partner"("normalizedName");
CREATE INDEX "Partner_active_deletedAt_createdAt_idx" ON "Partner"("active", "deletedAt", "createdAt");
CREATE UNIQUE INDEX "ReleaseNote_slug_key" ON "ReleaseNote"("slug");
CREATE INDEX "ReleaseNote_active_deletedAt_createdAt_idx" ON "ReleaseNote"("active", "deletedAt", "createdAt");
CREATE INDEX "ReleaseNote_versionName_idx" ON "ReleaseNote"("versionName");
