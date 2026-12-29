
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.onboarding import OnboardingRequest


def create_onboarding(
    db: Session,
    data: dict,
):

    onboarding = OnboardingRequest(**data)

    db.add(onboarding)
    db.flush()

    return onboarding


def get_onboarding(
    db: Session,
    onboarding_id: int,
):

    statement = (
        select(OnboardingRequest)
        .options(joinedload(OnboardingRequest.employee))
        .where(OnboardingRequest.id == onboarding_id)
    )

    return db.scalars(statement).unique().first()


def get_onboarding_by_employee(
    db: Session,
    employee_id: int,
):

    statement = select(OnboardingRequest).where(
        OnboardingRequest.employee_id == employee_id
    )

    return db.scalars(statement).first()
