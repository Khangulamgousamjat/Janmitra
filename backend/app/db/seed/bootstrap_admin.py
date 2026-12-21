"""Env-driven CLI to bootstrap developer_main_admin (ZERO hardcoded passwords)."""

import os

from argon2 import PasswordHasher
from sqlalchemy import select

from app.db.enums import AccountStatus, ActorType, AuthProvider, RoleCode
from app.db.session import get_session_factory
from app.models.governance import AuditEvent
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment


def main() -> None:
    email = os.environ.get("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
    name = os.environ.get("BOOTSTRAP_ADMIN_NAME", "").strip()
    password = os.environ.get("BOOTSTRAP_ADMIN_PASSWORD", "")  # NEVER trim passwords!

    if not email or not name or len(password) < 12:
        raise SystemExit(
            "Refusing to bootstrap: set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME, "
            "and BOOTSTRAP_ADMIN_PASSWORD (>= 12 chars) in environment."
        )

    hasher = PasswordHasher()
    factory = get_session_factory()
    with factory() as db:
        if db.scalar(select(User).where(User.email_normalized == email)):
            print("Bootstrap admin already exists — no changes made.")
            return

        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        if not role:
            raise SystemExit("Run seed_runner before bootstrap_admin so roles exist.")

        user = User(
            display_name=name,
            email_normalized=email,
            password_hash=hasher.hash(password),
            account_status=AccountStatus.ACTIVE,
            preferred_language="en",
        )
        db.add(user)
        db.flush()

        db.add(
            AuthIdentity(
                user_id=user.id,
                provider=AuthProvider.EMAIL_PASSWORD,
                provider_subject=email,
            )
        )
        db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, status="ACTIVE"))
        db.add(
            AuditEvent(
                actor_type=ActorType.SYSTEM,
                action="BOOTSTRAP_MAIN_ADMIN_CREATED",
                entity_type="user",
                entity_id=str(user.id),
                reason="Initial env-driven developer_main_admin bootstrap",
                outcome="SUCCESS",
            )
        )
        db.commit()
        print("Bootstrapped developer_main_admin successfully.")


if __name__ == "__main__":
    main()
