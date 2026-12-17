CREATE TYPE "MessageTemplateType" AS ENUM ('EMAIL', 'SMS');

CREATE TABLE "MessageTemplate" (
    "id" TEXT NOT NULL,
    "type" "MessageTemplateType" NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "emailSubject" TEXT,
    "body" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MessageTemplate_type_slug_key" ON "MessageTemplate"("type", "slug");
CREATE INDEX "MessageTemplate_type_active_deletedAt_createdAt_idx" ON "MessageTemplate"("type", "active", "deletedAt", "createdAt");
