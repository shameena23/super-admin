import math

from jsonschema import Draft202012Validator
from jsonschema.exceptions import ValidationError, SchemaError


def validate_parameter_type(
    name: str,
    value,
    expected_type: str
):
    valid = True

    if expected_type == "integer":
        valid = type(value) is int

    elif expected_type == "number":
        valid = (
            type(value) in (int, float)
            and math.isfinite(value)
        )

    elif expected_type == "string":
        valid = isinstance(value, str)

    elif expected_type == "boolean":
        valid = isinstance(value, bool)

    elif expected_type == "unknown":
        return

    else:
        raise ValueError(
            f"Unsupported parameter type: {expected_type}"
        )

    if not valid:
        raise ValueError(
            f"Parameter '{name}' must be of type {expected_type}"
        )


def validate_request_body(
    request_body: dict | None,
    request_schema: dict,
    bodyless_allowed: bool = False
):

    if not request_schema:

        if request_body is None and bodyless_allowed:
            return

        raise ValueError(
            "Request body schema is not configured"
        )

    required = request_schema.get("required", False)

    if request_body is None:

        if required:
            raise ValueError("Request body is required")

        if not bodyless_allowed:
            raise ValueError("Bodyless execution is not allowed")

        return

    content_type = request_schema.get("content_type")

    if content_type != "application/json":

        raise ValueError(
            "Unsupported request body content type"
        )

    schema = request_schema.get("schema", {})

    if not schema:

        raise ValueError(
            "Request body schema is empty"
        )

    try:

        Draft202012Validator.check_schema(schema)

        validator = Draft202012Validator(schema)

        validator.validate(request_body)

    except ValidationError as e:

        field = ".".join(
            map(str, e.absolute_path)
        )

        raise ValueError(
            f"Invalid request body at '{field or 'root'}': "
            f"validation rule '{e.validator}' failed"
        ) from None

    except SchemaError:

        raise ValueError(
            "Invalid API request schema"
        ) from None