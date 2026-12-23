from fastapi import APIRouter

from app.api.v1.agents import agents_router
from app.api.v1.auth import account_router, auth_router
from app.api.v1.citizen import citizen_router
from app.api.v1.health import router as health_router
from app.api.v1.intake import intake_router
from app.api.v1.local_admin import local_admin_router
from app.api.v1.main_admin import main_admin_router
from app.api.v1.public import router as public_router
from app.api.v1.state_admin import state_admin_router
from app.api.v1.workflow import workflow_router

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health_router)
api_v1_router.include_router(public_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(account_router)
api_v1_router.include_router(intake_router)
api_v1_router.include_router(citizen_router)
api_v1_router.include_router(agents_router)
api_v1_router.include_router(workflow_router)
api_v1_router.include_router(local_admin_router)
api_v1_router.include_router(state_admin_router)
api_v1_router.include_router(main_admin_router)
