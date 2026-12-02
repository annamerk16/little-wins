-- Location is optional (docs/specs/wins/create.md). Existing wins keep their coordinates.
ALTER TABLE "Win" ALTER COLUMN "latitude" DROP NOT NULL;
ALTER TABLE "Win" ALTER COLUMN "longitude" DROP NOT NULL;
