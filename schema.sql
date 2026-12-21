-- ============================================
-- CCAR-F Practice Exam - Supabase Schema
-- Safe to re-run: uses IF NOT EXISTS and OR REPLACE
-- Run in Supabase Dashboard > SQL Editor > New Query
-- ============================================

-- ============================================
-- 1. TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS scenarios (
  id            SERIAL PRIMARY KEY,
  scenario_num  INTEGER UNIQUE NOT NULL,
  title         TEXT NOT NULL,
  description   TEXT DEFAULT '',
  is_builtin    BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS questions (
  id              SERIAL PRIMARY KEY,
  question_id     TEXT UNIQUE NOT NULL,
  scenario_num    INTEGER NOT NULL REFERENCES scenarios(scenario_num),
  domain          INTEGER NOT NULL CHECK (domain BETWEEN 1 AND 5),
  question_type   TEXT NOT NULL DEFAULT 'single' CHECK (question_type IN ('single','multi')),
  select_count    INTEGER DEFAULT 1,
  question_text   TEXT NOT NULL,
  options         JSONB NOT NULL,
  correct_answers TEXT[] NOT NULL,
  rationale       TEXT DEFAULT '',
  why_not         TEXT DEFAULT '',
  ref_url         TEXT DEFAULT '',
  is_builtin      BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visits (
  id          SERIAL PRIMARY KEY,
  page        TEXT DEFAULT 'home',
  ua          TEXT DEFAULT '',
  ip_hash     TEXT DEFAULT '',
  visited_at  TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 1b. MULTI-EXAM MIGRATION
-- Adds the exam discriminator and widens the keys so a second
-- certification can share these tables. Safe on a fresh database and on
-- the existing one: the DEFAULT backfills every current row to 'ccar-f'.
-- ============================================

ALTER TABLE scenarios ADD COLUMN IF NOT EXISTS exam TEXT NOT NULL DEFAULT 'ccar-f';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS exam TEXT NOT NULL DEFAULT 'ccar-f';
ALTER TABLE visits    ADD COLUMN IF NOT EXISTS exam TEXT NOT NULL DEFAULT 'ccar-f';

-- Visit sources (2026-11): the page path, utm_source / utm_campaign from a
-- shared link, and the referring site's host. Rows from before this have
-- path '' and are left out of visit_sources().
ALTER TABLE visits    ADD COLUMN IF NOT EXISTS path     TEXT NOT NULL DEFAULT '';
ALTER TABLE visits    ADD COLUMN IF NOT EXISTS src      TEXT NOT NULL DEFAULT '';
ALTER TABLE visits    ADD COLUMN IF NOT EXISTS campaign TEXT NOT NULL DEFAULT '';
ALTER TABLE visits    ADD COLUMN IF NOT EXISTS ref      TEXT NOT NULL DEFAULT '';

-- Unique visitors (2026-11-20): vid is a random ID made in the browser and kept only there
-- (localStorage 'cp-vid'). It is not linked to an account, name or email. Before this,
-- unique visitors were counted by distinct user agent, which merges everyone on the same
-- browser version. Rows from before this have vid ''.
ALTER TABLE visits    ADD COLUMN IF NOT EXISTS vid      TEXT NOT NULL DEFAULT '';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'visits_vid_len') THEN
    ALTER TABLE visits ADD CONSTRAINT visits_vid_len CHECK (length(vid) <= 40);
  END IF;
END $$;

-- Prompts for mapping/matching items. NULL for ordinary choice items.
ALTER TABLE questions ADD COLUMN IF NOT EXISTS prompts JSONB;

-- The FK targets scenarios(scenario_num), so it must go before that
-- unique constraint can be replaced.
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_scenario_num_fkey;
ALTER TABLE scenarios DROP CONSTRAINT IF EXISTS scenarios_scenario_num_key;
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_question_id_key;

-- ADD CONSTRAINT has no IF NOT EXISTS in Postgres, so guard each one to
-- keep this file re-runnable.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='scenarios_exam_num_key') THEN
    ALTER TABLE scenarios ADD CONSTRAINT scenarios_exam_num_key UNIQUE (exam, scenario_num);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='questions_exam_qid_key') THEN
    ALTER TABLE questions ADD CONSTRAINT questions_exam_qid_key UNIQUE (exam, question_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='questions_exam_scenario_fkey') THEN
    ALTER TABLE questions ADD CONSTRAINT questions_exam_scenario_fkey
      FOREIGN KEY (exam, scenario_num) REFERENCES scenarios(exam, scenario_num);
  END IF;
