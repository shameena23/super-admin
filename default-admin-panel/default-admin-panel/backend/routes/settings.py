"""Store settings for admins (/api/admin/settings). Admin role only.
  GET    /api/admin/settings            the store profile, tax and shipping
  PATCH  /api/admin/settings/profile    name, email, phone, address, city, state, pincode, description
  PATCH  /api/admin/settings/tax        tax_rate (0 to 100), shipping_fee (0 or more), free_shipping_min (0 or more)
  PATCH  /api/admin/settings/theme      { theme_color: blue | pink | green | purple | orange }
  GET    /api/admin/settings/layout     { boxes: { name: true/false }, sidebar: { name: true/false } }, true = visible
  PATCH  /api/admin/settings/layout     the same shape; send only what changes, the rest stays as saved
  POST   /api/admin/settings/layout/reset-boxes   forget the saved boxes and use the shop type's default again
  POST   /api/admin/settings/password   { current_password, password, confirm_password } for the signed-in admin
An empty tax, fee or free-shipping box is sent as null and stored as empty."""
import re
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StrictBool, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..activity import record
from ..database import get_db
from ..models import PanelLayout, StoreSettings, User
from ..security import check_password, hash_password, require_roles
from ..totals import money

router = APIRouter(prefix="/api/admin/settings", tags=["admin settings"], dependencies=[Depends(require_roles("admin"))])
PHONE = re.compile(r"^[0-9+\-\s]{7,15}$")
PINCODE = re.compile(r"^[0-9]{6}$")


