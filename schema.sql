-- ============================================
-- TopicReady - Supabase Schema
-- Safe to re-run: uses IF NOT EXISTS and OR REPLACE
-- Run in Supabase Dashboard > SQL Editor > New Query
-- ============================================

-- ============================================
-- 1. TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS visits (
  id          SERIAL PRIMARY KEY,
  page        TEXT DEFAULT 'home',
  ua          TEXT DEFAULT '',
  visited_at  TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 1b. COLUMNS ADDED LATER, AND REMOVALS
-- ============================================

-- Removed 2026-12-30: questions and scenarios (the site has shipped its questions as static files
-- since 2026-10-04 and nothing read these tables) and visits.ip_hash (never filled).
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS scenarios;
ALTER TABLE visits DROP COLUMN IF EXISTS ip_hash;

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

-- ============================================
-- 2. INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_visits_date        ON visits(visited_at);

-- ============================================
-- 3. ROW-LEVEL SECURITY
-- ============================================

ALTER TABLE visits     ENABLE ROW LEVEL SECURITY;

-- Drop existing policies (safe re-run)
DROP POLICY IF EXISTS "Public read visits"          ON visits;
DROP POLICY IF EXISTS "Anyone can log a visit"      ON visits;

-- Recreate policies.
-- visits has NO public read since 2026-11-05: the admin panels read only the
-- aggregates below, and only for an admin. The site inserts with
-- Prefer: return=minimal, which needs no SELECT.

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

-- Admins' own browsers, by anonymous browser ID (visits.vid). account.js registers the browser
-- (admin_register_vid, section 6) whenever an admin account is signed in. Visits and course clicks
-- from these browsers are counted apart, earlier ones included, and feedback from them is a test.
-- No API access.
CREATE TABLE IF NOT EXISTS admin_vids (
  vid       TEXT PRIMARY KEY CHECK (vid ~ '^[0-9a-f]{24}$'),
  added_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE admin_vids ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admin_vids FROM anon, authenticated;

-- Dropped and recreated rather than CREATE OR REPLACE: adding a parameter
-- would create an overload and make the PostgREST rpc call ambiguous.
-- People's numbers exclude crawlers and admins; crawl_* count only crawlers, adm_* only admins.
DROP FUNCTION IF EXISTS visit_stats();
DROP FUNCTION IF EXISTS visit_stats(TEXT);
CREATE FUNCTION visit_stats(p_exam TEXT DEFAULT NULL)
RETURNS JSON AS $$
  WITH v AS (
    SELECT vid, ua, visited_at, is_crawler(ua) AS bot,
           NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AS person,
           -- "Today" starts at midnight India time (the owner's day), not midnight UTC.
           visited_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AS today
    FROM visits WHERE p_exam IS NULL OR exam = p_exam)
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'total',   (SELECT COUNT(*) FROM v WHERE person),
    'today',   (SELECT COUNT(*) FROM v WHERE person AND today),
    -- Old measure (distinct user agents), kept for comparison; undercounts people.
    'unique',  (SELECT COUNT(DISTINCT ua) FROM v WHERE person AND ua <> ''),
    -- Unique visitors by browser ID (vid), counted only from rows that carry one.
    'v_today', (SELECT COUNT(DISTINCT vid) FROM v WHERE person AND vid <> '' AND today),
    'v_7d',    (SELECT COUNT(DISTINCT vid) FROM v WHERE person AND vid <> '' AND visited_at >= now() - interval '7 days'),
    'v_30d',   (SELECT COUNT(DISTINCT vid) FROM v WHERE person AND vid <> '' AND visited_at >= now() - interval '30 days'),
    'v_all',   (SELECT COUNT(DISTINCT vid) FROM v WHERE person AND vid <> ''),
    'v_since', (SELECT MIN(visited_at) FROM visits WHERE vid <> ''),
    'crawl_total', (SELECT COUNT(*) FROM v WHERE bot),
    'crawl_today', (SELECT COUNT(*) FROM v WHERE bot AND today),
    'crawl_7d',    (SELECT COUNT(*) FROM v WHERE bot AND visited_at >= now() - interval '7 days'),
    'adm_total', (SELECT COUNT(*) FROM v WHERE NOT bot AND NOT person),
    'adm_today', (SELECT COUNT(*) FROM v WHERE NOT bot AND NOT person AND today),
    'adm_7d',    (SELECT COUNT(*) FROM v WHERE NOT bot AND NOT person AND visited_at >= now() - interval '7 days')
  ) END;
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

-- Traffic sources for the site admin panel: visits per source + campaign
-- (source = utm_source, else the referring host, else 'direct'), and the most
-- visited learning-guide pages, over the last p_days days. Crawlers and admins are left out.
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
      WHERE path <> '' AND NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND visited_at >= now() - make_interval(days => p_days)
      GROUP BY 1, 2) t), '[]'::json),
    'pages', COALESCE((SELECT json_agg(t ORDER BY t.visits DESC) FROM (
      SELECT path, COUNT(*) AS visits
      FROM visits
      WHERE path LIKE '%/learn/%' AND NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND visited_at >= now() - make_interval(days => p_days)
      GROUP BY path ORDER BY 2 DESC LIMIT 15) t), '[]'::json),
    'site', COALESCE((SELECT json_agg(t ORDER BY t.visits DESC) FROM (
      SELECT path, COUNT(*) AS visits, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(visited_at) AS last
      FROM visits
      WHERE path <> '' AND path NOT LIKE '%/learn/%' AND NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND visited_at >= now() - make_interval(days => p_days)
      GROUP BY path ORDER BY 2 DESC LIMIT 40) t), '[]'::json)
  ) END;
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

-- Grants
-- Who may write to visits, and how much: section 13.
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
-- Who may write, and how much: section 13.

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
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'feedback_vid_len') THEN
    ALTER TABLE feedback ADD CONSTRAINT feedback_vid_len CHECK (length(vid) <= 40);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS feedback_vid_idx ON feedback (vid);
CREATE INDEX IF NOT EXISTS visits_vid_idx   ON visits (vid);
-- admin_vids (the admins' own browsers) is created in section 4.
-- The check before each insert (repeats, limits, is_test) is in section 13.
-- Admin panel: register the browser the admin is using, so its feedback is flagged as a test.
CREATE OR REPLACE FUNCTION admin_register_vid(p_vid TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() OR p_vid !~ '^[0-9a-f]{24}$' THEN RETURN FALSE; END IF;
  INSERT INTO admin_vids (vid) VALUES (p_vid) ON CONFLICT DO NOTHING;
  UPDATE feedback SET is_test = TRUE WHERE vid = p_vid AND NOT is_test;
  RETURN TRUE;
END;
$$;
-- Admin panel: mark an item as a test (or not). False for anyone else.
CREATE OR REPLACE FUNCTION feedback_set_test(p_id BIGINT, p_test BOOLEAN)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  UPDATE feedback SET is_test = p_test WHERE id = p_id;
  RETURN FOUND;
END;
$$;
-- feedback_list with the browser ID, the test flag and, per row, how many real ratings that browser
-- has sent (vid_rows) and on how many days (India time) it visited the site (vid_days).
CREATE OR REPLACE FUNCTION feedback_list(p_days INT DEFAULT 365)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN COALESCE((
    SELECT json_agg(f ORDER BY f.created_at DESC) FROM (
      SELECT x.id, x.created_at, x.path, x.page_title, x.area, x.rating, x.category, x.message, x.email, x.status, x.quote,
             x.vid, x.is_test,
             CASE WHEN x.vid = '' THEN 0 ELSE (SELECT count(*) FROM feedback y WHERE y.vid = x.vid AND NOT y.is_test) END AS vid_rows,
             CASE WHEN x.vid = '' THEN 0 ELSE (SELECT count(DISTINCT (v.visited_at AT TIME ZONE 'Asia/Kolkata')::date) FROM visits v WHERE v.vid = x.vid) END AS vid_days
      FROM feedback x WHERE x.created_at > now() - make_interval(days => p_days)
      ORDER BY x.created_at DESC LIMIT 500) f), '[]'::json) END;
$$;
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
-- Who may write, and how much: section 13.

-- Admin panel: clicks and distinct people per course and coupon over the last p_days days,
-- plus overall totals. Crawlers are left out; admins' own clicks are only in 'adm'. NULL for anyone who is not an admin.
CREATE OR REPLACE FUNCTION click_stats(p_days INT DEFAULT 90)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'clicks', (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND clicked_at >= now() - make_interval(days => p_days)),
    'people', (SELECT COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) FROM outbound_clicks WHERE NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND clicked_at >= now() - make_interval(days => p_days)),
    'adm',    (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND vid IN (SELECT vid FROM admin_vids) AND clicked_at >= now() - make_interval(days => p_days)),
    'today',  (SELECT COUNT(*) FROM outbound_clicks WHERE NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND clicked_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')),
    'by_course', COALESCE((SELECT json_agg(t ORDER BY t.clicks DESC) FROM (
      SELECT target, coupon, COUNT(*) AS clicks, COUNT(DISTINCT COALESCE(NULLIF(vid,''), ua)) AS people, MAX(clicked_at) AS last
      FROM outbound_clicks
      WHERE NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids) AND clicked_at >= now() - make_interval(days => p_days)
      GROUP BY target, coupon) t), '[]'::json)
  ) END;