END $$;

-- CCAR-F has 5 domains, CCAR-P has 7. Widen rather than pin to either.
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_domain_check;
ALTER TABLE questions ADD  CONSTRAINT questions_domain_check CHECK (domain BETWEEN 1 AND 12);

-- ============================================
-- 2. INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_questions_scenario ON questions(scenario_num);
CREATE INDEX IF NOT EXISTS idx_questions_domain   ON questions(domain);
CREATE INDEX IF NOT EXISTS idx_questions_builtin  ON questions(is_builtin);
CREATE INDEX IF NOT EXISTS idx_visits_date        ON visits(visited_at);
CREATE INDEX IF NOT EXISTS idx_questions_exam      ON questions(exam);
CREATE INDEX IF NOT EXISTS idx_questions_exam_dom  ON questions(exam, domain);
CREATE INDEX IF NOT EXISTS idx_scenarios_exam      ON scenarios(exam);

-- ============================================
-- 3. ROW-LEVEL SECURITY
-- ============================================

ALTER TABLE scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits     ENABLE ROW LEVEL SECURITY;

-- Drop existing policies (safe re-run)
DROP POLICY IF EXISTS "Public read scenarios"       ON scenarios;
DROP POLICY IF EXISTS "Admin insert scenarios"      ON scenarios;
DROP POLICY IF EXISTS "Admin update scenarios"      ON scenarios;
DROP POLICY IF EXISTS "Admin delete scenarios"      ON scenarios;
DROP POLICY IF EXISTS "Service role insert scenarios" ON scenarios;
DROP POLICY IF EXISTS "Service role update scenarios" ON scenarios;
DROP POLICY IF EXISTS "Service role delete scenarios" ON scenarios;

DROP POLICY IF EXISTS "Public read questions"       ON questions;
DROP POLICY IF EXISTS "Admin insert questions"      ON questions;
DROP POLICY IF EXISTS "Admin update questions"      ON questions;
DROP POLICY IF EXISTS "Admin delete questions"      ON questions;
DROP POLICY IF EXISTS "Service role insert questions" ON questions;
DROP POLICY IF EXISTS "Service role update questions" ON questions;
DROP POLICY IF EXISTS "Service role delete questions" ON questions;

DROP POLICY IF EXISTS "Public read visits"          ON visits;
DROP POLICY IF EXISTS "Anyone can log a visit"      ON visits;

-- Recreate policies: public reads.
-- questions/scenarios have NO public read since 2026-10-04: the app ships its
-- questions as static files and no longer reads these tables, and a public read
-- would expose anything stored here (e.g. questions held back for a paid course).
-- With RLS on and no SELECT policy, the anon key reads zero rows.
-- visits has NO public read since 2026-11-05: the admin panels read only the
-- aggregates below, and only for an admin. The site inserts with
-- Prefer: return=minimal, which needs no SELECT.

-- Admin writes (service_role only)
CREATE POLICY "Admin insert scenarios" ON scenarios FOR INSERT WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Admin update scenarios" ON scenarios FOR UPDATE USING (auth.role() = 'service_role');
CREATE POLICY "Admin delete scenarios" ON scenarios FOR DELETE USING (auth.role() = 'service_role');

CREATE POLICY "Admin insert questions" ON questions FOR INSERT WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Admin update questions" ON questions FOR UPDATE USING (auth.role() = 'service_role');
CREATE POLICY "Admin delete questions" ON questions FOR DELETE USING (auth.role() = 'service_role');

-- Visit tracking: anyone can insert
CREATE POLICY "Anyone can log a visit" ON visits FOR INSERT WITH CHECK (true);

-- ============================================
-- 4. FUNCTIONS
-- ============================================

-- Admins (2026-11-05): the /#admin panels open only for a signed-in account
-- listed here. Nobody can read or change this table through the API; add an
-- admin in the SQL Editor:
--   INSERT INTO admins (user_id) SELECT id FROM auth.users WHERE email = '<email>';
CREATE TABLE IF NOT EXISTS admins (
  user_id  UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admins FROM anon, authenticated;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid());
$$;
GRANT EXECUTE ON FUNCTION is_admin() TO anon, authenticated;

-- The stats functions below return NULL unless is_admin(). They still answer
-- 200 to anyone, which the keep-alive workflow relies on.

-- Crawlers (2026-11-25): search engines and link-preview bots run the page's JavaScript, so
-- they record visits too, each with a fresh visitor ID. They are kept in the table but counted
-- apart, by user agent. Note 'linkedinbot', not 'linkedin': the LinkedIn app's own browser
-- (real people opening a shared post) has "LinkedInApp" in its user agent.
-- 2026-12-13: Meta's crawler ("... Chrome/145 Safari/537.36 (compatible; meta-webindexer/...)")
-- has no "bot" in its name and was about 870 of the ~3,000 weekly visitors, one fresh ID per
-- lesson page. "(compatible;" catches crawlers that append their name to a browser user agent;
-- current real browsers do not use it. Lightpanda is a headless browser.
CREATE OR REPLACE FUNCTION is_crawler(p_ua TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $f$
  SELECT COALESCE(p_ua, '') ~* '(bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|python|curl|wget|java/|go-http|phantom|selenium|puppeteer|playwright|webindexer|lightpanda|\(compatible;)';
$f$;

-- Dropped and recreated rather than CREATE OR REPLACE: adding a parameter
-- would create an overload and make the PostgREST rpc call ambiguous.
-- People's numbers exclude crawlers; crawl_* count only crawlers.
DROP FUNCTION IF EXISTS visit_stats();
DROP FUNCTION IF EXISTS visit_stats(TEXT);
CREATE FUNCTION visit_stats(p_exam TEXT DEFAULT NULL)
RETURNS JSON AS $$
  WITH v AS (
    SELECT vid, ua, visited_at, is_crawler(ua) AS bot,
           -- "Today" starts at midnight India time (the owner's day), not midnight UTC.
           visited_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AS today
    FROM visits WHERE p_exam IS NULL OR exam = p_exam)
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'total',   (SELECT COUNT(*) FROM v WHERE NOT bot),
    'today',   (SELECT COUNT(*) FROM v WHERE NOT bot AND today),
    -- Old measure (distinct user agents), kept for comparison; undercounts people.
    'unique',  (SELECT COUNT(DISTINCT ua) FROM v WHERE NOT bot AND ua <> ''),
    -- Unique visitors by browser ID (vid), counted only from rows that carry one.
    'v_today', (SELECT COUNT(DISTINCT vid) FROM v WHERE NOT bot AND vid <> '' AND today),
    'v_7d',    (SELECT COUNT(DISTINCT vid) FROM v WHERE NOT bot AND vid <> '' AND visited_at >= now() - interval '7 days'),
    'v_30d',   (SELECT COUNT(DISTINCT vid) FROM v WHERE NOT bot AND vid <> '' AND visited_at >= now() - interval '30 days'),
    'v_all',   (SELECT COUNT(DISTINCT vid) FROM v WHERE NOT bot AND vid <> ''),
    'v_since', (SELECT MIN(visited_at) FROM visits WHERE vid <> ''),
    'crawl_total', (SELECT COUNT(*) FROM v WHERE bot),
    'crawl_today', (SELECT COUNT(*) FROM v WHERE bot AND today),
    'crawl_7d',    (SELECT COUNT(*) FROM v WHERE bot AND visited_at >= now() - interval '7 days')
  ) END;
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

-- Traffic sources for the site admin panel: visits per source + campaign
-- (source = utm_source, else the referring host, else 'direct'), and the most
-- visited learning-guide pages, over the last p_days days. Crawlers are left out.
-- 'site' (2026-12-10): every page outside the learning guides (home, About, vendor pages,
-- exam pages, Resources, compare, privacy) with visits and people.
DROP FUNCTION IF EXISTS visit_sources(INTEGER);
CREATE FUNCTION visit_sources(p_days INTEGER DEFAULT 90)
RETURNS JSON AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'sources', COALESCE((SELECT json_agg(t ORDER BY t.visits DESC) FROM (
      SELECT COALESCE(NULLIF(src,''), NULLIF(ref,''), 'direct') AS source, campaign,
             COUNT(*) AS visits, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(visited_at) AS last
      FROM visits
      WHERE path <> '' AND NOT is_crawler(ua) AND visited_at >= now() - make_interval(days => p_days)
      GROUP BY 1, 2) t), '[]'::json),
    'pages', COALESCE((SELECT json_agg(t ORDER BY t.visits DESC) FROM (
      SELECT path, COUNT(*) AS visits
      FROM visits
      WHERE path LIKE '%/learn/%' AND NOT is_crawler(ua) AND visited_at >= now() - make_interval(days => p_days)
      GROUP BY path ORDER BY 2 DESC LIMIT 15) t), '[]'::json),
    'site', COALESCE((SELECT json_agg(t ORDER BY t.visits DESC) FROM (
      SELECT path, COUNT(*) AS visits, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(visited_at) AS last
      FROM visits
      WHERE path <> '' AND path NOT LIKE '%/learn/%' AND NOT is_crawler(ua) AND visited_at >= now() - make_interval(days => p_days)
      GROUP BY path ORDER BY 2 DESC LIMIT 40) t), '[]'::json)
  ) END;
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

