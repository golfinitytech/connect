-- CreateTable
CREATE TABLE "LiveGrouping" (
    "course" TEXT NOT NULL,
    "tournamentName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "groups" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveGrouping_pkey" PRIMARY KEY ("course")
);


-- Supabase: block PostgREST access.
ALTER TABLE "LiveGrouping" ENABLE ROW LEVEL SECURITY;
