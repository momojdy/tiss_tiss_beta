#!/usr/bin/env python3
"""Compare a current read-only migration fingerprint export with an earlier one."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def load_ledger(path):
    rows = json.loads(path.read_text())
    output = {}
    for row in rows:
        version = row["version"]
        if version in output:
            raise ValueError(f"Duplicate migration version {version}")
        output[version] = (row["statement_count"], row["sql_md5"])
    return output


def git(repo, *arguments):
    return subprocess.check_output(["git", "-C", repo, *arguments])


def normalize_lines(sql):
    # Supplemental line comparison for the three reviewed hosted variants.
    return [
        line.strip()
        for line in sql.splitlines()
        if line.strip()
        and not line.lstrip().startswith("--")
        and line.strip().lower() not in {"begin;", "commit;"}
    ]


def source_entries(repo, ref):
    prefix = "supabase/migrations/"
    files = git(repo, "ls-tree", "-r", "-z", "--name-only", ref, "--", prefix)
    output = {}
    for path in files.decode().split("\0"):
        if not path.endswith(".sql"):
            continue
        version = Path(path).name.split("_", 1)[0]
        raw = git(repo, "show", f"{ref}:{path}")
        trimmed = raw.strip()
        output[path] = {
            "version": version,
            "raw_sha256": hashlib.sha256(raw).hexdigest(),
            "compare_md5": {
                hashlib.md5(value).hexdigest()
                for value in (raw, trimmed, trimmed.rstrip(b";").rstrip())
            },
        }
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("current", type=Path)
    parser.add_argument("consumer_repo")
    parser.add_argument("consumer_ref")
    parser.add_argument("admin_repo")
    parser.add_argument("admin_ref")
    parser.add_argument("--reviewed-variants", type=Path)
    args = parser.parse_args()

    previous = load_ledger(args.previous)
    current = load_ledger(args.current)
    consumer = source_entries(args.consumer_repo,args.consumer_ref)
    admin = source_entries(args.admin_repo,args.admin_ref)
    overlap = consumer.keys() & admin.keys()
    all_entries = tuple(consumer.values()) + tuple(admin.values())
    delta = current.keys() - previous.keys()
    changed = [key for key, prior in previous.items() if current.get(key) != prior]
    buckets = {
        "same_version_fingerprint_match": [],
        "same_version_other_fingerprint": [],
        "alternate_version_fingerprint_match": [],
        "no_tracked_fingerprint_match": [],
    }
    for version in sorted(delta):
        _, md5 = current[version]
        nominal = [row for row in all_entries if row["version"] == version]
        if any(md5 in row["compare_md5"] for row in nominal):
            key = "same_version_fingerprint_match"
        elif any(md5 in row["compare_md5"] for row in all_entries):
            key = "alternate_version_fingerprint_match"
        elif nominal:
            key = "same_version_other_fingerprint"
        else:
            key = "no_tracked_fingerprint_match"
        buckets[key].append(version)

    normalized = {}
    if args.reviewed_variants:
        sources = {
            "20261216075928": "supabase/migrations/20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql",
            "20261216083120": "supabase/migrations/20261216083120_allow_php_and_cad_exchange_quotes.sql",
            "20261216115404": "supabase/operations/wallet_account_controls_candidate.sql",
        }
        for row in json.loads(args.reviewed_variants.read_text()):
            version = row["version"]
            source = sources[version]
            tracked = git(args.consumer_repo, "show", f"{args.consumer_ref}:{source}").decode()
            stored = "\n".join(row["statements"] or [])
            normalized[version] = {
                "source": source,
                "normalized_lines_match": normalize_lines(tracked) == normalize_lines(stored),
            }

    print(json.dumps({
        "reference_count": len(previous),
        "observed_count": len(current),
        "unchanged_reference_count": len(previous)-len(changed),
        "changed_reference_versions": sorted(changed),
        "unchanged_empty_versions": sum(prior[0] == 0 and current.get(key)==prior for key,prior in previous.items()),
        "consumer_migrations": len(consumer),
        "admin_migrations": len(admin),
        "identical_shared_paths": sum(consumer[path]["raw_sha256"]==admin[path]["raw_sha256"] for path in overlap),
        "new_versions_by_fingerprint_result": buckets,
        "reviewed_normalized_variants": normalized,
    }, indent=2))
    return 1 if changed else 0


if __name__ == "__main__":
    raise SystemExit(main())