-- ============================================
-- 5. SEED DATA (skip if already exists)
-- ============================================

INSERT INTO scenarios (exam, scenario_num, title, description, is_builtin) VALUES
  ('ccar-f', 1, 'Customer Support Resolution Agent',
      'Building a customer support resolution agent with the Claude Agent SDK handling returns, billing disputes, and account issues via custom MCP tools.', TRUE),
  ('ccar-f', 2, 'Code Generation with Claude Code',
      'Using Claude Code for code generation, refactoring, debugging, and documentation with custom slash commands and CLAUDE.md configuration.', TRUE),
  ('ccar-f', 3, 'Multi-Agent Research System',
      'A coordinator agent delegates to specialized subagents for web search, document analysis, synthesis, and report generation to produce comprehensive cited reports.', TRUE),
  ('ccar-f', 4, 'Developer Productivity with Claude',
      'Building developer productivity tooling with the Claude Agent SDK for codebase exploration, legacy system understanding, boilerplate generation, and task automation.', TRUE),
  ('ccar-f', 5, 'Claude Code for Continuous Integration',
      'Integrating Claude Code into CI/CD for automated code review, test generation, and pull-request feedback with minimal false positives.', TRUE),
  ('ccar-f', 6, 'Structured Data Extraction',
      'Extracting information from unstructured documents, validating output against JSON schemas, handling edge cases, and integrating with downstream systems.', TRUE)
ON CONFLICT (exam, scenario_num) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  is_builtin = EXCLUDED.is_builtin;


