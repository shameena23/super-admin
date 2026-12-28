from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import check_database_health, init_db
from app.modules.applications.router import router as applications_router
from app.modules.api_endpoints.router import router as endpoints_router
from app.modules.api_connector.router import router as connector_router
from app.modules.api_import.router import router as import_router
from app.modules.unified_discovery.router import router as unified_discovery_router
from app.core.security import require_admin
from app.modules.audit_logs.router import router as audit_logs_router
from app.modules.api_credentials.router import router as credentials_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="SuperAdmin Customer API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(
    applications_router,
    dependencies=[Depends(require_admin)]
)

app.include_router(
    endpoints_router,
    dependencies=[Depends(require_admin)]
)

app.include_router(
    connector_router,
    dependencies=[Depends(require_admin)]
)

app.include_router(
    import_router,
    dependencies=[Depends(require_admin)]
)

app.include_router(
    unified_discovery_router,
    dependencies=[Depends(require_admin)]
)
app.include_router(
    audit_logs_router,
    dependencies=[Depends(require_admin)]
)
app.include_router(
    credentials_router,
    dependencies=[Depends(require_admin)]
)


@app.get("/")
def home():
    return {"message": "SuperAdmin backend is running"}


@app.get("/health/database")
def database_health():
    try:
        return check_database_health()
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )