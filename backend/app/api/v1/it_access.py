
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles
from app.core.database import get_db

from app.models.user import User, UserRole
from app.models.it_access_request import ITAccessRequestStatus
from app.models.it_access_item import ITAccessItemStatus

from app.schemas.it_access import (
    ITAccessRequestResponse,
    ITAccessItemResponse,
    ITAccessReviewRequest,
    ITAccessProvisioningUpdate,
    ITAccessAuditResponse,
    ITAccessRequestCreate,
    ITAccessRecommendationRequest,
    ITAccessRecommendationResponse,
)

from app.services import it_access_service


router = APIRouter(
    prefix="/it-access",
    tags=["IT Access Management"],
)


@router.post(
    "/recommendations",
    response_model=ITAccessRecommendationResponse,
)
async def recommend_access(
    payload: ITAccessRecommendationRequest,
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    return await it_access_service.recommend_it_access(
        db=db,
        employee_id=payload.employee_id,
    )


@router.get(
    "/",
    response_model=list[ITAccessRequestResponse],
)
def list_access_requests(
    status: ITAccessRequestStatus | None = Query(default=None),
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    return it_access_service.list_it_access_requests(
        db=db,
        status=status,
    )


@router.get(
    "/{access_request_id}",
    response_model=ITAccessRequestResponse,
)
def get_access_request(
    access_request_id: int,
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    return it_access_service.get_it_access_request(
        db=db,
        access_request_id=access_request_id,
    )


@router.post(
    "/{access_request_id}/items/{item_id}/review",
    response_model=ITAccessItemResponse,
)
def review_access_item(
    access_request_id: int,
    item_id: int,
    payload: ITAccessReviewRequest,
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    item = it_access_service.review_it_access_item(
        db=db,
        access_request_id=access_request_id,
        item_id=item_id,
        decision=payload.status,
        comments=payload.comments,
        current_user=current_user,
    )

    db.commit()
    db.refresh(item)

    return item


@router.patch(
    "/{access_request_id}/items/{item_id}/provisioning",
    response_model=ITAccessItemResponse,
)
def update_access_provisioning(
    access_request_id: int,
    item_id: int,
    payload: ITAccessProvisioningUpdate,
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    item = it_access_service.update_provisioning_status(
        db=db,
        access_request_id=access_request_id,
        item_id=item_id,
        status=payload.status,
        current_user=current_user,
        external_account_id=payload.external_account_id,
        provisioning_reference=payload.provisioning_reference,
        error_message=payload.error_message,
    )

    db.commit()
    db.refresh(item)

    return item


@router.get(
    "/{access_request_id}/audit",
    response_model=list[ITAccessAuditResponse],
)
def get_access_audit_history(
    access_request_id: int,
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    return it_access_service.get_it_access_audit_history(
        db=db,
        access_request_id=access_request_id,
    )


@router.post(
    "/requests",
    response_model=ITAccessRequestResponse,
    status_code=201,
)
def create_additional_access_request(
    payload: ITAccessRequestCreate,
    current_user: User = Depends(
        require_roles(UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    access_request = it_access_service.create_additional_access_request(
        db=db,
        payload=payload,
        current_user=current_user,
    )

    db.commit()

    return it_access_service.get_it_access_request(
        db=db,
        access_request_id=access_request.id,
    )
