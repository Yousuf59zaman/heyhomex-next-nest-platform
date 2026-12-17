CREATE TABLE "AdminMenuItem" (
    "id" TEXT NOT NULL,
    "nodeName" TEXT NOT NULL,
    "routeName" TEXT,
    "routeLocation" TEXT,
    "parentId" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'fas fa-upload',
    "serials" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminMenuItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FrontendMenuItem" (
    "id" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "menuName" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "externalUrl" TEXT,
    "svgIcon" TEXT,
    "linkType" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'fas fa-upload',
    "image" TEXT,
    "parentId" TEXT,
    "serials" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FrontendMenuItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminMenuItem_parentId_serials_idx" ON "AdminMenuItem"("parentId", "serials");
CREATE INDEX "AdminMenuItem_active_idx" ON "AdminMenuItem"("active");
CREATE INDEX "FrontendMenuItem_positionId_parentId_serials_idx" ON "FrontendMenuItem"("positionId", "parentId", "serials");
CREATE INDEX "FrontendMenuItem_active_idx" ON "FrontendMenuItem"("active");

ALTER TABLE "AdminMenuItem" ADD CONSTRAINT "AdminMenuItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "AdminMenuItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FrontendMenuItem" ADD CONSTRAINT "FrontendMenuItem_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "FrontendMenuPosition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FrontendMenuItem" ADD CONSTRAINT "FrontendMenuItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "FrontendMenuItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
