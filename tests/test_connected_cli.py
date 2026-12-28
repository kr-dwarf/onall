import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import connected_cli


class ConnectedStateTests(unittest.TestCase):
    def test_outdated_state_can_be_checked_and_stopped_but_cannot_start(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / "state"
            config = connected_cli.initialize(state, 8789)
            self.assertEqual(config["schema"], 2)
            del config["schema"]
            (state / "config.json").write_text(json.dumps(config), encoding="utf-8")
            with patch.object(connected_cli, "compose", return_value=0) as compose, \
                 patch.object(connected_cli, "readiness", return_value=True):
                for action, code in (("start", 1), ("status", 0), ("stop", 0)):
                    out, err = io.StringIO(), io.StringIO()
                    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                        self.assertEqual(connected_cli.main([action, "--state", str(state), "--json"]), code)
                    report = json.loads(out.getvalue())
                    if action == "start":
                        self.assertEqual(report["error"], "state_schema_outdated")
                        self.assertIn("connected init", err.getvalue())
                        compose.assert_not_called()
                    else:
                        self.assertTrue(report["ok"])
                self.assertEqual(compose.call_args.args[2], ["down"])
