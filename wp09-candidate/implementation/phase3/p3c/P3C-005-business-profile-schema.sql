-- P3C-005 Business Profile N persistence foundation.
-- Apply after P3C-001 in the dedicated `onall_profile` database.
--
-- Base Business Profile stores only:
--   * internal profile identifier
--   * owning account identifier
--   * user-facing internal label / alias
--
-- Legal/business name, business registration number,
-- official connector identity and eligibility facts are not stored here.

CREATE TABLE public.business_profiles (
    profile_id text NOT NULL,
    account_id text NOT NULL,
    internal_label text NOT NULL,
    created_at timestamp with time zone
        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT business_profiles_pkey
        PRIMARY KEY (profile_id),

    CONSTRAINT business_profiles_profile_id_nonblank
        CHECK (btrim(profile_id) <> ''),

    CONSTRAINT business_profiles_account_id_nonblank
        CHECK (btrim(account_id) <> ''),

    CONSTRAINT business_profiles_internal_label_nonblank
        CHECK (btrim(internal_label) <> ''),

    CONSTRAINT business_profiles_account_fkey
        FOREIGN KEY (account_id)
        REFERENCES public.accounts (account_id)
        ON DELETE CASCADE
);

CREATE INDEX business_profiles_account_id_idx
    ON public.business_profiles (account_id);

REVOKE ALL ON TABLE public.business_profiles
FROM PUBLIC;
