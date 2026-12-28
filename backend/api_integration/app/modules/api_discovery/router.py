from fastapi import APIRouter, HTTPException
from playwright.sync_api import Error as PlaywrightError

from .schemas import NetworkDiscoveryRequest
from .service import discover_network_apis


router = APIRouter(
    prefix="/api/discovery",
    tags=["API Discovery"]
)


@router.post("/network")
def network_discovery(payload: NetworkDiscoveryRequest):

    try:
        return discover_network_apis(payload)

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    except PlaywrightError as e:
        print(f"Playwright error: {e}")

        raise HTTPException(
        status_code=502,
        detail=str(e)
    )