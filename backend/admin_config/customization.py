"""Turns stored rows back into the API shape."""
import json


def from_row(row: dict) -> dict:
    result = {k: v for k, v in row.items() if not k.endswith("_json")}
    for name in ("branding", "sidebar", "widgets", "resources"):
        result[name] = json.loads(row[f"{name}_json"])
    result["is_published"] = bool(row["is_published"])
    return result
