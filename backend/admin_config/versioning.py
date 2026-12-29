"""Panel identity.

The table holds one row per panel, so there is no version history. The row id is
derived from (company, panel type, group). The primary key therefore prevents a
second main panel, which the unique index cannot do while group_id is NULL.
"""
from uuid import NAMESPACE_URL, uuid5


def panel_id(company_id: str, panel_type: str, group_id: str | None) -> str:
    key = encode_key(company_id, panel_type, group_id or "")
    return str(uuid5(NAMESPACE_URL, key))


def encode_key(*parts: str) -> str:
    # Length prefixes stop different tuples from producing the same key.
    return "admin-config:" + "".join(f"{len(p)}:{p}" for p in parts)
