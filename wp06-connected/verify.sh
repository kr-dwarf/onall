#!/usr/bin/env bash
set -euo pipefail

directory=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
run_dir=$(mktemp -d)
project="onall-connected-$(basename "$run_dir" | tr -dc 'a-z0-9' | cut -c1-20)"
image="${ONALL_VERIFY_IMAGE:-onall-connected-verifier:mcp1.30.0}"
export ONALL_CONNECTED_SECRETS="$run_dir/secrets"
compose=(docker compose -p "$project" -f "$directory/compose.yaml")
container="$project-verifier"

cleanup() {
    docker rm -f "$container" >/dev/null 2>&1 || true
    "${compose[@]}" down -v --remove-orphans --rmi local >/dev/null
    rm -rf -- "$run_dir"
}
trap cleanup EXIT

python3 - "$run_dir" <<'PY'
import secrets
import sys
from pathlib import Path

root = Path(sys.argv[1])
credentials = root / "secrets"
credentials.mkdir(mode=0o700)
(root / "signals").mkdir()
for name in ("bootstrap_password", "connected_db_password", "browser_a", "browser_b", "mcp_a", "mcp_b"):
    path = credentials / name
    path.write_text(secrets.token_hex(32) + "\n", encoding="ascii")
    path.chmod(0o444)
PY

if ! docker image inspect "$image" >/dev/null 2>&1; then
    docker build -t "$image" -f "$directory/verify.Dockerfile" "$directory"
fi
"${compose[@]}" up -d --build --wait --wait-timeout 90
product=$("${compose[@]}" ps -q product)
docker run --rm --name "$container" --network "container:$product" --shm-size 256m \
    -v "$directory:/connected:ro" -v "$ONALL_CONNECTED_SECRETS:/run/secrets:ro" \
    -v "$directory/../tests:/tests:ro" -v "$run_dir/signals:/signals" "$image" python /connected/verify.py &
verifier=$!

wait_for_signal() {
    local step
    for ((step = 0; step < 200; step++)); do
        if [[ -e "$run_dir/signals/$1" ]]; then
            return
        fi
        if ! kill -0 "$verifier" 2>/dev/null; then
            wait "$verifier"
            return 1
        fi
        sleep .25
    done
    return 1
}

admin_sql() {
    "${compose[@]}" exec -T profile-db psql -X -v ON_ERROR_STOP=1 -U postgres -d onall_profile "$@"
}

if denied=$(admin_sql 2>&1 <<'SQL'
SET ROLE connected_api;
INSERT INTO connected.profile_facts VALUES ('lab-a', 'personal-seoul', 'test', 'test', 'test');
SQL
); then
    echo "connected_api unexpectedly inserted a profile fact" >&2
    exit 1
fi
[[ "$denied" == *"permission denied for table profile_facts"* ]]
echo "Connected API cannot insert profile facts PASS"

wait_for_signal revoke-facts-read
admin_sql -c "REVOKE SELECT ON connected.profile_facts FROM connected_api"
touch "$run_dir/signals/facts-read-revoked"
wait_for_signal grant-facts-read
admin_sql -c "GRANT SELECT ON connected.profile_facts TO connected_api"
touch "$run_dir/signals/facts-read-granted"

wait_for_signal change-fact
admin_sql -c "UPDATE connected.profile_facts SET value='부산' WHERE account_id='lab-a' AND profile_id='personal-seoul' AND fact='region'"
touch "$run_dir/signals/fact-changed"
wait_for_signal restore-fact
admin_sql -c "UPDATE connected.profile_facts SET value='서울' WHERE account_id='lab-a' AND profile_id='personal-seoul' AND fact='region'"
touch "$run_dir/signals/fact-restored"
wait_for_signal delete-fact
admin_sql -c "DELETE FROM connected.profile_facts WHERE account_id='lab-a' AND profile_id='personal-seoul' AND fact='region'"
touch "$run_dir/signals/fact-deleted"
wait_for_signal unknown-fact
admin_sql -c "INSERT INTO connected.profile_facts VALUES ('lab-a', 'personal-seoul', 'region', 'out-of-catalogue', 'synthetic-seed-v1')"
touch "$run_dir/signals/fact-unknown"
wait_for_signal reset-fact
admin_sql -c "UPDATE connected.profile_facts SET value='서울' WHERE account_id='lab-a' AND profile_id='personal-seoul' AND fact='region'"
touch "$run_dir/signals/fact-reset"

wait_for_signal block-publication
before=$(admin_sql -At -c "SELECT (SELECT count(*) FROM connected.workspaces), (SELECT count(*) FROM connected.creation_keys), (SELECT count(*) FROM connected.events)")
admin_sql -c "UPDATE connected.profile_facts SET source='' WHERE account_id='lab-a' AND profile_id='personal-seoul' AND fact='region'"
touch "$run_dir/signals/publication-blocked"
wait_for_signal check-blocked-write
after=$(admin_sql -At -c "SELECT (SELECT count(*) FROM connected.workspaces), (SELECT count(*) FROM connected.creation_keys), (SELECT count(*) FROM connected.events)")
[[ "$before" == "$after" ]]
admin_sql -c "UPDATE connected.profile_facts SET source='synthetic-seed-v1' WHERE account_id='lab-a' AND profile_id='personal-seoul' AND fact='region'"
touch "$run_dir/signals/publication-restored"
echo "Publication rejection returns HTTP 409 and leaves all three tables unchanged PASS"

wait_for_signal stop-db
"${compose[@]}" stop profile-db
touch "$run_dir/signals/db-down"
wait_for_signal start-db
"${compose[@]}" up -d --no-deps --no-recreate --wait --wait-timeout 30 profile-db
touch "$run_dir/signals/db-restored"
wait "$verifier"
python3 - "$project" "$directory/compose.yaml" <<'PY'
import json
import subprocess
import sys

project, compose_file = sys.argv[1:]
with subprocess.Popen(
    ["docker", "compose", "-p", project, "-f", compose_file, "run", "--rm", "--no-deps", "-T", "mcp"],
    stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
) as process:
    def send(message):
        process.stdin.write(json.dumps({"jsonrpc": "2.0", **message}) + "\n")
        process.stdin.flush()

    def receive(identifier):
        for line in process.stdout:
            event = json.loads(line)
            if event.get("id") == identifier:
                assert "error" not in event, event
                return event["result"]
        raise RuntimeError("MCP sidecar did not return a response")

    send({"id": 1, "method": "initialize", "params": {
        "protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "onall-verifier", "version": "1"},
    }})
    receive(1)
    send({"method": "notifications/initialized"})
    send({"id": 2, "method": "tools/call", "params": {"name": "list_workspaces", "arguments": {}}})
    answer = receive(2)
    assert not answer.get("isError") and answer["structuredContent"]["workspaces"][0]["stage"] == "COMPLETED"
    process.stdin.close()
    assert process.wait(timeout=15) == 0
print("Dedicated MCP container, separate credential, internal network access PASS", flush=True)
PY