-- Grants for admin seeding (service_role has bypass by default,
-- but explicit grants ensure compatibility)
GRANT ALL ON scenarios TO authenticated;
GRANT ALL ON questions TO authenticated;
GRANT ALL ON visits TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ============================================
-- 5. ACCOUNTS (2026-11): saved progress for signed-in learners
-- Sign-in itself is Supabase Auth (Google, email link + 6-digit code); this
-- adds one row per user per browser-storage key ('ccar-f-progress',
-- 'ccar-p-learn', ...). The site merges rows with the browser's copy, so the
-- table only ever holds a learner's own study data. RLS: a user reads and
-- writes only their own rows; deleting the account deletes them (cascade).
-- ============================================
CREATE TABLE IF NOT EXISTS user_progress (
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key        TEXT NOT NULL CHECK (key ~ '^[a-z0-9-]{2,40}-(progress|learn)$'),
  data       JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
-- One learner's progress is a few tens of KB; refuse anything far larger.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_progress_size') THEN
    ALTER TABLE user_progress ADD CONSTRAINT user_progress_size CHECK (pg_column_size(data) < 1000000);
  END IF;
END $$;

ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own progress: read"   ON user_progress;
DROP POLICY IF EXISTS "Own progress: insert" ON user_progress;
DROP POLICY IF EXISTS "Own progress: update" ON user_progress;
DROP POLICY IF EXISTS "Own progress: delete" ON user_progress;
CREATE POLICY "Own progress: read"   ON user_progress FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own progress: insert" ON user_progress FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own progress: update" ON user_progress FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own progress: delete" ON user_progress FOR DELETE TO authenticated USING (user_id = auth.uid());
REVOKE ALL ON user_progress FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_progress TO authenticated;

-- "Delete my account" in the account menu: removes the signed-in user, and with
-- them (cascade) their progress rows. Runs as the owner because auth.users is
-- not writable by the authenticated role; it can only ever delete auth.uid().
CREATE OR REPLACE FUNCTION delete_my_account()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END $$;
REVOKE ALL ON FUNCTION delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION delete_my_account() TO authenticated;

-- Counts for the site admin panel (/#admin): no emails or ids, just numbers. Admins only.
CREATE OR REPLACE FUNCTION account_stats()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'accounts', (SELECT count(*) FROM auth.users),
    'new_7d',   (SELECT count(*) FROM auth.users WHERE created_at > now() - interval '7 days'),
    'active_7d',(SELECT count(*) FROM auth.users WHERE last_sign_in_at > now() - interval '7 days'),
    'synced',   (SELECT count(DISTINCT user_id) FROM user_progress)
  ) END;
$$;
GRANT EXECUTE ON FUNCTION account_stats() TO anon, authenticated;

-- ============================================
-- 6. FEEDBACK (2026-11): the "Feedback" button on every page
-- Anyone can send feedback (signed in or not); nobody can read it through the API.
-- The admin panel (/#admin) lists it and marks items done through the two functions
-- below, which return nothing unless is_admin(). Every column is length-limited and
-- the message must be 3-2000 characters, so the table cannot be used to store junk.
-- ============================================
CREATE TABLE IF NOT EXISTS feedback (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  path        TEXT NOT NULL DEFAULT '' CHECK (char_length(path) <= 300),
  page_title  TEXT NOT NULL DEFAULT '' CHECK (char_length(page_title) <= 200),
  area        TEXT NOT NULL DEFAULT '' CHECK (char_length(area) <= 60),
  rating      SMALLINT CHECK (rating BETWEEN 1 AND 3),
  category    TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('content','guide','cheat','tests','site','idea','other')),
  message     TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 3 AND 2000),
  email       TEXT NOT NULL DEFAULT '' CHECK (char_length(email) <= 200),
  ua          TEXT NOT NULL DEFAULT '' CHECK (char_length(ua) <= 200),
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','done'))
);
-- 2026-12-15: the sender ticked "OK to show this comment on the site" (no name or email shown).
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS quote BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can send feedback" ON feedback;
CREATE POLICY "Anyone can send feedback" ON feedback FOR INSERT TO anon, authenticated WITH CHECK (status = 'new');
REVOKE ALL ON feedback FROM anon, authenticated;
GRANT INSERT ON feedback TO anon, authenticated;

