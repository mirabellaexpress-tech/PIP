
from fastapi import Depends, HTTPException, status

from auth_dependencies import get_current_user
from models import User


VALID_ROLES = {
    "admin",
    "researcher",
    "reviewer",
    "auditor",
}


def require_roles(*allowed_roles: str):
    if not allowed_roles:
        raise ValueError("At least one allowed role must be specified.")

    if not set(allowed_roles).issubset(VALID_ROLES):
        raise ValueError("An invalid role was specified.")

    def role_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )

        return current_user

    return role_checker
