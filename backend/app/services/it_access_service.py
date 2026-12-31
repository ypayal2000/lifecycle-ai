
from datetime import datetime, timezone
import json

from fastapi import HTTPException
import httpx
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload
from pydantic import ValidationError

from app.models.employee import Employee, EmployeeStatus
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.models.onboarding import OnboardingRequest, OnboardingStatus
from app.models.it_access_request import (
    ITAccessRequest,
    ITAccessRequestStatus,
    ITAccessRequestType,
)
from app.models.it_access_item import (
    ITAccessItem,
    ITApplication,
    ITAccessItemStatus,
)
from app.models.it_access_audit import ITAccessAudit
from app.models.user import User
from app.schemas.it_access import ITAccessRequestCreate
from app.schemas.it_access import (
    ITAccessRecommendationModelOutput,
    ITAccessRecommendationResponse,
)
from app.core.config import settings
from app.integrations.ollama_client import generate_json_response

def _record_audit(
    db: Session,
    access_request_id: int,
    actor_user_id: int | None,
    action: str,
    description: str | None = None,
    access_item_id: int | None = None,
    audit_metadata: dict | None = None,
) -> None:
    db.add(
        ITAccessAudit(
            access_request_id=access_request_id,
            access_item_id=access_item_id,
            actor_user_id=actor_user_id,
            action=action,
            description=description,
            audit_metadata=audit_metadata,
        )
    )


def create_it_access_request(
    db: Session,
    onboarding_id: int,
    requested_by_user_id: int | None = None,
) -> ITAccessRequest:
    """
    Create one IT access request for an approved onboarding.
    Creates one pending item for each supported application.
    """

    onboarding = db.scalar(
        select(OnboardingRequest).where(
            OnboardingRequest.id == onboarding_id
        )
    )

    if not onboarding:
        raise HTTPException(
            status_code=404,
            detail="Onboarding request not found",
        )

    existing = db.scalar(
        select(ITAccessRequest).where(
            ITAccessRequest.onboarding_id == onboarding_id
        )
    )

    if existing:
        return existing

    if onboarding.status.value != "APPROVED":
        raise HTTPException(
            status_code=409,
            detail="IT access can only be requested for approved onboarding",
        )

    employee = db.get(Employee, onboarding.employee_id)

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found",
        )

    try:
        access_request = ITAccessRequest(
            employee_id=employee.id,
            onboarding_id=onboarding.id,
            request_type=ITAccessRequestType.ONBOARDING,
            status=ITAccessRequestStatus.REQUESTED,
            requested_by_user_id=requested_by_user_id,
        )

        db.add(access_request)
        db.flush()

        applications = [
            ITApplication.GOOGLE_WORKSPACE,
            ITApplication.GITHUB,
            ITApplication.SLACK,
            ITApplication.JIRA,
        ]

        for application in applications:
            db.add(
                ITAccessItem(
                    access_request_id=access_request.id,
                    application=application,
                    access_level="STANDARD",
                    status=ITAccessItemStatus.PENDING,
                )
            )

        _record_audit(
            db=db,
            access_request_id=access_request.id,
            actor_user_id=requested_by_user_id,
            action="IT_ACCESS_REQUEST_CREATED",
            description="IT access request created for approved onboarding",
            audit_metadata={
                "onboarding_id": onboarding.id,
                "employee_id": employee.id,
                "applications": [
                    application.value
                    for application in applications
                ],
            },
        )

        db.flush()

        return access_request

    except IntegrityError:
        raise


def list_it_access_requests(
    db: Session,
    status: ITAccessRequestStatus | None = None,
) -> list[ITAccessRequest]:

    query = (
        select(ITAccessRequest)
        .options(selectinload(ITAccessRequest.items))
        .order_by(ITAccessRequest.requested_at.desc())
    )

    if status:
        query = query.where(
            ITAccessRequest.status == status
        )

    return list(db.scalars(query).all())


def get_it_access_request(
    db: Session,
    access_request_id: int,
) -> ITAccessRequest:

    access_request = db.scalar(
        select(ITAccessRequest)
        .options(selectinload(ITAccessRequest.items))
        .where(ITAccessRequest.id == access_request_id)
    )

    if not access_request:
        raise HTTPException(
            status_code=404,
            detail="IT access request not found",
        )

    return access_request


