from datetime import datetime
import re
from typing import Literal, Annotated
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

Name = Annotated[str, Field(min_length=1, max_length=120)]
Ids = list[Annotated[str, Field(min_length=1, max_length=36)]]
Permissions = dict[str, list[str]]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def from_ids(data, field):
    if not isinstance(data, dict) or "operation_ids" not in data or field in data:
        return data
    values = data["operation_ids"]
    if not isinstance(values, list):
        raise ValueError("Expected operation IDs")
    grants = {}
    for oid in values:
        if not isinstance(oid, str):
            raise ValueError("Expected resource.operation")
        # Dots can occur in a resource name or an HTTP path.
        parts = re.split(r"\.(?=[A-Z]+ /)", oid, maxsplit=1)
        if len(parts) == 1:
            parts = oid.split(".", 1)
        if len(parts) != 2 or not all(parts):
            raise ValueError("Expected resource.operation")
        resource, op = parts
        grants.setdefault(resource, []).append(op)
    return {**{k:v for k,v in data.items() if k != "operation_ids"}, field:grants}


class Limits(Input):
    restrictions: Permissions | None

    @model_validator(mode="before")
    @classmethod
    def unpack(cls, data):
        return from_ids(data, "restrictions")


class Contact(Input):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize(cls, v):
        if len(v) > 254:
            raise ValueError("Email too long")
        return v.lower()


Role = Literal["department_member", "app_admin"]
EmployeeStatus = Literal["active", "inactive", "suspended"]


class BulkEmployees(Input):
    employee_ids: Ids = Field(min_length=1, max_length=100)
    status: EmployeeStatus | None = None
    group_ids: Ids = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def validate_selection(self):
        if len(set(self.employee_ids)) != len(self.employee_ids):
            raise ValueError("Select distinct employees")
        if not self.status and not self.group_ids:
            raise ValueError("Choose a status or groups")
        return self


class Settings(Contact):
    invite_days: int = Field(default=7, ge=1, le=90)
    notifications_enabled: bool = True
    company_status: Literal["active","inactive"] = "active"
    name: Name
    address: str = Field(max_length=500)
    description: str = Field(max_length=2000)
    logo: str = Field(max_length=500)
    date_format: Literal["ISO", "UK", "US"]


class GroupInput(Input):
    role_type: Role = "department_member"
    name: Name
    permissions: Permissions

    @model_validator(mode="before")
    @classmethod
    def unpack(cls, data):
        return from_ids(data, "permissions")


class Group(BaseModel):
    role_type: Role = "department_member"
    operation_ids: list[str]
    id: str
    name: str
    permissions: Permissions
    members: Ids


class Invite(Contact):
    role_type: Role = "department_member"
    groups: Ids


class Invitation(BaseModel):
    role_type: Role = "department_member"
    operation_ids: list[str]
    id: str
    email: str
    groups: Ids
    status: Literal["pending","accepted","cancelled","expired"]
    created_at: datetime
    expires_at: datetime


class Profile(Contact):
    name: Name
    status: EmployeeStatus


class Employee(BaseModel):
    role_type: Role = "department_member"
    is_owner: bool = False
    operation_ids: list[str]
    effective_operation_ids: list[str]
    id: str
    name: str
    email: str
    status: str
    groups: Ids
    restrictions: Permissions | None
    effective: Permissions
    created_at: datetime


class Acceptance(Input):
    name: Name


class Transition(Input):
    status: Literal["cancelled"]


class Dashboard(BaseModel):
    invitation_count: int = 0
    company: Settings
    employees: int
    active: int
    groups: int
    pending: int
