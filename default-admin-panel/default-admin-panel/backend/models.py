"""Database tables: users, categories, products, cart items, addresses, orders, cancel/return requests, reviews, store settings, panel layout and the activity log. Field names match the data shapes in the frontend scripts."""
from datetime import datetime, timezone
from sqlalchemy import event, JSON, Boolean, Double, Float, ForeignKey, Integer, String, Text, DateTime, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship, with_loader_criteria
from .database import Base, SessionLocal


def now():
    return datetime.now(timezone.utc)


class Shop(Base):
    """One shop on the platform. api_key is how that shop's own website says which shop it is."""
    __tablename__ = "shops"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    api_key: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    status: Mapped[str] = mapped_column(String(20), default="active")      # active | blocked
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class ShopOwned:
    """Every table with this belongs to one shop. The rules at the bottom of this file enforce it."""
    shop_id: Mapped[int] = mapped_column(ForeignKey("shops.id"), index=True)


class User(ShopOwned, Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("shop_id", "email", name="uq_user_shop_email"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254), index=True)
    phone: Mapped[str] = mapped_column(String(20), default="")
    password_hash: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20), default="customer")      # customer | admin
    status: Mapped[str] = mapped_column(String(20), default="active")      # active | blocked
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Category(ShopOwned, Base):
    __tablename__ = "categories"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(60))
    description: Mapped[str] = mapped_column(Text, default="")
    position: Mapped[int] = mapped_column(Integer, default=0)              # order in the admin list and the shop
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Product(ShopOwned, Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    price: Mapped[float] = mapped_column(Float)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="active")      # active | inactive
    images: Mapped[list] = mapped_column(JSON, default=list)               # urls, the first one is the main image
    specs: Mapped[list] = mapped_column(JSON, default=list)                # [{ name, value }]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    category_ref: Mapped[Category] = relationship()


class CartItem(ShopOwned, Base):
    """One row per customer and product. saved=True means "saved for later" (not counted in the cart total).
    Rows go away by themselves when the product or the user is deleted (ON DELETE CASCADE)."""
    __tablename__ = "cart_items"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_cart_user_product"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    saved: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    product: Mapped[Product] = relationship()


class Review(ShopOwned, Base):
    """A customer's rating and comment on a product. One per customer and product.
    Removed with the product or the account."""
    __tablename__ = "reviews"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_review_user_product"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    rating: Mapped[int] = mapped_column(Integer)                           # 1 to 5
    comment: Mapped[str] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    user: Mapped[User] = relationship()


