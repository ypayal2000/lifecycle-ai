
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.onboarding import (
    OnboardingCreate,
    OnboardingResponse,
)
from app.services import onboarding_service
from app.api.dependencies import require_roles
from app.models.user import UserRole

router = APIRouter(
    prefix="/onboarding",
    tags=["Employee Onboarding"],
)


@router.post(
    "/requests",
    response_model=OnboardingResponse,
    status_code=status.HTTP_201_CREATED,
)

def create_onboarding_request(
    payload: OnboardingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles(UserRole.HR_ADMIN)),
):

    return onboarding_service.create_onboarding(
        db,
        payload.model_dump(),
    )


@router.get(
    "/requests/{onboarding_id}",
    response_model=OnboardingResponse,
)
def get_onboarding_request(
    onboarding_id: int,
    db: Session = Depends(get_db),
):

    return onboarding_service.get_onboarding(
        db,
        onboarding_id,
    )
