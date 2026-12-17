ALTER TABLE "Advertisement"
ADD COLUMN "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN "mediaType" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "chargeForImpression" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "chargeForClick" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "deletedAt" TIMESTAMP(3);

DROP INDEX "Advertisement_advertiserId_status_idx";
CREATE INDEX "Advertisement_advertiserId_deletedAt_status_idx"
ON "Advertisement"("advertiserId", "deletedAt", "status");

CREATE TABLE "AdvertisementPlacement" (
  "id" TEXT NOT NULL,
  "advertisementId" TEXT NOT NULL,
  "placementId" TEXT NOT NULL,
  "displayOrder" INTEGER NOT NULL DEFAULT 1,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdvertisementPlacement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdvertisementVideo" (
  "id" TEXT NOT NULL,
  "advertisementId" TEXT NOT NULL,
  "videoId" TEXT NOT NULL,
  "displayTime" INTEGER NOT NULL DEFAULT 10,
  "displayOrder" INTEGER NOT NULL DEFAULT 1,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdvertisementVideo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdvertisementLedger" (
  "id" TEXT NOT NULL,
  "advertisementId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "amount" DECIMAL(12,5) NOT NULL,
  "providerReference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdvertisementLedger_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdvertisementPlacement_advertisementId_placementId_key"
ON "AdvertisementPlacement"("advertisementId", "placementId");
CREATE INDEX "AdvertisementPlacement_placementId_active_displayOrder_idx"
ON "AdvertisementPlacement"("placementId", "active", "displayOrder");
CREATE UNIQUE INDEX "AdvertisementVideo_advertisementId_videoId_key"
ON "AdvertisementVideo"("advertisementId", "videoId");
CREATE INDEX "AdvertisementVideo_videoId_active_displayOrder_idx"
ON "AdvertisementVideo"("videoId", "active", "displayOrder");
CREATE INDEX "AdvertisementLedger_advertisementId_createdAt_idx"
ON "AdvertisementLedger"("advertisementId", "createdAt");
CREATE INDEX "AdvertisementLedger_advertisementId_type_action_idx"
ON "AdvertisementLedger"("advertisementId", "type", "action");

ALTER TABLE "AdvertisementPlacement"
ADD CONSTRAINT "AdvertisementPlacement_advertisementId_fkey"
FOREIGN KEY ("advertisementId") REFERENCES "Advertisement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvertisementPlacement"
ADD CONSTRAINT "AdvertisementPlacement_placementId_fkey"
FOREIGN KEY ("placementId") REFERENCES "AdPlacement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvertisementVideo"
ADD CONSTRAINT "AdvertisementVideo_advertisementId_fkey"
FOREIGN KEY ("advertisementId") REFERENCES "Advertisement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvertisementVideo"
ADD CONSTRAINT "AdvertisementVideo_videoId_fkey"
FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvertisementLedger"
ADD CONSTRAINT "AdvertisementLedger_advertisementId_fkey"
FOREIGN KEY ("advertisementId") REFERENCES "Advertisement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "AdvertisementPlacement" (
  "id", "advertisementId", "placementId", "displayOrder", "active", "createdAt", "updatedAt"
)
SELECT
  CONCAT('primary-', "id"), "id", "placementId", 1, true, "createdAt", "updatedAt"
FROM "Advertisement"
ON CONFLICT ("advertisementId", "placementId") DO NOTHING;