def review_it_access_item(
    db: Session,
    access_request_id: int,
    item_id: int,
    decision: ITAccessItemStatus,
    comments: str | None,
    current_user: User,
) -> ITAccessItem:

    if decision not in (
        ITAccessItemStatus.APPROVED,
        ITAccessItemStatus.REJECTED,
    ):
        raise HTTPException(
            status_code=422,
            detail="Review decision must be APPROVED or REJECTED",
        )

    if decision == ITAccessItemStatus.REJECTED and not (
        comments and comments.strip()
    ):
        raise HTTPException(
            status_code=422,
            detail="A rejection reason is required",
        )

    access_request = db.scalar(
        select(ITAccessRequest)
        .where(ITAccessRequest.id == access_request_id)
        .with_for_update()
    )

    if not access_request:
        raise HTTPException(
            status_code=404,
            detail="IT access request not found",
        )

    item = db.scalar(
        select(ITAccessItem)
        .where(
            ITAccessItem.id == item_id,
            ITAccessItem.access_request_id == access_request_id,
        )
        .with_for_update()
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Application access item not found",
        )

    if item.status != ITAccessItemStatus.PENDING:
        raise HTTPException(
            status_code=409,
            detail="This application access item has already been reviewed",
        )

    now = datetime.now(timezone.utc)

    try:
        item.status = decision

        access_request.reviewed_by_user_id = current_user.id
        access_request.reviewed_at = now
        access_request.comments = comments.strip() if comments else None

        all_items = db.scalars(
            select(ITAccessItem).where(
                ITAccessItem.access_request_id == access_request_id
            )
        ).all()

        statuses = [
            existing_item.status
            for existing_item in all_items
        ]

        if all(
            status in (
                ITAccessItemStatus.APPROVED,
                ITAccessItemStatus.REJECTED,
            )
            for status in statuses
        ):
            if any(
                status == ITAccessItemStatus.APPROVED
                for status in statuses
            ):
                access_request.status = ITAccessRequestStatus.APPROVED
            else:
                access_request.status = ITAccessRequestStatus.REJECTED

                if access_request.request_type == ITAccessRequestType.ONBOARDING:
                    onboarding = db.get(OnboardingRequest, access_request.onboarding_id)
                    employee = db.get(Employee, access_request.employee_id)
                    if onboarding:
                        onboarding.status = OnboardingStatus.FAILED
                        onboarding.rejection_reason = (
                            "All requested IT access items were rejected"
                        )
                    if employee:
                        employee.status = EmployeeStatus.INACTIVE
                        db.add(
                            EmployeeLifecycleEvent(
                                employee_id=employee.id,
                                event_type="ONBOARDING_FAILED",
                                description="All requested IT access items were rejected",
                                event_metadata={
                                    "onboarding_id": access_request.onboarding_id,
                                    "it_access_request_id": access_request.id,
                                },
                            )
                        )
        else:
            access_request.status = ITAccessRequestStatus.UNDER_REVIEW

        _record_audit(
            db=db,
            access_request_id=access_request_id,
            access_item_id=item.id,
            actor_user_id=current_user.id,
            action=f"APPLICATION_ACCESS_{decision.value}",
            description=comments,
            audit_metadata={
                "application": item.application.value,
                "access_level": item.access_level,
            },
        )

        db.flush()

        return item

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Application access review conflicts with existing data",
        )


