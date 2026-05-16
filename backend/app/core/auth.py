"""
Authentication & Role-Based Access Control (RBAC)
Supports tiered admin roles: super_admin, admin, moderator.
"""

import httpx
from fastapi import Depends, HTTPException, Request
from app.core.config import settings
from app.core.logging import get_logger
from typing import List, Optional

logger = get_logger("auth")

# ── Role hierarchy ──────────────────────────────────────────
ROLE_HIERARCHY = {
    "super_admin": 3,
    "admin": 2,
    "moderator": 1,
    "user": 0,
}

ADMIN_ROLES = ["super_admin", "admin", "moderator"]


async def get_current_user(request: Request) -> dict:
    """Extract and validate the current user from the Authorization header."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")

    token = auth_header.split(" ", 1)[1]

    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{settings.SUPABASE_URL}/auth/v1/user",
            headers={"Authorization": f"Bearer {token}", "apikey": settings.SUPABASE_ANON_KEY},
        )

    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_data = resp.json()
    role = user_data.get("app_metadata", {}).get("role", "user")
    user_data["_role"] = role
    return user_data


def require_role(allowed_roles: List[str]):
    """
    Dependency factory: returns a FastAPI dependency that checks
    if the current user has one of the allowed roles.

    Usage:
        @router.get("/admin-only", dependencies=[Depends(require_role(["super_admin", "admin"]))])
        async def admin_endpoint(): ...
    """
    async def _check_role(user: dict = Depends(get_current_user)) -> dict:
        role = user.get("_role", "user")
        if role not in allowed_roles:
            logger.warning("access_denied", user_id=user.get("id"), role=role, required=allowed_roles)
            raise HTTPException(
                status_code=403,
                detail=f"Insufficient permissions. Required role: {', '.join(allowed_roles)}"
            )
        return user
    return _check_role


# ── Convenience dependencies ────────────────────────────────

# Any admin role (super_admin, admin, moderator)
require_any_admin = require_role(ADMIN_ROLES)

# Management level (super_admin, admin) — can edit content, manage cache, etc.
require_admin = require_role(["super_admin", "admin"])

# Super admin only — can manage users, view audit logs
require_super_admin = require_role(["super_admin"])


def get_user_role(user: dict) -> str:
    """Get the role string from a user dict."""
    return user.get("_role", "user")


def has_permission(user: dict, minimum_role: str) -> bool:
    """Check if user's role meets the minimum required role level."""
    user_level = ROLE_HIERARCHY.get(get_user_role(user), 0)
    required_level = ROLE_HIERARCHY.get(minimum_role, 0)
    return user_level >= required_level
