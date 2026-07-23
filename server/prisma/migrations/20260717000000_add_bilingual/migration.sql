-- Add secondary-language (Russian) fields for dynamic content.
-- All columns are nullable or defaulted, so existing rows are unaffected.

ALTER TABLE "Category" ADD COLUMN "nameRu" TEXT;

ALTER TABLE "Attribute" ADD COLUMN "nameRu" TEXT;
ALTER TABLE "Attribute" ADD COLUMN "optionsRu" TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "Position" ADD COLUMN "titleRu" TEXT;
ALTER TABLE "Position" ADD COLUMN "shortDescriptionRu" TEXT;
