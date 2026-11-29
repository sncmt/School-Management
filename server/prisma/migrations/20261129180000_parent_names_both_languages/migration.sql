-- The parents' names in Bangla and in English, each optional (they replace fatherName /
-- motherName, which were required, and their *Alt copies in the other language).

-- AlterTable: the new fields first, so the names can be copied over
ALTER TABLE "Student" ADD COLUMN     "fatherNameBn" TEXT,
ADD COLUMN     "fatherNameEn" TEXT,
ADD COLUMN     "motherNameBn" TEXT,
ADD COLUMN     "motherNameEn" TEXT;

-- Each saved name goes to the field of the language it is written in (Bangla letters:
-- U+0980-U+09FF), and its *Alt copy to the other one. Blank values become NULL.
UPDATE "Student" SET
  "fatherNameBn" = CASE WHEN "fatherName" ~ '[ঀ-৿]' THEN NULLIF(btrim("fatherName"), '') ELSE NULLIF(btrim("fatherNameAlt"), '') END,
  "fatherNameEn" = CASE WHEN "fatherName" ~ '[ঀ-৿]' THEN NULLIF(btrim("fatherNameAlt"), '') ELSE NULLIF(btrim("fatherName"), '') END,
  "motherNameBn" = CASE WHEN "motherName" ~ '[ঀ-৿]' THEN NULLIF(btrim("motherName"), '') ELSE NULLIF(btrim("motherNameAlt"), '') END,
  "motherNameEn" = CASE WHEN "motherName" ~ '[ঀ-৿]' THEN NULLIF(btrim("motherNameAlt"), '') ELSE NULLIF(btrim("motherName"), '') END;

-- DropIndex: duplicates (same names, parents and family login) are now checked by the app
DROP INDEX "Student_schoolId_nameEn_nameBn_fatherName_key";

-- AlterTable: the old fields go
ALTER TABLE "Student" DROP COLUMN "fatherName",
DROP COLUMN "fatherNameAlt",
DROP COLUMN "motherName",
DROP COLUMN "motherNameAlt";

-- CreateIndex
CREATE INDEX "Student_schoolId_nameEn_idx" ON "Student"("schoolId", "nameEn");
