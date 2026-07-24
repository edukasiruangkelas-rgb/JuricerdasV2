-- Tambah UNIQUE constraint pada registration_number per event
-- Agar tidak ada dua peserta dalam event yang sama dengan nomor registrasi yang sama

-- Hapus data duplikat registration_number terlebih dahulu (jika ada)
-- Baris dengan registration_number NULL diabaikan
DELETE FROM participants
WHERE id NOT IN (
  SELECT DISTINCT ON (event_id, registration_number) id
  FROM participants
  WHERE registration_number IS NOT NULL
  ORDER BY event_id, registration_number, created_at ASC
);

-- Tambah UNIQUE constraint
ALTER TABLE participants ADD CONSTRAINT unique_registration_number_per_event
  UNIQUE (event_id, registration_number);