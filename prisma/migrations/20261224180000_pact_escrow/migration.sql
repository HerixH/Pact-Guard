PRAGMA foreign_keys=OFF;

CREATE TABLE "new_PactRecord" (
    "escrow" TEXT NOT NULL,
    "id" INTEGER NOT NULL,
    "client" TEXT NOT NULL,
    "freelancer" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "termsHash" TEXT NOT NULL,
    "clientName" TEXT NOT NULL DEFAULT '',
    "clientEmail" TEXT NOT NULL DEFAULT '',
    "freelancerName" TEXT NOT NULL DEFAULT '',
    "freelancerEmail" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("escrow", "id")
);

INSERT INTO "new_PactRecord" (
    "escrow", "id", "client", "freelancer", "token", "title", "summary", "termsHash",
    "clientName", "clientEmail", "freelancerName", "freelancerEmail", "createdAt"
)
SELECT
    '0xc1e4fa43f9ebcfc187754eaf2f94bbd46397ea92',
    "id", "client", "freelancer", "token", "title", "summary", "termsHash",
    "clientName", "clientEmail", "freelancerName", "freelancerEmail", "createdAt"
FROM "PactRecord";

CREATE TABLE "new_MilestoneRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "escrow" TEXT NOT NULL,
    "pactId" INTEGER NOT NULL,
    "index" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "criteria" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "evidenceText" TEXT,
    "evidenceHash" TEXT,
    "aiReview" TEXT,
    CONSTRAINT "MilestoneRecord_escrow_pactId_fkey" FOREIGN KEY ("escrow", "pactId") REFERENCES "new_PactRecord" ("escrow", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_MilestoneRecord" (
    "id", "escrow", "pactId", "index", "title", "description", "criteria", "amount", "evidenceText", "evidenceHash", "aiReview"
)
SELECT
    "id",
    '0xc1e4fa43f9ebcfc187754eaf2f94bbd46397ea92',
    "pactId", "index", "title", "description", "criteria", "amount", "evidenceText", "evidenceHash", "aiReview"
FROM "MilestoneRecord";

DROP TABLE "MilestoneRecord";
DROP TABLE "PactRecord";
ALTER TABLE "new_PactRecord" RENAME TO "PactRecord";
ALTER TABLE "new_MilestoneRecord" RENAME TO "MilestoneRecord";
CREATE UNIQUE INDEX "MilestoneRecord_escrow_pactId_index_key" ON "MilestoneRecord"("escrow", "pactId", "index");

PRAGMA foreign_keys=ON;
