-- ============================================
-- SCHEMA: RekapLomba Multi-Event
-- ============================================

-- 1. Tabel Pengguna
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'juri')),
  org_name TEXT,
  avatar_color TEXT DEFAULT '#3B82F6',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabel Event
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed')),
  timer_duration INT DEFAULT 300,
  slug TEXT UNIQUE NOT NULL,
  created_by UUID REFERENCES users(id),
  category_assignment_mode TEXT DEFAULT 'multiple' CHECK (category_assignment_mode IN ('single', 'multiple')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Tabel Kategori
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Tabel Peserta
CREATE TABLE participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_name TEXT,
  registration_number TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Pendaftaran Peserta → Kategori
CREATE TABLE participant_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id UUID REFERENCES participants(id) ON DELETE CASCADE,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(participant_id, category_id)
);

-- 6. Tabel Kriteria
CREATE TABLE criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  weight DECIMAL(5,2) NOT NULL DEFAULT 0,
  max_score DECIMAL(5,2) NOT NULL DEFAULT 100,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Penugasan Juri → Kategori
CREATE TABLE jury_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, category_id)
);

-- 8. Tabel Penilaian
CREATE TABLE scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES participants(id) ON DELETE CASCADE,
  criteria_id UUID REFERENCES criteria(id) ON DELETE CASCADE,
  jury_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  score DECIMAL(5,2),
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(category_id, participant_id, criteria_id, jury_user_id)
);

-- 9. Tabel Timer
CREATE TABLE timer_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES participants(id) ON DELETE CASCADE,
  started_by UUID REFERENCES users(id),
  started_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  elapsed_seconds INT DEFAULT 0,
  status TEXT DEFAULT 'stopped' CHECK (status IN ('running', 'paused', 'stopped')),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- TRIGGERS
-- ============================================

-- 10. Trigger: Auto-insert user saat register
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'admin')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 11. Trigger: Auto-update updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE TRIGGER scores_updated_at
  BEFORE UPDATE ON scores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE TRIGGER timer_states_updated_at
  BEFORE UPDATE ON timer_states
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================
-- RLS POLICIES
-- ============================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE participant_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE jury_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE timer_states ENABLE ROW LEVEL SECURITY;

-- ──── EVENTS ────
CREATE POLICY "Admin manages own events" ON events
  FOR ALL USING (created_by = auth.uid());

-- ──── CATEGORIES ────
CREATE POLICY "Admin manages categories" ON categories
  FOR ALL USING (event_id IN (SELECT id FROM events WHERE created_by = auth.uid()));

CREATE POLICY "Juri views assigned categories" ON categories
  FOR SELECT USING (id IN (SELECT category_id FROM jury_assignments WHERE user_id = auth.uid()));

-- ──── PARTICIPANTS ────
CREATE POLICY "Admin manages participants" ON participants
  FOR ALL USING (event_id IN (SELECT id FROM events WHERE created_by = auth.uid()));

CREATE POLICY "Juri views participants" ON participants
  FOR SELECT USING (
    event_id IN (
      SELECT e.id FROM events e
      JOIN categories c ON c.event_id = e.id
      JOIN jury_assignments ja ON ja.category_id = c.id
      WHERE ja.user_id = auth.uid()
    )
  );

-- ──── PARTICIPANT_CATEGORIES ────
CREATE POLICY "Admin manages participant_categories" ON participant_categories
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Juri views participant_categories" ON participant_categories
  FOR SELECT USING (category_id IN (SELECT category_id FROM jury_assignments WHERE user_id = auth.uid()));

-- ──── CRITERIA ────
CREATE POLICY "Admin manages criteria" ON criteria
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Juri views criteria" ON criteria
  FOR SELECT USING (category_id IN (SELECT category_id FROM jury_assignments WHERE user_id = auth.uid()));

-- ──── JURY_ASSIGNMENTS ────
CREATE POLICY "Admin manages jury_assignments" ON jury_assignments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- ──── SCORES ────
CREATE POLICY "Admin manages scores" ON scores
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Juri inserts scores" ON scores
  FOR INSERT WITH CHECK (
    jury_user_id = auth.uid()
    AND category_id IN (SELECT category_id FROM jury_assignments WHERE user_id = auth.uid())
  );

CREATE POLICY "Juri updates own draft scores" ON scores
  FOR UPDATE USING (jury_user_id = auth.uid() AND status = 'draft');

CREATE POLICY "Juri views own scores" ON scores
  FOR SELECT USING (jury_user_id = auth.uid());

-- ──── TIMER_STATES ────
CREATE POLICY "Admin manages timer_states" ON timer_states
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Juri views timer" ON timer_states
  FOR SELECT USING (category_id IN (SELECT category_id FROM jury_assignments WHERE user_id = auth.uid()));

CREATE POLICY "Juri manages timer" ON timer_states
  FOR ALL USING (category_id IN (SELECT category_id FROM jury_assignments WHERE user_id = auth.uid()));

-- ──── USERS ────
CREATE POLICY "Users view own profile" ON users
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Admin views users" ON users
  FOR SELECT USING (
    (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Admin updates users" ON users
  FOR UPDATE USING (
    (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Admin deletes users" ON users
  FOR DELETE USING (
    (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
  );

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_categories_event ON categories(event_id);
CREATE INDEX idx_participants_event ON participants(event_id);
CREATE INDEX idx_participant_categories_participant ON participant_categories(participant_id);
CREATE INDEX idx_participant_categories_category ON participant_categories(category_id);
CREATE INDEX idx_criteria_category ON criteria(category_id);
CREATE INDEX idx_jury_assignments_category ON jury_assignments(category_id);
CREATE INDEX idx_jury_assignments_user ON jury_assignments(user_id);
CREATE INDEX idx_scores_category ON scores(category_id);
CREATE INDEX idx_scores_participant ON scores(participant_id);
CREATE INDEX idx_scores_jury ON scores(jury_user_id);
CREATE INDEX idx_timer_category ON timer_states(category_id, participant_id);
