def extract_authentication(specification, operation_details):
    security = operation_details.get(
        "security",
        specification.get("security"),
    )

    if security is None:
        return "unknown"

    if security == []:
        return "none"

    security_schemes = specification.get("components", {}).get(
        "securitySchemes", {}
    )

    if specification.get("swagger") == "2.0":
        security_schemes = specification.get("securityDefinitions", {})

    authentication_types = set()

    for requirement in security:
        if not isinstance(requirement, dict):
            return "unknown"

        if not requirement:
            authentication_types.add("none")

        for scheme_name in requirement:
            scheme = security_schemes.get(scheme_name, {})
            scheme_type = scheme.get("type", "")
            http_scheme = scheme.get("scheme", "").lower()

            if scheme_type == "http":
                if http_scheme == "bearer":
                    authentication_types.add("bearer")
                elif http_scheme == "basic":
                    authentication_types.add("basic")
                else:
                    authentication_types.add("unknown")
            elif scheme_type == "basic":
                authentication_types.add("basic")
            elif scheme_type == "apiKey":
                authentication_types.add("api_key")
            elif scheme_type == "oauth2":
                authentication_types.add("oauth2")
            elif scheme_type == "openIdConnect":
                authentication_types.add("openid")
            else:
                authentication_types.add("unknown")

    if len(authentication_types) > 1:
        return "multiple"

    if authentication_types:
        return next(iter(authentication_types))

    return "unknown"