-- Admin panel: the newest 500 items of the last p_days days.
CREATE OR REPLACE FUNCTION feedback_list(p_days INT DEFAULT 365)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN COALESCE((
    SELECT json_agg(f ORDER BY f.created_at DESC) FROM (
      SELECT id, created_at, path, page_title, area, rating, category, message, email, status, quote
      FROM feedback WHERE created_at > now() - make_interval(days => p_days)
      ORDER BY created_at DESC LIMIT 500) f), '[]'::json) END;
$$;
-- Admin panel: mark an item done (or new again). False for anyone else.
CREATE OR REPLACE FUNCTION feedback_set_status(p_id BIGINT, p_status TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() OR p_status NOT IN ('new','done') THEN RETURN FALSE; END IF;
  UPDATE feedback SET status = p_status WHERE id = p_id;
  RETURN FOUND;
END;
$$;
GRANT EXECUTE ON FUNCTION feedback_list(INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION feedback_set_status(BIGINT, TEXT) TO anon, authenticated;

-- 2026-12-21: feedback rows carry the anonymous browser ID (vid, same as visits.vid), so repeat
-- visitors can be seen; rows sent from the admin's own browsers are flagged is_test; the server
-- drops a second row from the same browser within 60 seconds (double clicks, several tabs).
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS vid     TEXT    NOT NULL DEFAULT '';
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT FALSE;
DO $ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'feedback_vid_len') THEN
    ALTER TABLE feedback ADD CONSTRAINT feedback_vid_len CHECK (length(vid) <= 40);
  END IF;
END $;
CREATE INDEX IF NOT EXISTS feedback_vid_idx ON feedback (vid);
CREATE INDEX IF NOT EXISTS visits_vid_idx   ON visits (vid);
-- Browsers the admin has opened /#admin in (registered by admin_register_vid). No API access.
CREATE TABLE IF NOT EXISTS admin_vids (
  vid       TEXT PRIMARY KEY CHECK (vid ~ '^[0-9a-f]{24}
-- ============================================
-- 7. UDEMY COURSE CLICKS (2026-11-27): clicks on links to udemy.com, from any page
-- site.js inserts one row per click (left or middle click). Anyone can insert; nobody can
-- read through the API. click_stats() returns totals for the admin panel only.
-- ============================================
CREATE TABLE IF NOT EXISTS outbound_clicks (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clicked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  target      TEXT NOT NULL DEFAULT '' CHECK (char_length(target) <= 60),
  coupon      TEXT NOT NULL DEFAULT '' CHECK (char_length(coupon) <= 60),
  url         TEXT NOT NULL DEFAULT '' CHECK (char_length(url) <= 300),
  path        TEXT NOT NULL DEFAULT '' CHECK (char_length(path) <= 200),
  vid         TEXT NOT NULL DEFAULT '' CHECK (char_length(vid) <= 40),
  ua          TEXT NOT NULL DEFAULT '' CHECK (char_length(ua) <= 200)
);
ALTER TABLE outbound_clicks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can record a click" ON outbound_clicks;
CREATE POLICY "Anyone can record a click" ON outbound_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
REVOKE ALL ON outbound_clicks FROM anon, authenticated;
GRANT INSERT ON outbound_clicks TO anon, authenticated;

-- Admin panel: clicks and distinct people per course and coupon over the last p_days days,
-- plus overall totals. Crawlers are left out. NULL for anyone who is not an admin.
CREATE OR REPLACE FUNCTION click_stats(p_days INT DEFAULT 90)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'clicks', (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)),
    'people', (SELECT COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)),
    'today',  (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')),
    'by_course', COALESCE((SELECT json_agg(t ORDER BY t.clicks DESC) FROM (
      SELECT target, coupon, COUNT(*) AS clicks, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(clicked_at) AS last
      FROM outbound_clicks
      WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)
      GROUP BY target, coupon) t), '[]'::json)
  ) END;