class Profile(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(max_length=20)
    address: str = Field(min_length=2, max_length=300)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(min_length=2, max_length=80)
    pincode: str = Field(max_length=6)
    description: str = Field(default="", max_length=1000)
    shop_type: Literal["", "electronics", "dress", "grocery"] = ""

    @field_validator("name", "phone", "address", "city", "state", "pincode", "description", mode="before")
    @classmethod
    def strip(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("phone")
    @classmethod
    def phone_ok(cls, v):
        if not PHONE.match(v):
            raise ValueError("Enter a valid phone number (7 to 15 digits).")
        return v

    @field_validator("pincode")
    @classmethod
    def pincode_ok(cls, v):
        if not PINCODE.match(v):
            raise ValueError("Enter a 6-digit pincode.")
        return v


class Tax(BaseModel):
    tax_rate: float | None = Field(default=None, ge=0, le=100, allow_inf_nan=False)
    shipping_fee: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    free_shipping_min: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class Theme(BaseModel):
    model_config = ConfigDict(extra="forbid")          # the shop comes from the login token, never from the body
    theme_color: Literal["blue", "pink", "green", "purple", "orange"]


class Boxes(BaseModel):
    """One field per dashboard box."""
    model_config = ConfigDict(extra="forbid")          # an unknown name is refused
    revenue: StrictBool | None = None
    orders: StrictBool | None = None
    customers: StrictBool | None = None
    products: StrictBool | None = None
    sales: StrictBool | None = None
    low_stock: StrictBool | None = None
    recent_orders: StrictBool | None = None


class Sidebar(BaseModel):
    """One field per sidebar item that may be hidden. Dashboard and Settings are always visible."""
    model_config = ConfigDict(extra="forbid")
    products: StrictBool | None = None
    categories: StrictBool | None = None
    orders: StrictBool | None = None
    inventory: StrictBool | None = None
    customers: StrictBool | None = None
    reports: StrictBool | None = None
    activity: StrictBool | None = None


class Layout(BaseModel):
    model_config = ConfigDict(extra="forbid")
    boxes: Boxes | None = None
    sidebar: Sidebar | None = None


# The dashboard boxes shown until a shop saves its own choice. No shop type = every box.
DEFAULT_BOXES = {
    "electronics": ("revenue", "orders", "sales", "recent_orders"),
    "dress": ("revenue", "orders", "customers", "products"),
    "grocery": ("orders", "products", "low_stock", "recent_orders"),
}


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=8, max_length=72)
    confirm_password: str

    @field_validator("confirm_password")
    @classmethod
    def same(cls, v, info):
        if v != info.data.get("password"):
            raise ValueError("Passwords do not match.")
        return v


def get_row(db: Session) -> StoreSettings:
    row = db.scalar(select(StoreSettings))
    if not row:                                  # init_db creates it on start; this is only a safety net
        row = StoreSettings()
        db.add(row)
        db.commit()
    return row


def out(s: StoreSettings) -> dict:
    return {"shop_type": s.shop_type, "name": s.name, "email": s.email, "phone": s.phone, "address": s.address, "city": s.city,
            "state": s.state, "pincode": s.pincode, "description": s.description,
            "tax_rate": s.tax_rate, "shipping_fee": s.shipping_fee, "free_shipping_min": s.free_shipping_min,
            "theme_color": s.theme_color}


def hidden_boxes(db: Session, row: PanelLayout | None) -> list:
    """The shop's saved choice if it has one, otherwise the default for its shop type."""
    if row and row.boxes_saved:
        return row.hidden_boxes or []
    store = db.scalar(select(StoreSettings))
    shown = DEFAULT_BOXES.get(store.shop_type if store else "", tuple(Boxes.model_fields))
    return sorted(name for name in Boxes.model_fields if name not in shown)


def layout_out(db: Session, row: PanelLayout | None) -> dict:
    boxes = hidden_boxes(db, row)
    sidebar = (row.hidden_sidebar or []) if row else []
    return {"boxes": {name: name not in boxes for name in Boxes.model_fields},
            "sidebar": {name: name not in sidebar for name in Sidebar.model_fields}}


def merge_hidden(hidden: list, changes: BaseModel) -> list:
    """The new list of hidden names after applying the true/false values that were sent."""
    names = set(hidden)
    for name, visible in changes.model_dump(exclude_none=True).items():
        if visible:
            names.discard(name)
        else:
            names.add(name)
    return sorted(names)


@router.get("")
def get_settings(db: Session = Depends(get_db)):
    return out(get_row(db))


@router.patch("/profile")
def save_profile(body: Profile, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    s = get_row(db)
    s.name, s.email, s.phone = body.name, body.email.lower(), body.phone
    s.address, s.city, s.state, s.pincode = body.address, body.city, body.state, body.pincode
    s.description, s.shop_type = body.description, body.shop_type
    record(db, admin, "update", "Settings: store profile")
    db.commit()
    return out(s)


@router.patch("/tax")
def save_tax(body: Tax, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    s = get_row(db)
    s.tax_rate = body.tax_rate
    s.shipping_fee = None if body.shipping_fee is None else money(body.shipping_fee)
    s.free_shipping_min = None if body.free_shipping_min is None else money(body.free_shipping_min)
    shown = ["not set" if v is None else "%g" % v for v in (s.tax_rate, s.shipping_fee, s.free_shipping_min)]
    record(db, admin, "update", "Settings: tax and shipping", "Tax %s, shipping %s, free above %s" % tuple(shown))
    db.commit()
    return out(s)


@router.patch("/theme")
def save_theme(body: Theme, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    s = get_row(db)
    s.theme_color = body.theme_color
    record(db, admin, "update", "Settings: theme colour", body.theme_color.title())
    db.commit()
    return out(s)


@router.get("/layout")
def get_layout(db: Session = Depends(get_db)):
    return layout_out(db, db.scalar(select(PanelLayout)))      # this shop's row, if it has one


@router.patch("/layout")
def save_layout(body: Layout, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    row = db.scalar(select(PanelLayout))
    if not row:
        row = PanelLayout(hidden_boxes=[], hidden_sidebar=[])
        db.add(row)
    if body.boxes:
        row.hidden_boxes = merge_hidden(hidden_boxes(db, row), body.boxes)     # start from what is shown now
        row.boxes_saved = True
    if body.sidebar:
        row.hidden_sidebar = merge_hidden(row.hidden_sidebar or [], body.sidebar)
    record(db, admin, "update", "Settings: panel layout")
    db.commit()
    return layout_out(db, row)


@router.post("/layout/reset-boxes")
def reset_boxes(admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    row = db.scalar(select(PanelLayout))
    if row:
        row.hidden_boxes, row.boxes_saved = [], False          # the sidebar choice stays
    record(db, admin, "update", "Settings: dashboard boxes reset to default")
    db.commit()
    return layout_out(db, row)


@router.post("/password")
def change_password(body: PasswordChange, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    if not check_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Your current password is not correct.")
    user.password_hash = hash_password(body.password)
    record(db, user, "update", "Settings: password")
    db.commit()
    return {"message": "Password changed."}