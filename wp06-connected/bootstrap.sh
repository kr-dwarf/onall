#!/usr/bin/env bash
set -euo pipefail

psql=(psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB")
"${psql[@]}" -f /contract/P3C-001-profile-schema.sql -f /contract/P3C-005-business-profile-schema.sql -f /connected/schema.sql

"${psql[@]}" <<'SQL'
INSERT INTO public.accounts (account_id) VALUES ('lab-a'), ('lab-b');
INSERT INTO public.personal_profiles (profile_id, account_id) VALUES ('personal-seoul', 'lab-a'), ('personal-busan', 'lab-b');
INSERT INTO public.business_profiles (profile_id, account_id, internal_label) VALUES ('business-seoul', 'lab-a', '서울 시연 사업'), ('business-busan', 'lab-b', '부산 시연 사업');
INSERT INTO connected.profile_facts (account_id, profile_id, fact, value, source)
SELECT seed.*, 'synthetic-seed-v1' FROM (VALUES
    ('lab-a', 'personal-seoul', 'region', '서울'),
    ('lab-a', 'personal-seoul', 'age', 'young'),
    ('lab-a', 'personal-seoul', 'employment', 'seeking'),
    ('lab-a', 'personal-seoul', 'business', 'unregistered'),
    ('lab-a', 'business-seoul', 'region', '서울'),
    ('lab-a', 'business-seoul', 'age', 'young'),
    ('lab-a', 'business-seoul', 'employment', 'working'),
    ('lab-a', 'business-seoul', 'business', 'registered'),
    ('lab-b', 'personal-busan', 'region', '부산'),
    ('lab-b', 'personal-busan', 'age', 'adult'),
    ('lab-b', 'personal-busan', 'employment', 'seeking'),
    ('lab-b', 'business-busan', 'region', '부산'),
    ('lab-b', 'business-busan', 'age', 'adult'),
    ('lab-b', 'business-busan', 'employment', 'working'),
    ('lab-b', 'business-busan', 'business', 'registered'),
    ('lab-a', 'personal-seoul', 'income_asset', 'within'),
    ('lab-a', 'personal-seoul', 'home_ownership', 'none'),
    ('lab-a', 'business-seoul', 'income_asset', 'within'),
    ('lab-a', 'business-seoul', 'home_ownership', 'none'),
    ('lab-b', 'personal-busan', 'home_ownership', 'none'),
    ('lab-b', 'business-busan', 'income_asset', 'over'),
    ('lab-b', 'business-busan', 'home_ownership', 'own')
) AS seed(account_id, profile_id, fact, value);
CREATE ROLE connected_api LOGIN;
SELECT format('ALTER ROLE connected_api PASSWORD %L', btrim(pg_read_file('/run/secrets/connected_db_password'), E'\r\n')) \gexec
ALTER ROLE connected_api SET statement_timeout = '2s';
ALTER ROLE connected_api SET lock_timeout = '750ms';
GRANT CONNECT ON DATABASE onall_profile TO connected_api;
GRANT USAGE ON SCHEMA public, connected TO connected_api;
GRANT SELECT ON public.personal_profiles, public.business_profiles TO connected_api;
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA connected TO connected_api;
REVOKE INSERT ON connected.profile_facts FROM connected_api;
SQL
