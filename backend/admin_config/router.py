"""HTTP API. Mount with: application.include_router(router)"""
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from . import services
from .dependencies import own_company, repository, signed_in_company
from .repositories import Repository
from .schemas import ConfigInput, ConfigOut, Target
from .templates import STARTERS

router = APIRouter(prefix="/api/admin-config", tags=["admin-config"])

Company = Annotated[str, Depends(own_company)]
# scope="function" commits before the response is sent.
Repo = Annotated[Repository, Depends(repository, scope="function")]


@router.get("/templates", dependencies=[Depends(signed_in_company)])
def templates():
    return STARTERS


@router.get("/{company_id}", response_model=list[ConfigOut])
def all_configs(company: Company, repo: Repo):
    return services.list_configs(repo, company)


@router.get("/{company_id}/active", response_model=ConfigOut)
def active(company: Company, repo: Repo,
           group_id: str | None = Query(None, min_length=1, max_length=36)):
    return services.active(repo, company, group_id)


@router.put("/{company_id}", response_model=ConfigOut)
def save(data: ConfigInput, company: Company, repo: Repo):
    return services.save(repo, company, data)


@router.post("/{company_id}/publish", response_model=ConfigOut)
def publish(data: Target, company: Company, repo: Repo):
    return services.publish(repo, company, data)


@router.delete("/{company_id}/{config_id}", status_code=204)
def delete(config_id: str, company: Company, repo: Repo):
    services.delete(repo, company, config_id)
    return Response(status_code=204)
