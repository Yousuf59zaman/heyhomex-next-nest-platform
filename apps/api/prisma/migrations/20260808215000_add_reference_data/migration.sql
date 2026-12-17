CREATE TABLE "Country" (
    "id" TEXT NOT NULL,
    "numCode" INTEGER NOT NULL,
    "alpha2Code" TEXT NOT NULL,
    "alpha3Code" TEXT NOT NULL,
    "enShortName" TEXT NOT NULL,
    "nationality" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Country_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Currency" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "exchangeRate" DECIMAL(18,6) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Currency_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Country_numCode_key" ON "Country"("numCode");
CREATE UNIQUE INDEX "Country_alpha2Code_key" ON "Country"("alpha2Code");
CREATE UNIQUE INDEX "Country_alpha3Code_key" ON "Country"("alpha3Code");
CREATE UNIQUE INDEX "Country_enShortName_key" ON "Country"("enShortName");
CREATE INDEX "Country_active_deletedAt_idx" ON "Country"("active", "deletedAt");
CREATE INDEX "Country_createdAt_idx" ON "Country"("createdAt");

CREATE UNIQUE INDEX "Currency_code_key" ON "Currency"("code");
CREATE INDEX "Currency_active_deletedAt_idx" ON "Currency"("active", "deletedAt");
CREATE INDEX "Currency_createdAt_idx" ON "Currency"("createdAt");
