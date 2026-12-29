"""Request and response models.

Unknown keys inside navigation items, widgets and resources are kept, because
the frontend owns those shapes.
"""
import json
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

PanelType = Literal["admin", "department"]
Template = Literal["modern", "classic", "compact"]
TEXT_LIMIT = 65535  # MySQL/TiDB TEXT, counted in bytes


def encode(value: Any) -> str:
    """Compact JSON exactly as it will be stored. Rejects NaN and Infinity."""
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


class Open(BaseModel):
    model_config = ConfigDict(extra="allow")


class NavItem(Open):
    id: str = Field(min_length=1, max_length=100)
    label: str = Field(min_length=1, max_length=200)
    icon: str | None = None
    children: list["NavItem"] | None = None


class DataSource(Open):
    endpoint_id: str = Field(min_length=1, max_length=200)


class Widget(Open):
    id: str = Field(min_length=1, max_length=100)
    data_source: DataSource


class Resource(Open):
    id: str = Field(min_length=1, max_length=100)
    operations: dict[str, Any]


class Target(BaseModel):
    """Identifies one panel inside a company."""
    model_config = ConfigDict(extra="forbid")
    panel_type: PanelType
    group_id: str | None = Field(None, min_length=1, max_length=36)

    @model_validator(mode="after")
    def group_matches_type(self):
        if self.panel_type == "admin" and self.group_id is not None:
            raise ValueError("The admin panel cannot have a group_id")
        if self.panel_type == "department" and self.group_id is None:
            raise ValueError("A department panel needs a group_id")
        return self


class ConfigInput(Target):
    template: Template
    branding: dict[str, Any]
    sidebar: list[NavItem] = Field(max_length=200)
    widgets: list[Widget] = Field(max_length=200)
    resources: list[Resource] = Field(max_length=200)

    @field_validator("sidebar", "widgets", "resources")
    @classmethod
    def unique_ids(cls, items):
        seen, pending = set(), list(items)
        while pending:
            item = pending.pop()
            if item.id in seen:
                raise ValueError(f"Duplicate id: {item.id}")
            seen.add(item.id)
            pending.extend(getattr(item, "children", None) or [])
        return items

    def columns(self) -> dict[str, str]:
        data = self.model_dump(mode="json", exclude_unset=True)
        return {f"{name}_json": encode(data[name])
                for name in ("branding", "sidebar", "widgets", "resources")}

    @model_validator(mode="after")
    def fits_in_text_columns(self):
        for column, text in self.columns().items():
            size = len(text.encode("utf-8"))
            if size > TEXT_LIMIT:
                raise ValueError(
                    f"{column[:-5]} is {size} bytes; the limit is {TEXT_LIMIT}. "
                    "Use an image URL instead of a base64 logo.")
        return self


class ConfigOut(BaseModel):
    id: str
    company_id: str
    panel_type: PanelType
    group_id: str | None
    template: Template
    branding: dict[str, Any]
    sidebar: list[dict[str, Any]]
    widgets: list[dict[str, Any]]
    resources: list[dict[str, Any]]
    is_published: bool
    created_at: datetime
    updated_at: datetime
