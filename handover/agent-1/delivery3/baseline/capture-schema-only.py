#!/usr/bin/env python3
"""Capture the application dump and both comparison manifests from one read-only snapshot."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
SCHEMAS = ("public", "private", "stayz_private", "wantiss_discovery_private", "wantiss_achievement_private", "wantiss_import_private", "wantiss_journey_private", "wantiss_search_private")


def query_body(file):
    statements = file.read_text().strip().splitlines()
    if statements[0].lower() != "begin read only;" or statements[-1].lower() != "commit;":
        raise ValueError(f"Unexpected transaction wrapper in {file.name}")
    return "\n".join(statements[1:-1])


def capture(output):
    if output.exists():
        raise ValueError("Use a new private output directory")
    env = os.environ.copy()
    env["PGOPTIONS"] = env.get("PGOPTIONS", "") + " -c default_transaction_read_only=on"
    psql = env.get("WANTISS_CAPTURE_PSQL", "psql")
    pg_dump = env.get("WANTISS_CAPTURE_PG_DUMP", "pg_dump")
    commands = [psql, "-X", "--no-password", "-qAt", "-v", "ON_ERROR_STOP=1"]
    sections = {
        "application-and-platform-catalog.json": ROOT / "catalog.sql",
        "effective-permissions.json": ROOT / "../../baseline-gate/baseline/effective-permissions.sql",
    }
    with tempfile.TemporaryDirectory(prefix=".wp05-capture-", dir=output.parent) as directory:
        stage = Path(directory)
        dumped = stage / "application-schema.dump"
        with subprocess.Popen(commands, env=env, text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as session:
            def send(sql):
                session.stdin.write(sql + "\n")
                session.stdin.flush()

            send("begin isolation level repeatable read read only;\nshow transaction_read_only;\nselect pg_export_snapshot();")
            if session.stdout.readline().strip() != "on":
                raise RuntimeError("The capture session is not read-only")
            snapshot = session.stdout.readline().strip()
            if not re.fullmatch(r"[0-9a-fA-F]+-[0-9a-fA-F]+-[0-9]+", snapshot):
                raise RuntimeError("The read-only snapshot could not be exported")
            with dumped.open("wb") as stream:
                args = [pg_dump, "--no-password", "--schema-only", "--format=custom", "--strict-names",
                        "--snapshot=" + snapshot, *("--schema=" + schema for schema in SCHEMAS)]
                subprocess.run(args, env=env, stdout=stream, check=True)
            for name, source in sections.items():
                send(query_body(source))
                value = json.loads(session.stdout.readline())
                (stage / name).write_text(json.dumps(value, indent=2) + "\n")
            send("commit;\n\\q")
            if session.wait() != 0:
                raise RuntimeError("The schema capture transaction failed")
        names = [dumped.name, *sections]
        with (stage / "SHA256SUMS").open("wb") as checksum:
            subprocess.run(["sha256sum", *names], cwd=stage, stdout=checksum, check=True)
        subprocess.run(["sha256sum", "-c", "--quiet", "SHA256SUMS"], cwd=stage, check=True)
        output.mkdir(mode=0o700)
        for name in [*names, "SHA256SUMS"]:
            (stage / name).replace(output / name)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: capture-schema-only.sh NEW_PRIVATE_OUTPUT_DIRECTORY")
    capture(Path(sys.argv[1]))
