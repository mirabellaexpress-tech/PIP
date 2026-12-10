
from getpass import getpass

from sqlalchemy.exc import SQLAlchemyError

from database import SessionLocal
from models import User


VALID_ROLES = {
    "admin",
    "researcher",
    "reviewer",
    "auditor",
}


def main():
    print("\nPIP - Secure User Role Management")
    print("---------------------------------")

    email = input("Enter registered user email: ").strip().lower()

    if not email:
        print("Email is required.")
        return

    role = input(
        "Enter new role (admin/researcher/reviewer/auditor): "
    ).strip().lower()

    if role not in VALID_ROLES:
        print("Invalid role. No changes made.")
        return

    confirmation = getpass(
        "Enter confirmation word PROMOTE to continue: "
    )

    if confirmation != "PROMOTE":
        print("Confirmation failed. No changes made.")
        return

    db = SessionLocal()

    try:
        user = (
            db.query(User)
            .filter(User.email == email)
            .first()
        )

        if user is None:
            print("User not found. No changes made.")
            return

        print("\nUser found:")
        print("User ID:", user.id)
        print("Email:", user.email)
        print("Current role:", user.role)
        print("New role:", role)

        final_confirmation = getpass(
            "Type CHANGE ROLE to apply this change: "
        )

        if final_confirmation != "CHANGE ROLE":
            print("Final confirmation failed. No changes made.")
            return

        user.role = role
        db.commit()
        db.refresh(user)

        print("\nRole successfully updated.")
        print("User ID:", user.id)
        print("New role:", user.role)

    except SQLAlchemyError:
        db.rollback()
        print("Database error. Role change was rolled back.")

    finally:
        db.close()


if __name__ == "__main__":
    main()
