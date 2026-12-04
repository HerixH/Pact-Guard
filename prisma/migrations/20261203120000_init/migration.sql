-- CreateTable
CREATE TABLE "PactRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "client" TEXT NOT NULL,
    "freelancer" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "termsHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MilestoneRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pactId" INTEGER NOT NULL,
    "index" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "criteria" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "evidenceText" TEXT,
    "evidenceHash" TEXT,
    "aiReview" TEXT,
    CONSTRAINT "MilestoneRecord_pactId_fkey" FOREIGN KEY ("pactId") REFERENCES "PactRecord" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UsedSignature" (
    "signature" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "MilestoneRecord_pactId_index_key" ON "MilestoneRecord"("pactId", "index");

