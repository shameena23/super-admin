"""Plan terms are complete snapshots, never partial entitlement patches."""
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool

Identifier = Annotated[str, Field(min_length=1, max_length=36, pattern=r"^[A-Za-z0-9_-]+$")]
Count = Annotated[int, Field(strict=True, ge=0, le=4294967295)]
Price = Annotated[Decimal, Field(ge=0, max_digits=18, decimal_places=4)]
Feature = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_.-]{0,63}$")]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, frozen=True)


class Principal(Input):
    actor_id: Identifier
    customer_id: Identifier | None = None
    platform_admin: StrictBool = False


class Terms(Input):
    name: str = Field(min_length=1, max_length=120)
    currency: str = Field(pattern="^[A-Z]{3}$")
    monthly_price: Price
    yearly_price: Price
    trial_days: int = Field(strict=True, ge=0, le=36500)
    max_companies: Count | None
    max_employees: Count | None
    max_dashboards: Count | None
    max_api_endpoints: Count | None
    ai_usage_limit: Count | None
    template_tier: str | None = Field(min_length=1, max_length=64)
    advanced_features: dict[Feature, StrictBool]
    is_active: StrictBool = False


class NewPlan(Terms):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")


class EditPlan(Terms):
    expected_version: Count


class Trial(Input):
    plan_id: Identifier
    plan_version: Count


class ChangePlan(Trial):
    billing_cycle: Literal["monthly", "yearly"]
    expected_revision: Count
    payment_ref: str | None = Field(default=None, min_length=1, max_length=128)


class TierSync(Input):
    expected_revision: Count
    payment_ref: str | None = Field(default=None, min_length=1, max_length=128)


class Cancel(Input):
    expected_revision: Count
    at_period_end: StrictBool = True
