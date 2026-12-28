def resolve_references(data, specification, visited=None, depth=0):
    if visited is None:
        visited = set()

    if depth > 30:
        return {"unresolved": True}

    if isinstance(data, list):
        return [
            resolve_references(item, specification, visited, depth + 1)
            for item in data
        ]

    if not isinstance(data, dict):
        return data

    if "$ref" in data:
        reference = data["$ref"]

        if not isinstance(reference, str) or not reference.startswith("#/"):
            return {"unresolved": True}

        if reference in visited:
            return {"$ref": reference, "recursive": True}

        target = specification
        for part in reference[2:].split("/"):
            part = part.replace("~1", "/").replace("~0", "~")
            if not isinstance(target, dict) or part not in target:
                return {"unresolved": True}
            target = target[part]

        return resolve_references(
            target,
            specification,
            visited | {reference},
            depth + 1,
        )

    return {
        key: resolve_references(value, specification, visited, depth + 1)
        for key, value in data.items()
    }


def sanitize_schema(data, depth=0):
    if depth > 30:
        return {}

    if isinstance(data, list):
        return [sanitize_schema(item, depth + 1) for item in data]

    if not isinstance(data, dict):
        return data

    allowed_fields = {
        "type",
        "format",
        "properties",
        "required",
        "items",
        "additionalProperties",
        "nullable",
        "readOnly",
        "writeOnly",
        "minimum",
        "maximum",
        "minLength",
        "maxLength",
        "minItems",
        "maxItems",
        "allOf",
        "anyOf",
        "oneOf",
        "not",
    }

    sanitized = {}
    for key, value in data.items():
        if key not in allowed_fields:
            continue

        if key == "properties" and isinstance(value, dict):
            sanitized[key] = {
                name: sanitize_schema(schema, depth + 1)
                for name, schema in value.items()
            }
        else:
            sanitized[key] = sanitize_schema(value, depth + 1)

    return sanitized

