CREATE SCHEMA connected;

CREATE TABLE connected.profile_facts (
    account_id text NOT NULL,
    profile_id text NOT NULL,
    fact text NOT NULL,
    value text NOT NULL,
    source text NOT NULL,
    PRIMARY KEY (account_id, profile_id, fact)
);

CREATE TABLE connected.workspaces (
    id uuid PRIMARY KEY,
    account_id text NOT NULL,
    program_id text NOT NULL,
    profile_id text NOT NULL,
    basis jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (account_id, program_id, profile_id)
);

CREATE TABLE connected.creation_keys (
    account_id text NOT NULL,
    request_key uuid NOT NULL,
    workspace_id uuid NOT NULL REFERENCES connected.workspaces(id),
    fingerprint text NOT NULL,
    PRIMARY KEY (account_id, request_key)
);

CREATE TABLE connected.events (
    workspace_id uuid NOT NULL REFERENCES connected.workspaces(id),
    sequence int NOT NULL,
    request_key uuid NOT NULL,
    event jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, sequence),
    UNIQUE (workspace_id, request_key)
);