$$;
GRANT EXECUTE ON FUNCTION click_stats(INT) TO anon, authenticated;
),
  added_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE admin_vids ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admin_vids FROM anon, authenticated;
-- Before each insert: drop a repeat within 60 s from the same browser (the insert still answers 201),
-- and set is_test from admin_vids (the sender cannot set it).
CREATE OR REPLACE FUNCTION feedback_before_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $
BEGIN
  IF NEW.vid <> '' AND EXISTS (SELECT 1 FROM feedback WHERE vid = NEW.vid AND created_at > now() - interval '60 seconds') THEN
    RETURN NULL;
  END IF;
  NEW.is_test := NEW.vid <> '' AND EXISTS (SELECT 1 FROM admin_vids WHERE vid = NEW.vid);
  RETURN NEW;
END;
$;
DROP TRIGGER IF EXISTS feedback_before_insert ON feedback;
CREATE TRIGGER feedback_before_insert BEFORE INSERT ON feedback FOR EACH ROW EXECUTE FUNCTION feedback_before_insert();
-- Admin panel: register the browser the admin is using, so its feedback is flagged as a test.
CREATE OR REPLACE FUNCTION admin_register_vid(p_vid TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $
BEGIN
  IF NOT is_admin() OR p_vid !~ '^[0-9a-f]{24}
-- ============================================
-- 7. UDEMY COURSE CLICKS (2026-11-27): clicks on links to udemy.com, from any page
-- site.js inserts one row per click (left or middle click). Anyone can insert; nobody can
-- read through the API. click_stats() returns totals for the admin panel only.
-- ============================================
CREATE TABLE IF NOT EXISTS outbound_clicks (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clicked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  target      TEXT NOT NULL DEFAULT '' CHECK (char_length(target) <= 60),
  coupon      TEXT NOT NULL DEFAULT '' CHECK (char_length(coupon) <= 60),
  url         TEXT NOT NULL DEFAULT '' CHECK (char_length(url) <= 300),
  path        TEXT NOT NULL DEFAULT '' CHECK (char_length(path) <= 200),
  vid         TEXT NOT NULL DEFAULT '' CHECK (char_length(vid) <= 40),
  ua          TEXT NOT NULL DEFAULT '' CHECK (char_length(ua) <= 200)
);
ALTER TABLE outbound_clicks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can record a click" ON outbound_clicks;
CREATE POLICY "Anyone can record a click" ON outbound_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
REVOKE ALL ON outbound_clicks FROM anon, authenticated;
GRANT INSERT ON outbound_clicks TO anon, authenticated;

-- Admin panel: clicks and distinct people per course and coupon over the last p_days days,
-- plus overall totals. Crawlers are left out. NULL for anyone who is not an admin.
CREATE OR REPLACE FUNCTION click_stats(p_days INT DEFAULT 90)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'clicks', (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)),
    'people', (SELECT COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)),
    'today',  (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')),
    'by_course', COALESCE((SELECT json_agg(t ORDER BY t.clicks DESC) FROM (
      SELECT target, coupon, COUNT(*) AS clicks, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(clicked_at) AS last
      FROM outbound_clicks
      WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)
      GROUP BY target, coupon) t), '[]'::json)
  ) END;
$$;
GRANT EXECUTE ON FUNCTION click_stats(INT) TO anon, authenticated;
 THEN RETURN FALSE; END IF;
  INSERT INTO admin_vids (vid) VALUES (p_vid) ON CONFLICT DO NOTHING;
  UPDATE feedback SET is_test = TRUE WHERE vid = p_vid AND NOT is_test;
  RETURN TRUE;
