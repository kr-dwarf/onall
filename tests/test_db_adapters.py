import importlib.util
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import reused  # Makes the reused app available without loading database dependencies.

HAS_PSYCOPG = importlib.util.find_spec("psycopg") is not None

if HAS_PSYCOPG:
    from psycopg.conninfo import conninfo_to_dict

    from app.db import credentials
    from app.profile_service.repository import ProfileRepository


@unittest.skipUnless(HAS_PSYCOPG, "NOT_RUN: requires the connected psycopg dependency")
class DatabaseAdapterTests(unittest.TestCase):
    def test_dsn_builders_accept_only_complete_configuration(self):
        with tempfile.TemporaryDirectory() as directory:
            secret = Path(directory) / "fixture"
            secret.write_text("synthetic-fixture\n", encoding="utf-8")
            for prefix, factory in (
                ("RUNTIME", credentials.runtime_database_dsn),
                ("LOADER", credentials.loader_database_dsn),
                ("PROFILE", credentials.profile_database_dsn),
                ("SECURITY_STATE", credentials.security_state_database_dsn),
            ):
                with self.subTest(role=prefix):
                    environment = {
                        f"ONALL_{prefix}_DB_PASSWORD_FILE": str(secret),
                        f"ONALL_{prefix}_DB_USER": "test_role",
                        "ONALL_SECURITY_STATE_DB_HOST": "local-fixture",
                    }
                    with patch.dict(os.environ, environment, clear=True):
                        self.assertEqual(conninfo_to_dict(factory())["user"], "test_role")
                        os.environ[f"ONALL_{prefix}_DB_PASSWORD_FILE"] = str(secret.parent / "missing")
                        with self.assertRaisesRegex(RuntimeError, "secret file is missing"):
                            factory()

    def test_reader_connect_uses_read_only_options_and_stops_on_missing_secret(self):
        with patch.object(credentials.psycopg, "connect") as connect, \
             patch.object(credentials, "runtime_database_dsn", return_value="dbname=fixture") as dsn:
            self.assertIs(credentials.connect_runtime_reader(), connect.return_value)
            self.assertIn("default_transaction_read_only=on", connect.call_args.kwargs["options"])
            connect.reset_mock()
            dsn.side_effect = RuntimeError("database password secret file is missing")
            with self.assertRaises(RuntimeError):
                credentials.connect_runtime_reader()
            connect.assert_not_called()

    def test_repository_passes_owned_account_and_rejects_missing_profile(self):
        connect = MagicMock()
        cursor = connect.return_value.__enter__.return_value.cursor.return_value.__enter__.return_value
        cursor.fetchone.return_value = ("profile", "account")
        cursor.fetchall.return_value = [("business", "account", "Fixture")]
        repo = ProfileRepository(connect=connect, dsn_factory=lambda: "dbname=fixture")
        self.assertEqual(repo.get_personal_profile(account_id="account").profile_id, "profile")
        self.assertEqual(cursor.execute.call_args.args[1], ("account",))
        self.assertEqual(repo.list_business_profiles(account_id="account")[0].profile_id, "business")
        self.assertEqual(cursor.execute.call_args.args[1], ("account",))
        cursor.fetchone.return_value = None
        with self.assertRaisesRegex(LookupError, "personal profile does not exist"):
            repo.get_personal_profile(account_id="missing")
        with self.assertRaises(ValueError):
            repo.list_business_profiles(account_id="")
