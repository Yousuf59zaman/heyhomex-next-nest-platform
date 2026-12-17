ALTER TABLE "User"
ADD COLUMN "bio" TEXT,
ADD COLUMN "coverImageUrl" TEXT,
ADD COLUMN "otherPictures" JSONB,
ADD COLUMN "profileVideos" JSONB,
ADD COLUMN "licenseNumber" TEXT,
ADD COLUMN "isRegisteredAgent" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "User_isRegisteredAgent_status_idx"
ON "User"("isRegisteredAgent", "status");
