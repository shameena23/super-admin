from .http_executor import execute_http_request
from .request_builder import prepare_execution_request


def execute_endpoint(
    endpoint_id: str,
    query_parameters: dict | None = None,
    path_parameters: dict | None = None,
    request_body: dict | None = None,
    allow_write: bool = False,
) -> dict:
    prepared = prepare_execution_request(
        endpoint_id=endpoint_id,
        query_parameters=query_parameters,
        path_parameters=path_parameters,
        request_body=request_body,
        allow_write=allow_write,
    )
    return execute_http_request(prepared)