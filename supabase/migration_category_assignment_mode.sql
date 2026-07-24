-- Tambah kolom category_assignment_mode ke tabel events
-- Default: 'multiple' (semua peserta boleh ikut semua kategori)
-- Opsi: 'single' (satu peserta hanya boleh 1 kategori)

ALTER TABLE events ADD COLUMN category_assignment_mode TEXT DEFAULT 'multiple' CHECK (category_assignment_mode IN ('single', 'multiple'));

-- Update existing events ke mode multiple
UPDATE events SET category_assignment_mode = 'multiple' WHERE category_assignment_mode IS NULL;
