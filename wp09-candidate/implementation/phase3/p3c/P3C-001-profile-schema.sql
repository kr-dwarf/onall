-- P3C-001 dedicated Profile DB schema candidate.
-- Apply only to the dedicated `onall_profile` database.
-- No eligibility facts, email addresses, or sensitive data are stored here.

CREATE TABLE public.accounts (
    account_id text NOT NULL,
    created_at timestamp with time zone
        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT accounts_pkey
        PRIMARY KEY (account_id),

    CONSTRAINT accounts_account_id_nonblank
        CHECK (btrim(account_id) <> '')
);

CREATE TABLE public.personal_profiles (
    profile_id text NOT NULL,
    account_id text NOT NULL,
    created_at timestamp with time zone
        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT personal_profiles_pkey
        PRIMARY KEY (profile_id),

    CONSTRAINT personal_profiles_account_id_key
        UNIQUE (account_id),

    CONSTRAINT personal_profiles_profile_id_nonblank
        CHECK (btrim(profile_id) <> ''),

    CONSTRAINT personal_profiles_account_id_nonblank
        CHECK (btrim(account_id) <> ''),

    CONSTRAINT personal_profiles_account_fkey
        FOREIGN KEY (account_id)
        REFERENCES public.accounts (account_id)
        ON DELETE CASCADE
);

REVOKE ALL ON TABLE
    public.accounts,
    public.personal_profiles
FROM PUBLIC;