END;
$;
-- Admin panel: mark an item as a test (or not). False for anyone else.
CREATE OR REPLACE FUNCTION feedback_set_test(p_id BIGINT, p_test BOOLEAN)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  UPDATE feedback SET is_test = p_test WHERE id = p_id;
  RETURN FOUND;
END;
$;
-- feedback_list with the browser ID, the test flag and, per row, how many real ratings that browser
-- has sent (vid_rows) and on how many days (India time) it visited the site (vid_days).
CREATE OR REPLACE FUNCTION feedback_list(p_days INT DEFAULT 365)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $
  SELECT CASE WHEN is_admin() THEN COALESCE((
    SELECT json_agg(f ORDER BY f.created_at DESC) FROM (
      SELECT x.id, x.created_at, x.path, x.page_title, x.area, x.rating, x.category, x.message, x.email, x.status, x.quote,
             x.vid, x.is_test,
             CASE WHEN x.vid = '' THEN 0 ELSE (SELECT count(*) FROM feedback y WHERE y.vid = x.vid AND NOT y.is_test) END AS vid_rows,
             CASE WHEN x.vid = '' THEN 0 ELSE (SELECT count(DISTINCT (v.visited_at AT TIME ZONE 'Asia/Kolkata')::date) FROM visits v WHERE v.vid = x.vid) END AS vid_days
      FROM feedback x WHERE x.created_at > now() - make_interval(days => p_days)
      ORDER BY x.created_at DESC LIMIT 500) f), '[]'::json) END;
$;
GRANT EXECUTE ON FUNCTION feedback_list(INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_register_vid(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION feedback_set_test(BIGINT, BOOLEAN) TO anon, authenticated;

-- ============================================
-- 7. UDEMY COURSE CLICKS (2026-11-27): clicks on links to udemy.com, from any page
-- site.js inserts one row per click (left or middle click). Anyone can insert; nobody can
-- read through the API. click_stats() returns totals for the admin panel only.
-- ============================================
CREATE TABLE IF NOT EXISTS outbound_clicks (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clicked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  target      TEXT NOT NULL DEFAULT '' CHECK (char_length(target) <= 60),
  coupon      TEXT NOT NULL DEFAULT '' CHECK (char_length(coupon) <= 60),
  url         TEXT NOT NULL DEFAULT '' CHECK (char_length(url) <= 300),
  path        TEXT NOT NULL DEFAULT '' CHECK (char_length(path) <= 200),
  vid         TEXT NOT NULL DEFAULT '' CHECK (char_length(vid) <= 40),
  ua          TEXT NOT NULL DEFAULT '' CHECK (char_length(ua) <= 200)
);
ALTER TABLE outbound_clicks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can record a click" ON outbound_clicks;
CREATE POLICY "Anyone can record a click" ON outbound_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
REVOKE ALL ON outbound_clicks FROM anon, authenticated;
GRANT INSERT ON outbound_clicks TO anon, authenticated;

-- Admin panel: clicks and distinct people per course and coupon over the last p_days days,
-- plus overall totals. Crawlers are left out. NULL for anyone who is not an admin.
CREATE OR REPLACE FUNCTION click_stats(p_days INT DEFAULT 90)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'clicks', (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)),
    'people', (SELECT COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)),
    'today',  (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND clicked_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')),
    'by_course', COALESCE((SELECT json_agg(t ORDER BY t.clicks DESC) FROM (
      SELECT target, coupon, COUNT(*) AS clicks, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(clicked_at) AS last
      FROM outbound_clicks
      WHERE NOT is_crawler(ua) AND clicked_at >= now() - make_interval(days => p_days)
      GROUP BY target, coupon) t), '[]'::json)
  ) END;
$$;
GRANT EXECUTE ON FUNCTION click_stats(INT) TO anon, authenticated;
