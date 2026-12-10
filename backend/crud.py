
from sqlalchemy import select
from sqlalchemy.orm import Session

from models import User
from schemas import UserCreate
from security import hash_password


def get_user_by_email(
    db: Session,
    email: str,
) -> User | None:
    statement = select(User).where(User.email == email)
    return db.scalar(statement)


def create_user(
    db: Session,
    user_data: UserCreate,
) -> User:
    hashed_password = hash_password(user_data.password)

    new_user = User(
        email=str(user_data.email).lower(),
        hashed_password=hashed_password,
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user