$$;
GRANT EXECUTE ON FUNCTION click_stats(INT) TO anon, authenticated;

-- ============================================
-- 8. COUPON REQUESTS AND COURSE EMAILS (2026-12-28)
-- The free Udemy coupon is emailed instead of shown on the page. The site knows only which
-- courses have an offer and until when; the link stays here and in the email.
--   Visitor -> Edge Function "coupon" -> coupon_claim() -> Resend -> coupon_result()
--   Email link -> /coupon/?t=<token> -> coupon_open() -> Udemy
-- Emails 2 (study tips) and 3 (new course) are sent by hand from /admin/ (Coupons tab), only to
-- people who ticked the box AND proved the address is theirs (opened the emailed link, or were
-- signed in with it). No table here can be read or written through the API; only the functions can.
-- ============================================
CREATE TABLE IF NOT EXISTS coupon_offers (
  course     TEXT PRIMARY KEY CHECK (course ~ '^[a-z0-9-]{2,40}$'),
  code       TEXT NOT NULL CHECK (char_length(code) BETWEEN 1 AND 40),
  name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  url        TEXT NOT NULL CHECK (url ~ '^https://www\.udemy\.com/course/[A-Za-z0-9_-]+/\?couponCode=[A-Za-z0-9._-]+$'),
  until      DATE NOT NULL,                    -- last day it works, Pacific time like Udemy
  cap        INT  NOT NULL DEFAULT 100 CHECK (cap BETWEEN 1 AND 100000),
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mail_contacts (
  email      TEXT PRIMARY KEY CHECK (email = lower(email) AND char_length(email) <= 200),
  token      UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),  -- unsubscribe link
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  optin_at   TIMESTAMPTZ,                      -- agreed to tips and course news, address confirmed
  unsub_at   TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS coupon_requests (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  email      TEXT NOT NULL REFERENCES mail_contacts(email) ON DELETE CASCADE,
  course     TEXT NOT NULL,
  code       TEXT NOT NULL,
  name       TEXT NOT NULL,
  url        TEXT NOT NULL,
  until      DATE NOT NULL,
  token      UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),  -- the emailed link
  optin      BOOLEAN NOT NULL DEFAULT FALSE,   -- box ticked, address not confirmed yet
  signed_in  BOOLEAN NOT NULL DEFAULT FALSE,
  is_test    BOOLEAN NOT NULL DEFAULT FALSE,   -- the admin's own test: takes no place, left out of the totals
  vid        TEXT NOT NULL DEFAULT '' CHECK (char_length(vid) <= 40),
  path       TEXT NOT NULL DEFAULT '' CHECK (char_length(path) <= 200),
  sends      INT  NOT NULL DEFAULT 0,
  tried_at   TIMESTAMPTZ,
  sent_at    TIMESTAMPTZ,
  error      TEXT NOT NULL DEFAULT '',
  opened_at  TIMESTAMPTZ,
  UNIQUE (email, course)
);
-- One row per tips/course email per person, so nobody can get the same one twice.
CREATE TABLE IF NOT EXISTS mail_sends (
  email   TEXT NOT NULL REFERENCES mail_contacts(email) ON DELETE CASCADE,
  kind    TEXT NOT NULL CHECK (kind IN ('tips','course')),
  course  TEXT NOT NULL DEFAULT '',            -- '' for kind 'course'
  status  TEXT NOT NULL DEFAULT 'sending' CHECK (status IN ('sending','sent')),
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (email, kind, course)
);
-- Every email handed to Resend (no address), to keep under its daily quota.
CREATE TABLE IF NOT EXISTS mail_log (
  id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_log_at_idx ON mail_log (at);
-- Rate limiting: a salted hash of the sender's IP address, removed after two days.
CREATE TABLE IF NOT EXISTS coupon_hits (
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS coupon_hits_idx ON coupon_hits (ip_hash, at);
CREATE TABLE IF NOT EXISTS mail_templates (
  kind    TEXT NOT NULL CHECK (kind IN ('coupon','tips','course')),
  course  TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 200),
  body    TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 8000),
  PRIMARY KEY (kind, course)
);
-- postal (address printed in emails 2 and 3), course_url (email 3), daily_max (emails per UTC day).
CREATE TABLE IF NOT EXISTS mail_settings (
  key   TEXT PRIMARY KEY CHECK (key IN ('postal','course_url','daily_max')),
  value TEXT NOT NULL CHECK (char_length(value) <= 300)
);
-- Resend's free plan allows 100 a day, shared with the sign-in codes: 70 leaves room for those.
INSERT INTO mail_settings (key, value) VALUES ('postal',''), ('course_url',''), ('daily_max','70') ON CONFLICT DO NOTHING;

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['coupon_offers','mail_contacts','coupon_requests','mail_sends','mail_log','coupon_hits','mail_templates','mail_settings'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- ---- for everyone ----
CREATE OR REPLACE FUNCTION coupon_is_live(o coupon_offers)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.active AND (now() AT TIME ZONE 'America/Los_Angeles')::date <= o.until
     AND (SELECT count(*) FROM coupon_requests r WHERE r.course = o.course AND r.url = o.url AND NOT r.is_test) < o.cap;
$$;
CREATE OR REPLACE FUNCTION coupon_live()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(json_agg(json_build_object('course', o.course, 'until', o.until) ORDER BY o.course), '[]'::json)
  FROM coupon_offers o WHERE coupon_is_live(o);
$$;
-- The emailed link. Opening it proves the address, so a ticked box takes effect here (once: a
-- later unsubscribe is not undone by opening the old link again).
CREATE OR REPLACE FUNCTION coupon_open(p_token UUID)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r coupon_requests;
BEGIN
  SELECT * INTO r FROM coupon_requests WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF r.optin THEN UPDATE mail_contacts SET optin_at = now(), unsub_at = NULL WHERE email = r.email; END IF;
  UPDATE coupon_requests SET opened_at = COALESCE(opened_at, now()), optin = FALSE WHERE id = r.id;
  RETURN json_build_object('url', r.url, 'code', r.code, 'live', (now() AT TIME ZONE 'America/Los_Angeles')::date <= r.until);
END $$;
CREATE OR REPLACE FUNCTION mail_unsub(p_token UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e TEXT;
BEGIN
  UPDATE mail_contacts SET unsub_at = now(), optin_at = NULL WHERE token = p_token RETURNING email INTO e;
  IF e IS NULL THEN RETURN FALSE; END IF;
  UPDATE coupon_requests SET optin = FALSE WHERE email = e;
  RETURN TRUE;
END $$;

-- ---- for the Edge Function only (service_role) ----
CREATE OR REPLACE FUNCTION mail_left()
RETURNS INT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(0, COALESCE((SELECT value::int FROM mail_settings WHERE key = 'daily_max' AND value ~ '^\d{1,6}$'), 70)
    - (SELECT count(*)::int FROM mail_log WHERE at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'));
$$;
-- Checks a request and records it. state: send (with the row to email), sent (already sent, nothing
-- to do), queued (daily limit reached: send later from /admin/), gone (no offer), busy, email.
-- p_test (the Edge Function sets it only for an admin): takes no place and skips the repeat limits.
CREATE OR REPLACE FUNCTION coupon_claim(p_email TEXT, p_course TEXT, p_optin BOOLEAN, p_signed BOOLEAN, p_vid TEXT, p_path TEXT, p_ip TEXT, p_test BOOLEAN)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e TEXT := lower(btrim(COALESCE(p_email,''))); o coupon_offers; r coupon_requests; have BOOLEAN;
BEGIN
  IF char_length(e) > 200 OR e !~ '^[a-z0-9_][a-z0-9._%+''-]*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' THEN RETURN json_build_object('state','email'); END IF;
  DELETE FROM coupon_hits WHERE at < now() - interval '2 days';
  IF p_ip <> '' AND NOT p_test THEN
    IF (SELECT count(*) FROM coupon_hits WHERE ip_hash = p_ip AND at > now() - interval '1 hour') >= 10
      OR (SELECT count(*) FROM coupon_hits WHERE ip_hash = p_ip AND at > now() - interval '1 day') >= 30 THEN RETURN json_build_object('state','busy'); END IF;
    INSERT INTO coupon_hits (ip_hash) VALUES (p_ip);
  END IF;
  -- One request per course at a time, so the cap cannot be passed by requests arriving together.
  PERFORM pg_advisory_xact_lock(hashtext('coupon:' || p_course));
  SELECT * INTO o FROM coupon_offers WHERE course = p_course;
  IF NOT FOUND OR NOT o.active OR (now() AT TIME ZONE 'America/Los_Angeles')::date > o.until THEN RETURN json_build_object('state','gone'); END IF;
  SELECT * INTO r FROM coupon_requests WHERE email = e AND course = p_course;
  -- A real request after a test starts over, so that it is counted.
  have := FOUND AND r.url = o.url AND (p_test OR NOT r.is_test);
  IF NOT have AND NOT p_test AND NOT coupon_is_live(o) THEN RETURN json_build_object('state','gone'); END IF;
  -- The same coupon again: at most 3 emails, 2 minutes apart.
  IF have AND NOT p_test AND (r.sends >= 3 OR r.tried_at > now() - interval '2 minutes') THEN RETURN json_build_object('state','sent'); END IF;
  -- Protects a stranger's inbox: at most 7 coupon emails to one address in a day.
  IF NOT p_test AND (SELECT count(*) FROM coupon_requests WHERE email = e AND NOT is_test AND tried_at > now() - interval '1 day') >= 7 THEN RETURN json_build_object('state','busy'); END IF;
  INSERT INTO mail_contacts (email) VALUES (e) ON CONFLICT DO NOTHING;
  IF p_optin AND p_signed THEN UPDATE mail_contacts SET optin_at = now(), unsub_at = NULL WHERE email = e; END IF;
  INSERT INTO coupon_requests (email, course, code, name, url, until, optin, signed_in, vid, path, is_test)
    VALUES (e, o.course, o.code, o.name, o.url, o.until, p_optin AND NOT p_signed, p_signed, left(COALESCE(p_vid,''),40), left(COALESCE(p_path,''),200), p_test)
    ON CONFLICT (email, course) DO UPDATE SET code = EXCLUDED.code, name = EXCLUDED.name, url = EXCLUDED.url, until = EXCLUDED.until,
      optin = coupon_requests.optin OR EXCLUDED.optin, signed_in = coupon_requests.signed_in OR EXCLUDED.signed_in,
      is_test = EXCLUDED.is_test,
      -- A new coupon for the same course starts over.
      created_at = CASE WHEN have THEN coupon_requests.created_at ELSE now() END,
      sends = CASE WHEN have THEN coupon_requests.sends ELSE 0 END,
      sent_at = CASE WHEN have THEN coupon_requests.sent_at END,
      opened_at = CASE WHEN have THEN coupon_requests.opened_at END;
  IF mail_left() <= 0 THEN
    UPDATE coupon_requests SET error = CASE WHEN sent_at IS NULL THEN 'queued' ELSE '' END WHERE email = e AND course = p_course;
    RETURN json_build_object('state','queued');
  END IF;
  UPDATE coupon_requests SET tried_at = now(), sends = sends + 1, error = '' WHERE email = e AND course = p_course RETURNING * INTO r;
  INSERT INTO mail_log (kind) VALUES ('coupon');
  RETURN json_build_object('state','send','row',row_to_json(r));
END $$;
-- Coupon emails that were queued or failed, for "Send waiting coupons" in /admin/.
CREATE OR REPLACE FUNCTION coupon_claim_waiting(p_limit INT)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE out JSON; n INT := LEAST(GREATEST(p_limit,0), mail_left());
BEGIN
  WITH pick AS (SELECT id FROM coupon_requests
      WHERE sent_at IS NULL AND (tried_at IS NULL OR tried_at < now() - interval '2 minutes') AND (now() AT TIME ZONE 'America/Los_Angeles')::date <= until
      ORDER BY created_at LIMIT n FOR UPDATE SKIP LOCKED),
    up AS (UPDATE coupon_requests c SET tried_at = now(), sends = sends + 1, error = '' FROM pick WHERE c.id = pick.id RETURNING c.*),
    lg AS (INSERT INTO mail_log (kind) SELECT 'coupon' FROM up)
  SELECT COALESCE(json_agg(row_to_json(up)), '[]'::json) INTO out FROM up;
  RETURN out;
END $$;
CREATE OR REPLACE FUNCTION coupon_result(p_id BIGINT, p_error TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE coupon_requests SET sent_at = CASE WHEN p_error = '' THEN now() ELSE sent_at END, error = left(p_error, 200) WHERE id = p_id;
$$;
CREATE OR REPLACE FUNCTION mail_template(p_kind TEXT, p_course TEXT)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT row_to_json(t) FROM mail_templates t WHERE kind = p_kind AND course IN (p_course, '') ORDER BY course DESC LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION mail_log_test()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN IF mail_left() <= 0 THEN RETURN FALSE; END IF; INSERT INTO mail_log (kind) VALUES ('test'); RETURN TRUE; END $$;
-- Reserves emails 2 or 3 for the chosen people, skipping anyone who may not or need not get it.
-- A reservation left 'sending' by a crash can be taken again after 10 minutes.
CREATE OR REPLACE FUNCTION mail_claim(p_kind TEXT, p_course TEXT, p_emails TEXT[])
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE out JSON; c TEXT := CASE WHEN p_kind = 'course' THEN '' ELSE p_course END;
BEGIN
  IF p_kind NOT IN ('tips','course') THEN RETURN json_build_object('error','Unknown email.'); END IF;
  IF COALESCE((SELECT btrim(value) FROM mail_settings WHERE key = 'postal'),'') = '' THEN RETURN json_build_object('error','Add your postal address in Settings first.'); END IF;
  IF p_kind = 'course' AND COALESCE((SELECT btrim(value) FROM mail_settings WHERE key = 'course_url'),'') = '' THEN RETURN json_build_object('error','Add the new course link in Settings first.'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('mail_claim'));
  WITH who AS (
      SELECT m.email, m.token FROM mail_contacts m
      WHERE m.email = ANY (p_emails) AND m.optin_at IS NOT NULL AND m.unsub_at IS NULL
        AND (p_kind = 'course' OR EXISTS (SELECT 1 FROM coupon_requests r WHERE r.email = m.email AND r.course = p_course AND r.sent_at IS NOT NULL))
        AND NOT EXISTS (SELECT 1 FROM mail_sends s WHERE s.email = m.email AND s.kind = p_kind AND s.course = c
          AND (s.status = 'sent' OR s.at > now() - interval '10 minutes'))
      ORDER BY m.created_at LIMIT mail_left()),
    ins AS (INSERT INTO mail_sends (email, kind, course) SELECT email, p_kind, c FROM who
      ON CONFLICT (email, kind, course) DO UPDATE SET status = 'sending', at = now() RETURNING email),
    lg AS (INSERT INTO mail_log (kind) SELECT p_kind FROM ins)
  SELECT json_build_object('rows', COALESCE(json_agg(json_build_object('email', w.email, 'token', w.token, 'code', r.code, 'name', r.name, 'url', r.url)), '[]'::json))
    INTO out FROM who w JOIN ins USING (email) LEFT JOIN coupon_requests r ON r.email = w.email AND r.course = p_course;
  RETURN out;
END $$;
CREATE OR REPLACE FUNCTION mail_result(p_kind TEXT, p_course TEXT, p_email TEXT, p_ok BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c TEXT := CASE WHEN p_kind = 'course' THEN '' ELSE p_course END;
BEGIN
  IF p_ok THEN UPDATE mail_sends SET status = 'sent', at = now() WHERE email = p_email AND kind = p_kind AND course = c;
  ELSE DELETE FROM mail_sends WHERE email = p_email AND kind = p_kind AND course = c AND status = 'sending'; END IF;
END $$;
CREATE OR REPLACE FUNCTION mail_setting(p_key TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT value FROM mail_settings WHERE key = p_key; $$;

-- ---- for the admin page (each returns nothing or false unless is_admin()) ----
-- coupon_admin() is in section 9.
CREATE OR REPLACE FUNCTION coupon_save(p_course TEXT, p_code TEXT, p_name TEXT, p_url TEXT, p_until DATE, p_cap INT, p_active BOOLEAN)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  INSERT INTO coupon_offers (course, code, name, url, until, cap, active) VALUES (p_course, p_code, p_name, p_url, p_until, p_cap, p_active)
    ON CONFLICT (course) DO UPDATE SET code=EXCLUDED.code, name=EXCLUDED.name, url=EXCLUDED.url, until=EXCLUDED.until, cap=EXCLUDED.cap, active=EXCLUDED.active, updated_at=now();
  RETURN TRUE;
END $$;
CREATE OR REPLACE FUNCTION mail_template_save(p_kind TEXT, p_course TEXT, p_subject TEXT, p_body TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  INSERT INTO mail_templates VALUES (p_kind, p_course, p_subject, p_body) ON CONFLICT (kind, course) DO UPDATE SET subject=EXCLUDED.subject, body=EXCLUDED.body;
  RETURN TRUE;
END $$;
CREATE OR REPLACE FUNCTION mail_setting_save(p_key TEXT, p_value TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  IF p_key = 'daily_max' AND p_value !~ '^\d{1,6}$' THEN RETURN FALSE; END IF;
  IF p_key = 'course_url' AND p_value <> '' AND p_value !~ '^https://www\.udemy\.com/course/' THEN RETURN FALSE; END IF;
  UPDATE mail_settings SET value = btrim(p_value) WHERE key = p_key;
  RETURN FOUND;
END $$;
-- Deletion request: removes the address and everything recorded with it.
CREATE OR REPLACE FUNCTION mail_forget(p_email TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN IF NOT is_admin() THEN RETURN FALSE; END IF; DELETE FROM mail_contacts WHERE email = lower(btrim(p_email)); RETURN FOUND; END $$;

-- "Delete my account" also removes coupon requests made with the account's address.
CREATE OR REPLACE FUNCTION delete_my_account()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  DELETE FROM mail_contacts WHERE email = (SELECT lower(email) FROM auth.users WHERE id = auth.uid());
  DELETE FROM auth.users WHERE id = auth.uid();
END $$;

-- Functions are open to everyone by default in Postgres, so close the private ones by name.
REVOKE ALL ON FUNCTION coupon_is_live(coupon_offers), mail_left(), coupon_claim(TEXT,TEXT,BOOLEAN,BOOLEAN,TEXT,TEXT,TEXT,BOOLEAN), coupon_claim_waiting(INT), coupon_result(BIGINT,TEXT),
  mail_template(TEXT,TEXT), mail_log_test(), mail_claim(TEXT,TEXT,TEXT[]), mail_result(TEXT,TEXT,TEXT,BOOLEAN), mail_setting(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION mail_left(), coupon_claim(TEXT,TEXT,BOOLEAN,BOOLEAN,TEXT,TEXT,TEXT,BOOLEAN), coupon_claim_waiting(INT), coupon_result(BIGINT,TEXT),
  mail_template(TEXT,TEXT), mail_log_test(), mail_claim(TEXT,TEXT,TEXT[]), mail_result(TEXT,TEXT,TEXT,BOOLEAN), mail_setting(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION coupon_live(), coupon_open(UUID), mail_unsub(UUID), coupon_save(TEXT,TEXT,TEXT,TEXT,DATE,INT,BOOLEAN),
  mail_template_save(TEXT,TEXT,TEXT,TEXT), mail_setting_save(TEXT,TEXT), mail_forget(TEXT) TO anon, authenticated;

-- Starting texts; edit them in /admin/ (re-running this file keeps your edits). Blank lines make
-- paragraphs, "- " a list, **bold**; {{code}} {{name}} {{until}} are filled in; {{button:Label}}
-- is the link. The footer, unsubscribe link and postal address are added automatically.
INSERT INTO mail_templates (kind, course, subject, body) VALUES
('coupon','','Your free Udemy coupon for {{code}}',
'Hi there,

Here is your free coupon for the {{name}} practice tests on Udemy:

{{button:Enroll free on Udemy}}

It works for the first 100 people, until {{until}}, so enroll today even if you plan to study later. Once you enroll, the course stays in your Udemy account.

**Where to start:** take Practice Test 1 under timed conditions before you read any explanations. Your result will show which domains need the most work.

After Test 1, please leave an honest rating on Udemy. It helps other learners decide whether the course is right for them.

If the coupon has run out or something is not working, just reply to this email.

Good luck with your exam,
Prakash
TopicReady'),
('course','','New course: Set Up Claude Code the Right Way',
'Hi there,

I have published a new course on Udemy: **Set Up Claude Code the Right Way: Solo, Team and Enterprise**.

It covers how to install, configure, secure and roll out Claude Code, from one developer to the whole organization. It is an unofficial course.

{{button:Enroll free on Udemy}}

Free places are limited, so enroll now if you would like one.

Best,
Prakash
TopicReady')
ON CONFLICT DO NOTHING;
INSERT INTO mail_templates (kind, course, subject, body)
SELECT 'tips', v.c, 'Two {{code}} exam traps to know before Practice Test 1',
'Hi there,

Two traps catch many people preparing for {{code}}:

' || v.a || '

' || v.b || '

Practice Test 1 will show you where you stand. Take it in one sitting with the timer on, then read the explanations for everything you missed.

{{button:Open the course on Udemy}}

If you have already finished Test 1, an honest rating on Udemy helps other learners decide whether the course is right for them.

Best,
Prakash
TopicReady'
FROM (VALUES
 ('ccao-f','**1. Reaching for a bigger model.** When a draft is generic or wrong, the request is usually missing facts. A stronger model cannot supply information you never gave it.','**2. Asking Claude to confirm itself.** "Are you sure?" is not verification, and neither is regenerating the answer. Check it against a source outside the output.'),
 ('ccdv-f','**1. Batch for a live chat.** Batch processing halves the cost, but results can take hours. It never fits a user who is waiting for a reply.','**2. Agents everywhere.** A nightly job that classifies 50,000 tickets is one fixed step. A batch workflow is cheaper and easier to test than an agent per ticket.'),
 ('ccdv-p','**1. "Tell the agent to ask first."** An approval rule in the system prompt is only advice, and a confused turn can skip it. When money or data is at stake, enforce the limit outside the prompt.','**2. Treating rewind as version control.** Claude Code checkpoints cover edits made with its file tools, not files changed by shell commands. Commit at safe points.'),
 ('ccar-f','**1. Reading the text to decide when to stop.** Phrases such as "I''m done" are not a signal. Claude often writes text and requests a tool in the same response, so check the stop reason.','**2. Rewording the prompt when a coordinator will not delegate.** Check its allowed tools first. If the subagent tool is missing, no wording will fix it.'),
 ('ccar-p-v2','**1. Confidence as the gate.** Letting the model decide when it needs a person, from its own confidence score, is not a control for high-stakes steps.','**2. "The agent can handle anything."** When a scenario lists fixed steps, audit needs or tight latency, the agent option is almost always the wrong one.'),
 ('aif-c01','**1. Textract or Rekognition?** Fields and tables from an invoice mean Textract. Objects, faces or unsafe images mean Rekognition.','**2. Temperature zero as a fact check.** A low temperature makes answers more consistent, not more accurate. Grounding and review are what address accuracy.'),
 ('gail','**1. Understanding is not generating.** Gemini can describe or summarize a video. Veo creates new video, and Imagen creates new images.','**2. Prompt tuning is not fine-tuning.** Fine-tuning changes the model''s weights. Prompt tuning leaves them frozen and learns only a small prompt.')
) AS v(c,a,b) ON CONFLICT DO NOTHING;

-- ============================================
-- 9. TIPS AND COURSE NEWS FOR SITE ACCOUNTS (2026-12-28)
-- New accounts are asked once, after their first sign-in, whether they want study tips and course
-- news; anyone signed in can change it in the account menu. The answer lives in mail_contacts with
-- the coupon opt-ins, so one unsubscribe stops everything. Accounts made before 29 December 2026
-- (India time) are not asked and count as not opted in (Prakash).
-- ============================================
ALTER TABLE mail_contacts ADD COLUMN IF NOT EXISTS asked_at TIMESTAMPTZ;  -- when they answered on the site
-- {on, ask} for the signed-in account; nothing for anyone else.
CREATE OR REPLACE FUNCTION mail_pref()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT json_build_object('on', m.optin_at IS NOT NULL AND m.unsub_at IS NULL,
    'ask', u.created_at >= '2026-12-28 18:30:00+00' AND m.asked_at IS NULL AND m.optin_at IS NULL AND m.unsub_at IS NULL)
  FROM auth.users u LEFT JOIN mail_contacts m ON m.email = lower(u.email)
  WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL;
$$;
CREATE OR REPLACE FUNCTION mail_pref_set(p_on BOOLEAN)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE e TEXT := (SELECT lower(email) FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL);
BEGIN
  IF COALESCE(e,'') = '' OR p_on IS NULL THEN RETURN FALSE; END IF;
  INSERT INTO mail_contacts (email) VALUES (e) ON CONFLICT DO NOTHING;
  IF p_on THEN
    UPDATE mail_contacts SET asked_at = now(), optin_at = COALESCE(optin_at, now()), unsub_at = NULL WHERE email = e;
  ELSE
    UPDATE mail_contacts SET asked_at = now(), unsub_at = CASE WHEN optin_at IS NOT NULL THEN now() ELSE unsub_at END, optin_at = NULL WHERE email = e;
    UPDATE coupon_requests SET optin = FALSE WHERE email = e;  -- a ticked box not confirmed yet
  END IF;
  RETURN TRUE;
END $$;
CREATE OR REPLACE FUNCTION coupon_admin()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'offers', COALESCE((SELECT json_agg(json_build_object('course',o.course,'code',o.code,'url',o.url,'until',o.until,'cap',o.cap,'active',o.active,
        'used',(SELECT count(*) FROM coupon_requests r WHERE r.course=o.course AND r.url=o.url AND NOT r.is_test),'live',coupon_is_live(o)) ORDER BY o.course) FROM coupon_offers o), '[]'::json),
    'requests', COALESCE((SELECT json_agg(x ORDER BY x.created_at DESC) FROM (
        SELECT r.created_at, r.email, r.course, r.code, r.sent_at, r.error, r.opened_at, r.signed_in, r.is_test,
          CASE WHEN m.unsub_at IS NOT NULL THEN 'unsubscribed' WHEN m.optin_at IS NOT NULL THEN 'yes' WHEN r.optin THEN 'unconfirmed' ELSE 'no' END AS optin,
          (SELECT s.at FROM mail_sends s WHERE s.email=r.email AND s.kind='tips' AND s.course=r.course) AS tips_at,
          (SELECT s.at FROM mail_sends s WHERE s.email=r.email AND s.kind='course') AS course_at
        FROM coupon_requests r JOIN mail_contacts m ON m.email=r.email ORDER BY r.created_at DESC LIMIT 5000) x), '[]'::json),
    -- Site accounts that said yes and never asked for a coupon (email 3 only).
    'members', COALESCE((SELECT json_agg(json_build_object('email',m.email,'optin_at',m.optin_at,
        'course_at',(SELECT s.at FROM mail_sends s WHERE s.email=m.email AND s.kind='course')) ORDER BY m.optin_at DESC)
        FROM mail_contacts m WHERE m.optin_at IS NOT NULL AND m.unsub_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM coupon_requests r WHERE r.email=m.email)), '[]'::json),
    'templates', (SELECT json_agg(t ORDER BY t.kind, t.course) FROM mail_templates t),
    'settings', (SELECT json_object_agg(key, value) FROM mail_settings),
    'left', mail_left()) END;
$$;
REVOKE ALL ON FUNCTION mail_pref(), mail_pref_set(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mail_pref(), mail_pref_set(BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION coupon_admin() TO anon, authenticated;

-- ============================================
-- 10. REGISTERED USERS FOR THE ADMIN PAGE (2026-12-28)
-- The list under /admin/ > Users and coupons. Returns nothing unless is_admin().
-- ============================================
CREATE OR REPLACE FUNCTION account_list()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT CASE WHEN is_admin() THEN COALESCE((SELECT json_agg(x ORDER BY x.created_at DESC) FROM (
    SELECT u.email, u.created_at, u.last_sign_in_at, u.raw_app_meta_data->>'provider' AS provider,
      (SELECT max(p.updated_at) FROM user_progress p WHERE p.user_id = u.id) AS progress_at,
      (SELECT count(*) FROM coupon_requests r WHERE r.email = lower(u.email) AND NOT r.is_test) AS coupons,
      CASE WHEN m.unsub_at IS NOT NULL THEN 'unsubscribed' WHEN m.optin_at IS NOT NULL THEN 'yes'
        WHEN EXISTS (SELECT 1 FROM coupon_requests r WHERE r.email = m.email AND r.optin) THEN 'unconfirmed'
        WHEN m.asked_at IS NOT NULL THEN 'no' ELSE 'not asked' END AS optin
    FROM auth.users u LEFT JOIN mail_contacts m ON m.email = lower(u.email)
    ORDER BY u.created_at DESC LIMIT 10000) x), '[]'::json) END;
$$;
REVOKE ALL ON FUNCTION account_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION account_list() TO anon, authenticated;

-- ============================================
-- 11. FEEDBACK CONVERSATIONS (2026-12-29)
-- The admin answers feedback from /admin/ > Feedback and the sender can write back, without an email
-- address: the thread belongs to the browser that sent the feedback (feedback.vid, a random 96-bit code
-- known only to that browser and the admin). No table access through the API; the functions below check
-- the browser ID or is_admin(). A visitor can write only in a thread the admin has answered, and at most
-- 5 messages in a row. Needs section 6. Safe to re-run.
-- ============================================
CREATE TABLE IF NOT EXISTS feedback_msgs (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  feedback_id BIGINT NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
  from_admin  BOOLEAN NOT NULL,
  body        TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  seen_at     TIMESTAMPTZ            -- admin messages only: when the visitor opened the thread
);
CREATE INDEX IF NOT EXISTS feedback_msgs_fb_idx ON feedback_msgs (feedback_id, id);
ALTER TABLE feedback_msgs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON feedback_msgs FROM anon, authenticated;

-- Visitor: how many of the admin's messages this browser has not opened yet (the Feedback button's label).
CREATE OR REPLACE FUNCTION feedback_unread(p_vid TEXT)
RETURNS INT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN p_vid ~ '^[0-9a-f]{24}$' THEN (
    SELECT count(*)::int FROM feedback_msgs m JOIN feedback f ON f.id = m.feedback_id
    WHERE f.vid = p_vid AND m.from_admin AND m.seen_at IS NULL) ELSE 0 END;
$$;
-- Visitor: this browser's answered feedback with all messages; p_seen marks the answers as seen.
CREATE OR REPLACE FUNCTION feedback_threads(p_vid TEXT, p_seen BOOLEAN DEFAULT FALSE)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_vid IS NULL OR p_vid !~ '^[0-9a-f]{24}$' THEN RETURN '[]'::json; END IF;
  IF p_seen THEN
    UPDATE feedback_msgs m SET seen_at = now() FROM feedback f
    WHERE f.id = m.feedback_id AND f.vid = p_vid AND m.from_admin AND m.seen_at IS NULL;
  END IF;
  RETURN COALESCE((SELECT json_agg(json_build_object('id', t.id, 'at', t.created_at, 'area', t.area, 'message', t.message, 'msgs', t.msgs) ORDER BY t.last DESC)
    FROM (SELECT f.id, f.created_at, f.area, f.message, max(m.id) AS last,
            json_agg(json_build_object('id', m.id, 'admin', m.from_admin, 'body', m.body, 'at', m.created_at) ORDER BY m.id) AS msgs
          FROM feedback f JOIN feedback_msgs m ON m.feedback_id = f.id
          WHERE f.vid = p_vid GROUP BY f.id ORDER BY max(m.id) DESC LIMIT 20) t), '[]'::json);
END;
$$;
-- Visitor: write back. 'ok', 'wait' (5 in a row without an answer) or 'no'. Puts the item back under New.
CREATE OR REPLACE FUNCTION feedback_say(p_vid TEXT, p_id BIGINT, p_body TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE last_admin BIGINT;
BEGIN
  IF p_vid IS NULL OR p_vid !~ '^[0-9a-f]{24}$' OR char_length(btrim(COALESCE(p_body,''))) NOT BETWEEN 1 AND 2000 THEN RETURN 'no'; END IF;
  -- The row lock makes parallel requests queue, so the limit below holds.
  PERFORM 1 FROM feedback WHERE id = p_id AND vid = p_vid FOR UPDATE;
  IF NOT FOUND THEN RETURN 'no'; END IF;
  SELECT max(id) INTO last_admin FROM feedback_msgs WHERE feedback_id = p_id AND from_admin;
  IF last_admin IS NULL THEN RETURN 'no'; END IF;
  IF (SELECT count(*) FROM feedback_msgs WHERE feedback_id = p_id AND id > last_admin) >= 5 THEN RETURN 'wait'; END IF;
  INSERT INTO feedback_msgs (feedback_id, from_admin, body) VALUES (p_id, FALSE, btrim(p_body));
  UPDATE feedback SET status = 'new' WHERE id = p_id;
  RETURN 'ok';
END;
$$;
-- Admin panel: answer an item. It moves to done and comes back as new when the visitor writes again.
CREATE OR REPLACE FUNCTION feedback_reply(p_id BIGINT, p_body TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() OR char_length(btrim(COALESCE(p_body,''))) NOT BETWEEN 1 AND 2000 THEN RETURN FALSE; END IF;
  UPDATE feedback SET status = 'done' WHERE id = p_id AND vid ~ '^[0-9a-f]{24}$';
  IF NOT FOUND THEN RETURN FALSE; END IF;
  INSERT INTO feedback_msgs (feedback_id, from_admin, body) VALUES (p_id, TRUE, btrim(p_body));
  RETURN TRUE;
END;
$$;
-- feedback_list (section 6) with each item's messages.
CREATE OR REPLACE FUNCTION feedback_list(p_days INT DEFAULT 365)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN COALESCE((
    SELECT json_agg(f ORDER BY f.created_at DESC) FROM (
      SELECT x.id, x.created_at, x.path, x.page_title, x.area, x.rating, x.category, x.message, x.email, x.status, x.quote,
             x.vid, x.is_test,
             CASE WHEN x.vid = '' THEN 0 ELSE (SELECT count(*) FROM feedback y WHERE y.vid = x.vid AND NOT y.is_test) END AS vid_rows,
             CASE WHEN x.vid = '' THEN 0 ELSE (SELECT count(DISTINCT (v.visited_at AT TIME ZONE 'Asia/Kolkata')::date) FROM visits v WHERE v.vid = x.vid) END AS vid_days,
             COALESCE((SELECT json_agg(json_build_object('id', m.id, 'admin', m.from_admin, 'body', m.body, 'at', m.created_at, 'seen', m.seen_at) ORDER BY m.id)
               FROM feedback_msgs m WHERE m.feedback_id = x.id), '[]'::json) AS msgs
      FROM feedback x WHERE x.created_at > now() - make_interval(days => p_days)
      ORDER BY x.created_at DESC LIMIT 500) f), '[]'::json) END;
$$;
GRANT EXECUTE ON FUNCTION feedback_unread(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION feedback_threads(TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION feedback_say(TEXT, BIGINT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION feedback_reply(BIGINT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION feedback_list(INT) TO anon, authenticated;

-- ============================================
-- 12. DELETE FEEDBACK (2026-12-30): for spam, own tests and deletion requests (privacy page)
-- Admins only, one item at a time. Its conversation goes with it (ON DELETE CASCADE in section 11).
-- Until this has been run, the admin page shows no Delete button (it asks with id 0, which deletes nothing).
-- ============================================
CREATE OR REPLACE FUNCTION feedback_delete(p_id BIGINT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  DELETE FROM feedback WHERE id = p_id;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION feedback_delete(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION feedback_delete(BIGINT) TO anon, authenticated;

-- ============================================
-- 13. LIMITS ON WHAT THE PUBLIC CAN WRITE (2026-12-30)
-- visits, outbound_clicks and feedback take rows from anyone, so the database sets the time and the
-- number of each row, shortens over-long text and stops at the limits below. Rows over a limit are
-- dropped without an error for visits and clicks; feedback answers 429, so the form can say it was
-- not sent. Saved progress has a limit per account. Needs sections 1 to 7. Safe to re-run.
-- If real traffic ever comes near a limit, raise the number here and run this section again.
-- ============================================
-- Senders may fill only these columns: never id, the time, is_test or status.
REVOKE ALL ON visits, outbound_clicks, feedback FROM anon, authenticated;
GRANT INSERT (page, ua, exam, path, src, campaign, ref, vid) ON visits TO anon, authenticated;
GRANT INSERT (target, coupon, url, path, vid, ua) ON outbound_clicks TO anon, authenticated;
GRANT INSERT (path, page_title, area, rating, category, message, email, ua, quote, vid) ON feedback TO anon, authenticated;
CREATE INDEX IF NOT EXISTS outbound_clicks_at_idx  ON outbound_clicks (clicked_at);
CREATE INDEX IF NOT EXISTS outbound_clicks_vid_idx ON outbound_clicks (vid);
CREATE INDEX IF NOT EXISTS feedback_at_idx         ON feedback (created_at);

-- A page address on this site ('/...'), or '' for anything else: javascript:, //other.site, line breaks.
CREATE OR REPLACE FUNCTION site_path(p TEXT, n INT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN left(p, n) ~ '^/([^/\\[:cntrl:]][^[:cntrl:]]*)?$' THEN left(p, n) ELSE '' END;
$$;
CREATE OR REPLACE FUNCTION site_vid(p TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN p ~ '^[0-9a-f]{24}$' THEN p ELSE '' END; $$;

-- Visits: 200 an hour from one browser, 2,000 an hour and 10,000 in 24 hours in all.
-- The lock makes parallel requests queue, so the limits hold.
CREATE OR REPLACE FUNCTION visits_before_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(713001);
  NEW.visited_at := now();
  NEW.page := left(COALESCE(NEW.page, ''), 60);         NEW.ua   := left(COALESCE(NEW.ua, ''), 200);
  NEW.exam := left(COALESCE(NEW.exam, 'ccar-f'), 40);   NEW.path := site_path(NEW.path, 200);
  NEW.src  := left(COALESCE(NEW.src, ''), 40);          NEW.campaign := left(COALESCE(NEW.campaign, ''), 60);
  NEW.ref  := left(COALESCE(NEW.ref, ''), 80);          NEW.vid  := site_vid(NEW.vid);
  IF (NEW.vid <> '' AND (SELECT count(*) FROM (SELECT 1 FROM visits WHERE vid = NEW.vid AND visited_at > now() - interval '1 hour' LIMIT 200) t) >= 200)
    OR (SELECT count(*) FROM (SELECT 1 FROM visits WHERE visited_at > now() - interval '1 hour' LIMIT 2000) t) >= 2000
    OR (SELECT count(*) FROM (SELECT 1 FROM visits WHERE visited_at > now() - interval '24 hours' LIMIT 10000) t) >= 10000
  THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS visits_before_insert ON visits;
CREATE TRIGGER visits_before_insert BEFORE INSERT ON visits FOR EACH ROW EXECUTE FUNCTION visits_before_insert();

-- Course and article clicks: 60 an hour from one browser, 500 an hour and 2,000 in 24 hours in all.
CREATE OR REPLACE FUNCTION clicks_before_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(713002);
  NEW.clicked_at := now(); NEW.path := site_path(NEW.path, 200); NEW.vid := site_vid(NEW.vid);
  IF (NEW.vid <> '' AND (SELECT count(*) FROM (SELECT 1 FROM outbound_clicks WHERE vid = NEW.vid AND clicked_at > now() - interval '1 hour' LIMIT 60) t) >= 60)
    OR (SELECT count(*) FROM (SELECT 1 FROM outbound_clicks WHERE clicked_at > now() - interval '1 hour' LIMIT 500) t) >= 500
    OR (SELECT count(*) FROM (SELECT 1 FROM outbound_clicks WHERE clicked_at > now() - interval '24 hours' LIMIT 2000) t) >= 2000
  THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS clicks_before_insert ON outbound_clicks;
CREATE TRIGGER clicks_before_insert BEFORE INSERT ON outbound_clicks FOR EACH ROW EXECUTE FUNCTION clicks_before_insert();

-- Feedback: a second item from the same browser within 60 seconds is dropped (double clicks, several
-- tabs); then 20 in 24 hours from one browser, 10 in 24 hours without a browser ID, 40 an hour and
-- 150 in 24 hours in all. is_test comes from admin_vids (section 4); the sender cannot set it.
CREATE OR REPLACE FUNCTION feedback_before_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(713003);
  NEW.created_at := now(); NEW.path := site_path(NEW.path, 300); NEW.vid := site_vid(NEW.vid);
  IF NEW.vid <> '' AND EXISTS (SELECT 1 FROM feedback WHERE vid = NEW.vid AND created_at > now() - interval '60 seconds') THEN
    RETURN NULL;
  END IF;
  IF (SELECT count(*) FROM feedback WHERE vid = NEW.vid AND created_at > now() - interval '24 hours') >= (CASE WHEN NEW.vid = '' THEN 10 ELSE 20 END)
    OR (SELECT count(*) FROM feedback WHERE created_at > now() - interval '1 hour') >= 40
    OR (SELECT count(*) FROM feedback WHERE created_at > now() - interval '24 hours') >= 150
  THEN RAISE EXCEPTION 'too much feedback, try again later' USING ERRCODE = 'PT429'; END IF;
  NEW.is_test := NEW.vid <> '' AND EXISTS (SELECT 1 FROM admin_vids WHERE vid = NEW.vid);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS feedback_before_insert ON feedback;
CREATE TRIGGER feedback_before_insert BEFORE INSERT ON feedback FOR EACH ROW EXECUTE FUNCTION feedback_before_insert();

-- Saved progress: at most 60 rows and 5 MB per account. An exam uses 2 rows of a few tens of KB, so
-- this leaves room for about 30 exams without a list of exam names to maintain.
CREATE OR REPLACE FUNCTION progress_before_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n BIGINT; b BIGINT;
BEGIN
  PERFORM pg_advisory_xact_lock(713004, hashtext(NEW.user_id::text));
  SELECT count(*), COALESCE(sum(pg_column_size(data)), 0) INTO n, b FROM user_progress WHERE user_id = NEW.user_id AND key <> NEW.key;
  IF n >= 60 OR b + pg_column_size(NEW.data) > 5000000 THEN
    RAISE EXCEPTION 'saved progress is over the limit for one account' USING ERRCODE = 'PT413';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS progress_before_write ON user_progress;
CREATE TRIGGER progress_before_write BEFORE INSERT OR UPDATE ON user_progress FOR EACH ROW EXECUTE FUNCTION progress_before_write();
-- Trigger functions cannot be called through the API; close the helpers' door as well.
REVOKE ALL ON FUNCTION site_path(TEXT, INT), site_vid(TEXT) FROM PUBLIC, anon, authenticated;

-- ============================================
-- 14. SITE MESSAGES (2026-12-30): the bar under the header, the /messages/ page and the Messages tab of /admin/
-- Admins write messages; everyone reads the ones that have started, for 90 days after they end. Dates are
-- whole days, India time. A message for signed-in users is shown only to them, but its text is public.
-- rev goes up when an edited message should be shown again to people who closed it.
-- Needs section 13 (site_path). Safe to re-run.
-- ============================================
CREATE TABLE IF NOT EXISTS site_messages (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  body       TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 3 AND 240),
  url        TEXT NOT NULL DEFAULT '' CHECK (char_length(url) <= 300),
  link       TEXT NOT NULL DEFAULT '' CHECK (char_length(link) <= 40),
  kind       TEXT NOT NULL DEFAULT 'info' CHECK (kind IN ('important','info')),
  aud        TEXT NOT NULL DEFAULT 'all' CHECK (aud ~ '^[a-z0-9-]{2,40}$'),   -- 'all', 'account' (signed in) or an exam id
  starts_on  DATE NOT NULL,
  ends_on    DATE NOT NULL CHECK (ends_on >= starts_on),                      -- last day it is shown
  ended_at   TIMESTAMPTZ,                                                     -- "End now"
  rev        INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE site_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON site_messages FROM anon, authenticated;

CREATE OR REPLACE FUNCTION site_messages_list()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH d AS (SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date AS today)
  SELECT COALESCE(json_agg(m ORDER BY m.live DESC, m."from" DESC, m.id DESC), '[]'::json) FROM (
    SELECT id, rev, body, url, link, kind, aud, starts_on AS "from",
           LEAST(ends_on, (ended_at AT TIME ZONE 'Asia/Kolkata')::date) AS "to",
           ended_at IS NULL AND ends_on >= today AS live
    FROM site_messages, d
    WHERE starts_on <= today AND LEAST(ends_on, (ended_at AT TIME ZONE 'Asia/Kolkata')::date) >= today - 90
    ORDER BY live DESC, starts_on DESC, id DESC LIMIT 50) m;
$$;
-- Admin page: every message, with its state.
CREATE OR REPLACE FUNCTION site_message_admin()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN COALESCE((SELECT json_agg(m ORDER BY m.id DESC) FROM (
    SELECT id, rev, body, url, link, kind, aud, starts_on, ends_on, updated_at,
           CASE WHEN ended_at IS NOT NULL OR ends_on < (now() AT TIME ZONE 'Asia/Kolkata')::date THEN 'ended'
                WHEN starts_on > (now() AT TIME ZONE 'Asia/Kolkata')::date THEN 'planned' ELSE 'live' END AS state
    FROM site_messages ORDER BY id DESC LIMIT 200) m), '[]'::json) END;
$$;
-- Admin page: add (p_id null) or change a message. Returns its id, or null when it was not saved.
CREATE OR REPLACE FUNCTION site_message_save(p_id BIGINT, p_body TEXT, p_url TEXT, p_link TEXT, p_kind TEXT, p_aud TEXT, p_from DATE, p_to DATE, p_again BOOLEAN)
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r BIGINT; u TEXT := btrim(COALESCE(p_url, ''));
BEGIN
  IF NOT is_admin() THEN RETURN NULL; END IF;
  IF u <> '' AND site_path(u, 300) <> u AND u !~ '^https://[^[:cntrl:][:space:]]+$' THEN RAISE EXCEPTION 'link must start with / or https://'; END IF;
  IF p_id IS NULL THEN
    INSERT INTO site_messages (body, url, link, kind, aud, starts_on, ends_on)
    VALUES (btrim(p_body), u, btrim(COALESCE(p_link, '')), p_kind, p_aud, p_from, p_to) RETURNING id INTO r;
  ELSE
    UPDATE site_messages SET body = btrim(p_body), url = u, link = btrim(COALESCE(p_link, '')), kind = p_kind, aud = p_aud,
      starts_on = p_from, ends_on = p_to, ended_at = NULL, rev = rev + (CASE WHEN p_again THEN 1 ELSE 0 END), updated_at = now()
    WHERE id = p_id RETURNING id INTO r;
  END IF;
  RETURN r;
END;
$$;
CREATE OR REPLACE FUNCTION site_message_end(p_id BIGINT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RETURN FALSE; END IF;
  UPDATE site_messages SET ended_at = now(), updated_at = now() WHERE id = p_id AND ended_at IS NULL;
  RETURN FOUND;
END;
$$;
-- Removes a message everywhere, the list of past messages included.
CREATE OR REPLACE FUNCTION site_message_delete(p_id BIGINT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN IF NOT is_admin() THEN RETURN FALSE; END IF; DELETE FROM site_messages WHERE id = p_id; RETURN FOUND; END;
$$;
REVOKE ALL ON FUNCTION site_messages_list(), site_message_admin(), site_message_save(BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, DATE, BOOLEAN),
  site_message_end(BIGINT), site_message_delete(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION site_messages_list(), site_message_admin(), site_message_save(BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, DATE, BOOLEAN),
  site_message_end(BIGINT), site_message_delete(BIGINT) TO anon, authenticated;

-- ============================================
-- 15. BACKUP RUNS
-- One row per database backup, written by the weekly backup job, which signs in to the database itself.
-- Shown in the admin page. Nobody can read or write it through the API. Safe to re-run.
-- ============================================
CREATE TABLE IF NOT EXISTS backup_runs (
  id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  ok    BOOLEAN NOT NULL,
  kb    INT,                                   -- size of the encrypted file
  users INT,                                   -- accounts in the backup
  note  TEXT NOT NULL DEFAULT '',              -- why it failed
  url   TEXT NOT NULL DEFAULT ''               -- the run on GitHub
);
ALTER TABLE backup_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON backup_runs FROM anon, authenticated;

CREATE OR REPLACE FUNCTION backup_list()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'last_ok', (SELECT max(at) FROM backup_runs WHERE ok),
    'late', COALESCE((SELECT max(at) FROM backup_runs WHERE ok) < now() - interval '8 days', TRUE),
    'runs', COALESCE((SELECT json_agg(r ORDER BY r.at DESC, r.id DESC) FROM (SELECT * FROM backup_runs ORDER BY at DESC, id DESC LIMIT 60) r), '[]'::json)) END;
$$;
REVOKE ALL ON FUNCTION backup_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION backup_list() TO anon, authenticated;

-- ============================================
-- 16. VISITORS PER DAY (shown on the admin Overview)
-- Unique visitors (anonymous browser ID) for each of the last p_days days, India time, without crawlers and admins.
-- by_now = visitors up to the present time of day, so that an unfinished day can be compared with earlier ones.
-- moved  = unique visitors since the site moved to topicready.com (browsers got a new ID with the new address).
-- Admins only. Safe to re-run.
-- ============================================
CREATE OR REPLACE FUNCTION visit_days(p_days INTEGER DEFAULT 30)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH t AS (SELECT now() AT TIME ZONE 'Asia/Kolkata' AS n, LEAST(GREATEST(COALESCE(p_days, 30), 1), 90) AS k),
  v AS (
    SELECT vid, visited_at, visited_at AT TIME ZONE 'Asia/Kolkata' AS l FROM visits
    WHERE is_admin() AND vid <> '' AND NOT is_crawler(ua) AND vid NOT IN (SELECT vid FROM admin_vids)
      AND visited_at >= LEAST(TIMESTAMPTZ '2026-12-31 17:00+05:30', now() - make_interval(days => (SELECT k FROM t)))),
  d AS (
    SELECT l::date AS day, COUNT(DISTINCT vid) AS visitors, COUNT(DISTINCT vid) FILTER (WHERE l::time <= (SELECT n::time FROM t)) AS by_now
    FROM v GROUP BY 1)
  SELECT CASE WHEN is_admin() THEN json_build_object(
    'days', (SELECT json_agg(json_build_object('day', to_char(g, 'YYYY-MM-DD'), 'visitors', COALESCE(d.visitors, 0), 'by_now', COALESCE(d.by_now, 0)) ORDER BY g)
             FROM t, generate_series(t.n::date - (t.k - 1), t.n::date, interval '1 day') g LEFT JOIN d ON d.day = g::date),
    'moved', (SELECT COUNT(DISTINCT vid) FROM v WHERE visited_at >= TIMESTAMPTZ '2026-12-31 17:00+05:30')) END;
$$;
REVOKE ALL ON FUNCTION visit_days(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION visit_days(INTEGER) TO anon, authenticated;
