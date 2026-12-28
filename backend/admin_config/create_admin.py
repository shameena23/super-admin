"""Create a shop and its admin account.  Run from the project folder:  python -m backend.admin_config.create_admin
Asks for name, email and password (the password is not shown while you type)."""
import getpass
import secrets
import sys
from email_validator import EmailNotValidError, validate_email
from sqlalchemy import select
from .database import SessionLocal, init_db
from .models import Shop, StoreSettings, User
from .security import hash_password


def main():
    init_db()
    shop_name = input("Shop name: ").strip()
    name = input("Admin name: ").strip()
    email = input("Admin email: ").strip().lower()
    password = getpass.getpass("Password (8 or more characters): ")
    if getpass.getpass("Repeat password: ") != password:
        sys.exit("The passwords do not match.")
    try:                                   # the same check the login form uses, so you can always sign in afterwards
        email = validate_email(email, check_deliverability=False).normalized.lower()
    except EmailNotValidError as err:
        sys.exit("That email is not valid: %s" % err)
    if len(shop_name) < 2 or len(name) < 2 or len(password) < 8 or len(password) > 72:
        sys.exit("Enter a shop name, admin name and a password of 8 to 72 characters.")
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == email, User.role == "admin").execution_options(all_shops=True)):
            sys.exit("An account with this email already exists.")
        shop = Shop(name=shop_name, api_key=secrets.token_urlsafe(32))
        db.add(shop)
        db.flush()
        db.info["shop_id"] = shop.id
        db.add(StoreSettings(name=shop_name))
        db.add(User(name=name, email=email, password_hash=hash_password(password), role="admin"))
        db.commit()
        print("Shop key for this shop's website:", shop.api_key)
    print("Admin created. Sign in at /admin/login.html")


if __name__ == "__main__":
    main()
