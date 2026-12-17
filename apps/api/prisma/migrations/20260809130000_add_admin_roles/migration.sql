ALTER TABLE "User" ADD COLUMN "adminRoleId" TEXT;

CREATE TABLE "AdminRole" (
    "id" TEXT NOT NULL,
    "roleName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminRole_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdminRolePermission" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "nodeKey" TEXT NOT NULL,
    "canView" BOOLEAN NOT NULL DEFAULT false,
    "canAdd" BOOLEAN NOT NULL DEFAULT false,
    "canEdit" BOOLEAN NOT NULL DEFAULT false,
    "canDelete" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminRolePermission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminRole_normalizedName_key" ON "AdminRole"("normalizedName");
CREATE INDEX "AdminRole_active_deletedAt_idx" ON "AdminRole"("active", "deletedAt");
CREATE INDEX "AdminRole_createdAt_idx" ON "AdminRole"("createdAt");
CREATE UNIQUE INDEX "AdminRolePermission_roleId_nodeKey_key" ON "AdminRolePermission"("roleId", "nodeKey");
CREATE INDEX "AdminRolePermission_roleId_idx" ON "AdminRolePermission"("roleId");
CREATE INDEX "User_adminRoleId_idx" ON "User"("adminRoleId");

ALTER TABLE "User" ADD CONSTRAINT "User_adminRoleId_fkey" FOREIGN KEY ("adminRoleId") REFERENCES "AdminRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AdminRolePermission" ADD CONSTRAINT "AdminRolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "AdminRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;
