#!/usr/bin/env python3
"""Fail when a restored or upgraded database differs from its reference snapshot."""
import argparse
import json
from pathlib import Path
import sys


CATALOG_KEYS = {
    "extensions": ("extension",),
    "relations": ("schema", "name"),
    "routines": ("schema", "name", "args"),
    "constraints": ("schema", "relation", "name"),
    "indexes": ("schemaname", "tablename", "indexname"),
    "app_triggers_on_managed_tables": ("schema", "table", "name"),
    "policies": ("schemaname", "tablename", "policyname"),
    "managed_storage_bucket_config": ("id",),
    "publication": ("pubname", "schemaname", "tablename"),
    "migration_history": ("version",),
}
GRANT_KEYS = {
    "roles": ("rolname",),
    "memberships": ("role", "member", "grantor"),
    "schemas": ("schema", "role"),
    "relations": ("schema", "name", "role"),
    "column_overrides": ("schema", "relation", "name", "role"),
    "routines": ("schema", "name", "args", "role"),
    "sequences": ("schema", "name", "role"),
    "default_acl": ("role", "schema", "kind"),
}
REQUIRED_ROLES = {"anon", "authenticated", "service_role"}
UNORDERED_FIELDS = {"acl", "roles", "grants", "allowed_mime_types"}


def load_snapshot(directory, expected_tables, expected_routines):
    catalog = json.loads((directory / "application-and-platform-catalog.json").read_text())
    grants = json.loads((directory / "effective-permissions.json").read_text())
    sections = {}
    for prefix, document, keys in (("catalog", catalog, CATALOG_KEYS), ("permissions", grants, GRANT_KEYS)):
        for section, fields in keys.items():
            rows = document[section]
            if rows is None and prefix == "catalog":
                rows = []
            if not isinstance(rows, list):
                raise ValueError(f"{prefix}.{section} must be a list")
            indexed = {}
            for row in rows:
                identity = tuple(str(row[field]) for field in fields)
                if identity in indexed:
                    raise ValueError(f"Duplicate object in {prefix}.{section}")
                indexed[identity] = {field: sorted(value) if field in UNORDERED_FIELDS
                                     and isinstance(value, list) else value
                                     for field, value in row.items()}
            sections[prefix + "." + section] = indexed

    tables = sum(row["kind"] in ("r", "p") for row in sections["catalog.relations"].values())
    routines = len(sections["catalog.routines"])
    if not tables or not routines:
        raise ValueError("An empty or incomplete application capture cannot pass")
    if expected_tables is not None and expected_tables != tables:
        raise ValueError(f"Expected {expected_tables} tables and found {tables}")
    if expected_routines is not None and expected_routines != routines:
        raise ValueError(f"Expected {expected_routines} routines and found {routines}")
    roles = {row["rolname"] for row in sections["permissions.roles"].values()}
    if not REQUIRED_ROLES.issubset(roles):
        raise ValueError("The effective capture is missing a required application role")
    return catalog["postgres_version"], tables, routines, sections


def compare(reference, observation):
    baseline_version, tables, routines, baseline = reference
    observed_version, observed_tables, observed_routines, observed = observation
    differences = []
    if baseline_version != observed_version:
        differences.append({"section": "platform.postgres_version", "status": "changed"})
    for section, wanted in baseline.items():
        rest = observed[section]
        for identity in sorted(wanted.keys() | rest.keys()):
            if identity not in rest:
                status = "missing"
            elif identity not in wanted:
                status = "extra"
            elif wanted[identity] != rest[identity]:
                status = "changed"
            else:
                continue
            differences.append({"section": section, "object": identity, "status": status})
    return {
        "matches": not differences,
        "reference": {"tables": tables, "routines": routines},
        "observed": {"tables": observed_tables, "routines": observed_routines},
        "compared_sections": len(baseline),
        "differences": differences,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("observed", type=Path)
    parser.add_argument("--expect-tables", type=int)
    parser.add_argument("--expect-routines", type=int)
    args = parser.parse_args()
    try:
        reference = load_snapshot(args.reference, args.expect_tables, args.expect_routines)
        observation = load_snapshot(args.observed, None, None)
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Invalid comparison input: {error}", file=sys.stderr)
        return 2
    result = compare(reference, observation)
    print(json.dumps(result, indent=2))
    return 0 if result["matches"] else 1


if __name__ == "__main__":
    sys.exit(main())
