import re


def normalize_path(path: str) -> str:
    # Replace numeric identifiers
    path = re.sub(r"/\d+(?=/|$)", "/{id}", path)

    # Replace MongoDB ObjectIds
    path = re.sub(r"/[a-fA-F0-9]{24}(?=/|$)", "/{id}", path)

    # Replace UUIDs
    path = re.sub(
        r"/[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-"
        r"[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-"
        r"[a-fA-F0-9]{12}(?=/|$)",
        "/{id}",
        path,
    )

    return path