def update_provisioning_status(
    db: Session,
    access_request_id: int,
    item_id: int,
    status: ITAccessItemStatus,
    current_user: User,
    external_account_id: str | None = None,
    provisioning_reference: str | None = None,
    error_message: str | None = None,
) -> ITAccessItem:

    allowed_statuses = (
        ITAccessItemStatus.IN_PROGRESS,
        ITAccessItemStatus.PROVISIONED,
        ITAccessItemStatus.FAILED,
    )

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=422,
            detail="Invalid provisioning status",
        )

    access_request = db.scalar(
        select(ITAccessRequest)
        .where(ITAccessRequest.id == access_request_id)
        .with_for_update()
    )

    if not access_request:
        raise HTTPException(
            status_code=404,
            detail="IT access request not found",
        )

    item = db.scalar(
        select(ITAccessItem)
        .where(
            ITAccessItem.id == item_id,
            ITAccessItem.access_request_id == access_request_id,
        )
        .with_for_update()
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Application access item not found",
        )

    if item.status not in (
        ITAccessItemStatus.APPROVED,
        ITAccessItemStatus.IN_PROGRESS,
        ITAccessItemStatus.FAILED,
    ):
        raise HTTPException(
            status_code=409,
            detail="Application access must be approved before provisioning",
        )

    if status == ITAccessItemStatus.PROVISIONED and not external_account_id:
        raise HTTPException(
            status_code=422,
            detail="External account ID is required when provisioning succeeds",
        )

    if status == ITAccessItemStatus.FAILED and not error_message:
        raise HTTPException(
            status_code=422,
            detail="An error message is required when provisioning fails",
        )

    try:
        now = datetime.now(timezone.utc)

        item.status = status

        if external_account_id is not None:
            item.external_account_id = external_account_id

        if provisioning_reference is not None:
            item.provisioning_reference = provisioning_reference

        item.error_message = error_message

        if status == ITAccessItemStatus.PROVISIONED:
            item.provisioned_at = now

        access_request.status = ITAccessRequestStatus.IN_PROGRESS

        if (
            access_request.request_type == ITAccessRequestType.ONBOARDING
            and access_request.onboarding_id is not None
        ):
            onboarding = db.get(OnboardingRequest, access_request.onboarding_id)
            if onboarding and onboarding.status == OnboardingStatus.APPROVED:
                onboarding.status = OnboardingStatus.IN_PROGRESS

        all_items = db.scalars(
            select(ITAccessItem).where(
                ITAccessItem.access_request_id == access_request_id
            )
        ).all()

        if all(
            existing_item.status in (
                ITAccessItemStatus.PROVISIONED,
                ITAccessItemStatus.REJECTED,
            )
            for existing_item in all_items
        ):
            access_request.status = ITAccessRequestStatus.COMPLETED
            access_request.completed_at = now

            if (
                access_request.request_type == ITAccessRequestType.ONBOARDING
                and access_request.onboarding_id is not None
            ):
                onboarding = db.get(
                    OnboardingRequest,
                    access_request.onboarding_id,
                )
                employee = db.get(Employee, access_request.employee_id)
                if onboarding:
                    onboarding.status = OnboardingStatus.COMPLETED
                    onboarding.completed_at = now
                if employee:
                    employee.status = EmployeeStatus.ACTIVE
                    db.add(
                        EmployeeLifecycleEvent(
                            employee_id=employee.id,
                            event_type="ONBOARDING_COMPLETED",
                            description="Onboarding completed after IT access processing",
                            event_metadata={
                                "onboarding_id": access_request.onboarding_id,
                                "it_access_request_id": access_request.id,
                            },
                        )
                    )

        elif any(
            existing_item.status == ITAccessItemStatus.FAILED
            for existing_item in all_items
        ):
            access_request.status = ITAccessRequestStatus.FAILED

        _record_audit(
            db=db,
            access_request_id=access_request_id,
            access_item_id=item.id,
            actor_user_id=current_user.id,
            action=f"PROVISIONING_{status.value}",
            description=error_message,
            audit_metadata={
                "application": item.application.value,
                "external_account_id": external_account_id,
                "provisioning_reference": provisioning_reference,
            },
        )

        db.flush()

        return item

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Provisioning update conflicts with existing data",
        )


def get_it_access_audit_history(
    db: Session,
    access_request_id: int,
) -> list[ITAccessAudit]:

    access_request = db.get(
        ITAccessRequest,
        access_request_id,
    )

    if not access_request:
        raise HTTPException(
            status_code=404,
            detail="IT access request not found",
        )

    query = (
        select(ITAccessAudit)
        .where(
            ITAccessAudit.access_request_id == access_request_id
        )
        .order_by(ITAccessAudit.occurred_at.desc())
    )

    return list(db.scalars(query).all())


