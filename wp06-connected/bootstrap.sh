#!/usr/bin/env bash
set -euo pipefail

psql=(psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB")
"${psql[@]}" -f /contract/P3C-001-profile-schema.sql -f /contract/P3C-005-business-profile-schema.sql -f /connected/schema.sql

"${psql[@]}" <<'SQL'
INSERT INTO public.accounts (account_id) VALUES ('lab-a'), ('lab-b');
INSERT INTO public.personal_profiles (profile_id, account_id) VALUES ('personal-seoul', 'lab-a'), ('personal-busan', 'lab-b');
INSERT INTO public.business_profiles (profile_id, account_id, internal_label) VALUES ('business-seoul', 'lab-a', '서울 시연 사업'), ('business-busan', 'lab-b', '부산 시연 사업');
CREATE ROLE connected_api LOGIN;
SELECT format('ALTER ROLE connected_api PASSWORD %L', btrim(pg_read_file('/run/secrets/connected_db_password'), E'\r\n')) \gexec
ALTER ROLE connected_api SET statement_timeout = '2s';
ALTER ROLE connected_api SET lock_timeout = '750ms';
GRANT CONNECT ON DATABASE onall_profile TO connected_api;
GRANT USAGE ON SCHEMA public, connected TO connected_api;
GRANT SELECT ON public.personal_profiles, public.business_profiles TO connected_api;
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA connected TO connected_api;
SQL
