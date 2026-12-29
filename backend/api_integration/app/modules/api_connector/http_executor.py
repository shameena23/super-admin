import json
import logging
import time

import httpx

from app.core.config import MAX_API_RESPONSE_SIZE
from app.core.exceptions import ConnectorError
from app.modules.audit_logs.service import record_api_execution

logger = logging.getLogger(__name__)


def save_execution_log(
    endpoint: dict,
    start_time: float,
    success: bool,
    status_code: int | None = None,
    error_code: str | None = None,
) -> None:
    try:
        record_api_execution(
            application_id=endpoint["application_id"],
            endpoint_id=str(endpoint["id"]),
            method=endpoint["method"],
            success=success,
            duration_ms=(time.perf_counter() - start_time) * 1000,
            status_code=status_code,
            error_code=error_code,
        )
    except Exception:
        logger.error("Failed to save API audit log")


def execute_http_request(prepared: dict) -> dict:
    endpoint = prepared["endpoint"]
    method = prepared["method"]
    start_time = time.perf_counter()

    try:
        with httpx.Client(
            timeout=10.0,
            follow_redirects=False,
            trust_env=False,
        ) as client:
            request_options = {
                "headers": prepared["headers"],
                "params": prepared["query_parameters"],
            }
            if method != "GET" and prepared["request_body"] is not None:
                request_options["json"] = prepared["request_body"]

            with client.stream(
                method=method,
                url=prepared["url"],
                **request_options,
            ) as response:
                response.raise_for_status()
                response_content = bytearray()

                for chunk in response.iter_bytes(chunk_size=65536):
                    if len(response_content) + len(chunk) > MAX_API_RESPONSE_SIZE:
                        save_execution_log(
                            endpoint,
                            start_time,
                            success=False,
                            status_code=response.status_code,
                            error_code="RESPONSE_TOO_LARGE",
                        )
                        raise ConnectorError(
                            message="Customer API response exceeds the allowed size",
                            error_code="RESPONSE_TOO_LARGE",
                            status_code=502,
                            customer_status_code=response.status_code,
                        )
                    response_content.extend(chunk)

            try:
                data = json.loads(response_content) if response_content else None
            except (ValueError, UnicodeError):
                save_execution_log(
                    endpoint,
                    start_time,
                    success=True,
                    status_code=response.status_code,
                    error_code="NON_JSON_RESPONSE",
                )
                return {
                    "status": "success",
                    "status_code": response.status_code,
                    "data": None,
                    "warning": "Customer returned non-JSON content",
                }

            save_execution_log(
                endpoint,
                start_time,
                success=True,
                status_code=response.status_code,
            )
            return {
                "status": "success",
                "status_code": response.status_code,
                "data": data,
            }

    except httpx.TimeoutException:
        save_execution_log(endpoint, start_time, success=False, error_code="TIMEOUT")
        raise ConnectorError(
            message="Customer backend connection timed out",
            error_code="TIMEOUT",
            status_code=504,
        ) from None
    except httpx.ConnectError:
        save_execution_log(
            endpoint, start_time, success=False, error_code="CONNECTION_ERROR"
        )
        raise ConnectorError(
            message="Unable to connect to your backend server. Make sure it is running.",
            error_code="CONNECTION_ERROR",
            status_code=503,
        ) from None
    except httpx.HTTPStatusError as e:
        customer_status = e.response.status_code
        save_execution_log(
            endpoint,
            start_time,
            success=False,
            status_code=customer_status,
            error_code="CUSTOMER_HTTP_ERROR",
        )
        msg = (
            f"Backend rejected the request (HTTP {customer_status}). "
            "Please add or update your API key in Step 3: API Credentials."
            if customer_status in (401, 403)
            else f"Customer API returned HTTP {customer_status}."
        )
        raise ConnectorError(
            message=msg,
            error_code="CUSTOMER_HTTP_ERROR",
            status_code=502,
            customer_status_code=customer_status,
        ) from None
    except httpx.RequestError:
        save_execution_log(
            endpoint, start_time, success=False, error_code="REQUEST_ERROR"
        )
        raise ConnectorError(
            message="Customer API request failed",
            error_code="REQUEST_ERROR",
            status_code=502,
        ) from None

