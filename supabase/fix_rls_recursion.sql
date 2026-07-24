-- FIX: Infinite recursion in RLS policies
--
-- ROOT CAUSE:
--   categories "Juri views assigned categories" policy
--     -> SELECT FROM jury_assignments
--   jury_assignments "Admin manages jury_assignments" policy
--     -> SELECT FROM categories (to check event ownership)
--   = CIRCULAR! categories -> jury_assignments -> categories -> ...
--
-- FIX: Replace jury_assignments admin policy to NOT reference categories.
-- Admin role check is sufficient (only admins manage jury assignments).

-- 1. Drop the circular jury_assignments admin policy
DROP POLICY IF EXISTS "Admin manages jury_assignments" ON jury_assignments;

-- 2. Recreate: admin role check only (no categories reference)
CREATE POLICY "Admin manages jury_assignments" ON jury_assignments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- Also fix other policies that follow the same pattern
-- (categories JOIN in subquery) to prevent similar issues

-- 3. participant_categories admin policy
DROP POLICY IF EXISTS "Admin manages participant_categories" ON participant_categories;
CREATE POLICY "Admin manages participant_categories" ON participant_categories
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- 4. criteria admin policy
DROP POLICY IF EXISTS "Admin manages criteria" ON criteria;
CREATE POLICY "Admin manages criteria" ON criteria
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- 5. scores admin policy
DROP POLICY IF EXISTS "Admin manages scores" ON scores;
CREATE POLICY "Admin manages scores" ON scores
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- 6. timer_states admin policy
DROP POLICY IF EXISTS "Admin manages timer_states" ON timer_states;
CREATE POLICY "Admin manages timer_states" ON timer_states
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- 7. participants admin policy (already safe - references events directly)
-- No change needed.
