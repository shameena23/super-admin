from fastapi import APIRouter, HTTPException

from .schemas import UnifiedDiscoveryRequest
from .service import discover_apis


router = APIRouter(
    prefix="/api/unified-discovery",
    tags=["Unified Discovery"]
)


@router.post("/")
def unified_discovery(payload: UnifiedDiscoveryRequest):

    try:
        return discover_apis(payload)

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )