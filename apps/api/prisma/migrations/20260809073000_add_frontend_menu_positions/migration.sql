CREATE TABLE "FrontendMenuPosition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "serials" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FrontendMenuPosition_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FrontendMenuPosition_slug_key" ON "FrontendMenuPosition"("slug");
CREATE INDEX "FrontendMenuPosition_active_deletedAt_serials_idx" ON "FrontendMenuPosition"("active", "deletedAt", "serials");
