import re

from .validators import validate_parameter_type


def validate_query_parameters(endpoint: dict, query_parameters: dict) -> None:
    allowed_parameters = endpoint.get("query_parameters", {})

    for name, value in query_parameters.items():
        if name not in allowed_parameters:
            raise ValueError(f"Unknown query parameter: {name}")
        configuration = allowed_parameters[name]
        validate_parameter_type(
            name=name,
            value=value,
            expected_type=configuration.get("type", "unknown"),
        )

    for name, configuration in allowed_parameters.items():
        if configuration.get("required", False) and name not in query_parameters:
            raise ValueError(f"Missing required query parameter: {name}")


def resolve_path(endpoint: dict, path_parameters: dict) -> str:
    path = endpoint["path"]
    required_parameters = set(re.findall(r"\{([^{}]+)\}", path))
    provided_parameters = set(path_parameters.keys())

    missing = required_parameters - provided_parameters
    unknown = provided_parameters - required_parameters

    if missing:
        raise ValueError(
            f"Missing path parameters: {', '.join(sorted(missing))}"
        )
    if unknown:
        raise ValueError(
            f"Unknown path parameters: {', '.join(sorted(unknown))}"
        )

    for name, value in path_parameters.items():
        configuration = endpoint.get("path_parameters", {}).get(name, {})
        validate_parameter_type(
            name=name,
            value=value,
            expected_type=configuration.get("type", "unknown"),
        )
        str_value = str(value)
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", str_value):
            raise ValueError(f"Invalid path parameter: {name}")
        path = path.replace("{" + name + "}", str_value)

    if not re.fullmatch(r"/[a-zA-Z0-9._/-]*", path):
        raise ValueError("Invalid API endpoint path")
    if "//" in path or ".." in path.split("/"):
        raise ValueError("Invalid API endpoint path")

    return path