def create_additional_access_request(
    db: Session,
    payload: ITAccessRequestCreate,
    current_user: User,
) -> ITAccessRequest:
    """
    Create an additional IT access request for an existing active employee.
    Creates only the applications selected in the request.
    """

    # 1. Validate request type.
    if payload.request_type != ITAccessRequestType.ADDITIONAL_ACCESS:
        raise HTTPException(
            status_code=422,
            detail="This endpoint only supports ADDITIONAL_ACCESS requests",
        )

    # 2. Validate employee exists.
    employee = db.get(Employee, payload.employee_id)

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found",
        )

    # 3. Only active employees can request additional access.
    if employee.status != EmployeeStatus.ACTIVE:
        raise HTTPException(
            status_code=409,
            detail="Additional access can only be requested for active employees",
        )

    # 4. Prevent duplicate applications in the same request.
    applications = [
        item.application for item in payload.items
    ]

    if len(applications) != len(set(applications)):
        raise HTTPException(
            status_code=422,
            detail="Duplicate applications are not allowed in the same request",
        )

    # 5. Create the parent request.
    access_request = ITAccessRequest(
        employee_id=employee.id,
        onboarding_id=None,
        request_type=ITAccessRequestType.ADDITIONAL_ACCESS,
        status=ITAccessRequestStatus.REQUESTED,
        requested_by_user_id=current_user.id,
        comments=payload.comments.strip() if payload.comments else None,
    )

    try:
        db.add(access_request)
        db.flush()

        # 6. Create only the selected application items.
        for requested_item in payload.items:
            access_item = ITAccessItem(
                access_request_id=access_request.id,
                application=requested_item.application,
                access_level=requested_item.access_level.strip(),
                status=ITAccessItemStatus.PENDING,
            )
            db.add(access_item)

        # 7. Record audit event.
        _record_audit(
            db=db,
            access_request_id=access_request.id,
            actor_user_id=current_user.id,
            action="ADDITIONAL_ACCESS_REQUEST_CREATED",
            description=(
                payload.comments.strip()
                if payload.comments
                else "Additional application access requested"
            ),
            audit_metadata={
                "employee_id": employee.id,
                "employee_code": employee.employee_code,
                "applications": [
                    {
                        "application": item.application.value,
                        "access_level": item.access_level,
                    }
                    for item in payload.items
                ],
            },
        )

        # Flush so database constraint errors are raised here.
        db.flush()

        return access_request

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Could not create the additional IT access request",
        )


def _parse_recommendation_response(
    raw_response: str,
) -> ITAccessRecommendationModelOutput:
    response_data = json.loads(raw_response)
    if not isinstance(response_data, dict):
        raise ValueError("AI response must be an object")

    raw_recommendations = response_data.get("recommendations")
    if not isinstance(raw_recommendations, list):
        raise ValueError("AI response recommendations must be a list")

    normalized_recommendations = []
    seen_applications = set()
    for item in raw_recommendations:
        if not isinstance(item, dict):
            raise ValueError("AI response recommendation must be an object")

        application = item.get("application")
        if not isinstance(application, str):
            raise ValueError("AI response application must be a string")

        application = application.strip().upper()
        if application in seen_applications:
            continue

        seen_applications.add(application)
        normalized_recommendations.append(
            {
                **item,
                "application": application,
                "access_level": str(
                    item.get("access_level", "STANDARD")
                ).upper(),
            }
        )

    response_data["recommendations"] = normalized_recommendations
    return ITAccessRecommendationModelOutput.model_validate(response_data)


async def recommend_it_access(
    db: Session,
    employee_id: int,
) -> ITAccessRecommendationResponse:
    employee = db.scalar(
        select(Employee)
        .options(selectinload(Employee.department))
        .where(Employee.id == employee_id)
    )

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found",
        )

    applications = [application.value for application in ITApplication]
    prompt = (
        "You are an IT access recommendation assistant. Your output is only "
        "a draft for an IT administrator; you do not grant or provision access.\n"
        f"Employee designation: {employee.designation}\n"
        f"Department: {employee.department.name}\n"
        f"Supported applications: {', '.join(applications)}\n"
        "Recommend only applications that are reasonably relevant to this role. "
        "Use only the supported application names and STANDARD access level. "
        "If the role does not clearly need an application, omit it. "
        "Return JSON with this shape: {\"summary\": \"short explanation\", "
        "\"recommendations\": [{\"application\": \"GITHUB\", "
        "\"rationale\": \"why this role may need it\", "
        "\"access_level\": \"STANDARD\"}]}"
    )

    try:
        raw_response = await generate_json_response(
            prompt,
            ITAccessRecommendationModelOutput.model_json_schema(),
        )
        generated = _parse_recommendation_response(raw_response)
    except (httpx.HTTPError, ValueError, ValidationError) as exc:
        raise HTTPException(
            status_code=502,
            detail="AI service could not produce a valid access recommendation",
        ) from exc

    return ITAccessRecommendationResponse(
        employee_id=employee.id,
        designation=employee.designation,
        department=employee.department.name,
        model=settings.OLLAMA_MODEL,
        summary=generated.summary,
        recommendations=generated.recommendations,
        advisory_only=True,
    )