class StoreSettings(ShopOwned, Base):
    """The store's own details, tax and shipping. One row per shop.
    Empty values are allowed. An empty tax, fee or free-shipping box is NULL and counts as 0 (no free-shipping limit)."""
    __tablename__ = "store_settings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), default="")
    shop_type: Mapped[str] = mapped_column(String(20), default="")                  # electronics | dress | grocery
    email: Mapped[str] = mapped_column(String(254), default="")
    phone: Mapped[str] = mapped_column(String(20), default="")
    address: Mapped[str] = mapped_column(String(300), default="")
    city: Mapped[str] = mapped_column(String(80), default="")
    state: Mapped[str] = mapped_column(String(80), default="")
    pincode: Mapped[str] = mapped_column(String(6), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    tax_rate: Mapped[float | None] = mapped_column(Float, nullable=True)           # percent, 0 to 100
    shipping_fee: Mapped[float | None] = mapped_column(Float, nullable=True)       # 0 or more
    free_shipping_min: Mapped[float | None] = mapped_column(Float, nullable=True)  # shipping is free at or above this subtotal
    theme_color: Mapped[str] = mapped_column(String(10), default="blue", server_default="blue")   # admin panel colour


class PanelLayout(ShopOwned, Base):
    """Which dashboard boxes and sidebar items this shop's admin panel hides. One row per shop at most.
    Only hidden names are stored. boxes_saved says whether the shop chose its boxes itself; until it does,
    the dashboard shows the default boxes for its shop type. Sidebar items are all visible by default."""
    __tablename__ = "panel_layouts"
    __table_args__ = (UniqueConstraint("shop_id", name="uq_layout_shop"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    hidden_boxes: Mapped[list] = mapped_column(JSON, default=list)         # dashboard box names
    hidden_sidebar: Mapped[list] = mapped_column(JSON, default=list)       # sidebar item names
    boxes_saved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=True)   # NULL only while upgrading


class Address(ShopOwned, Base):
    """A customer's saved delivery address. Removed with the account."""
    __tablename__ = "addresses"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20))
    address: Mapped[str] = mapped_column(String(300))
    city: Mapped[str] = mapped_column(String(80))
    state: Mapped[str] = mapped_column(String(80))
    pincode: Mapped[str] = mapped_column(String(6))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Order(ShopOwned, Base):
    """A placed order. The customer, address and money values are copies taken when the order was placed,
    so later changes (or a deleted account, which sets user_id to NULL) never change past orders.
    Money uses Double: on MySQL a plain Float loses paise on large amounts."""
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")     # pending, confirmed, packed, shipped, delivered, cancelled
    payment_method: Mapped[str] = mapped_column(String(20), default="cod")
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_email: Mapped[str] = mapped_column(String(254))
    customer_phone: Mapped[str] = mapped_column(String(20), default="")
    name: Mapped[str] = mapped_column(String(120))                         # delivery address
    phone: Mapped[str] = mapped_column(String(20))
    address: Mapped[str] = mapped_column(String(300))
    city: Mapped[str] = mapped_column(String(80))
    state: Mapped[str] = mapped_column(String(80))
    pincode: Mapped[str] = mapped_column(String(6))
    subtotal: Mapped[float] = mapped_column(Double)
    shipping: Mapped[float] = mapped_column(Double)
    tax: Mapped[float] = mapped_column(Double)
    total: Mapped[float] = mapped_column(Double)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    items: Mapped[list["OrderItem"]] = relationship(cascade="all, delete-orphan", order_by="OrderItem.id")
    requests: Mapped[list["OrderRequest"]] = relationship(cascade="all, delete-orphan")


class OrderItem(ShopOwned, Base):
    """One product on an order, with its name and price as they were. product_id becomes NULL if the product is deleted."""
    __tablename__ = "order_items"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id", ondelete="SET NULL"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    price: Mapped[float] = mapped_column(Double)
    quantity: Mapped[int] = mapped_column(Integer)


class OrderRequest(ShopOwned, Base):
    """Why a customer cancelled an order, or asked to return it. At most one of each kind per order."""
    __tablename__ = "order_requests"
    __table_args__ = (UniqueConstraint("order_id", "kind", name="uq_request_order_kind"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(10))                          # cancel | return
    reason: Mapped[str] = mapped_column(String(40))
    comment: Mapped[str] = mapped_column(String(500), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Activity(ShopOwned, Base):
    """One thing an admin did. user_name is a copy, so the log still reads well if the account is removed."""
    __tablename__ = "activity_log"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_name: Mapped[str] = mapped_column(String(120))
    action: Mapped[str] = mapped_column(String(10), index=True)            # login, create, update, delete, status
    target: Mapped[str] = mapped_column(String(200))
    details: Mapped[str] = mapped_column(String(500), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)

# ---- Shop separation. session.info["shop_id"] is set from the login token or the shop key, never from form data ----
@event.listens_for(SessionLocal, "do_orm_execute")
def only_this_shop(state):
    """Adds 'shop_id = this shop' to every read, update and delete. With no shop set, nothing matches."""
    if state.execution_options.get("all_shops") or state.is_column_load:
        return
    if state.is_select or state.is_update or state.is_delete:
        shop_id = state.session.info.get("shop_id", 0)
        state.statement = state.statement.options(
            with_loader_criteria(ShopOwned, lambda cls: cls.shop_id == shop_id, include_aliases=True))


@event.listens_for(SessionLocal, "before_flush")
def stamp_shop(session, context, instances):
    """New rows get this shop's id. Saving into another shop, or with no shop, is refused."""
    for row in [*session.new, *session.dirty]:
        if isinstance(row, ShopOwned):
            shop_id = session.info.get("shop_id")
            if row.shop_id is None:
                row.shop_id = shop_id
            if not shop_id or row.shop_id != shop_id:
                raise RuntimeError("Refused: this row does not belong to the current shop.")