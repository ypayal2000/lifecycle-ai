from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.department import Department
from app.models.employee import Employee, EmployeeStatus
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.models.it_access_audit import ITAccessAudit
from app.models.it_access_item import ITAccessItem, ITAccessItemStatus
from app.models.it_access_request import (
    ITAccessRequest,
    ITAccessRequestStatus,
)
from app.models.onboarding import OnboardingRequest, OnboardingStatus
from app.models.outbox_event import OutboxEvent, OutboxStatus
from app.models.user import User, UserRole


def _count(db: Session, model, *conditions) -> int:
    statement = select(func.count()).select_from(model)
    if conditions:
        statement = statement.where(*conditions)
    return db.scalar(statement) or 0


def _status_counts(db: Session, model, status_column) -> list[dict]:
    rows = db.execute(
        select(status_column, func.count())
        .select_from(model)
        .group_by(status_column)
    ).all()
    return [
        {"label": status.value.replace("_", " ").title(), "value": count}
        for status, count in rows
    ]


def get_dashboard_summary(db: Session, user: User) -> dict:
    recent_activity: list[dict] = []
    sections: list[dict] = []

    if user.role == UserRole.HR_ADMIN:
        total_employees = _count(db, Employee)
        active_employees = _count(
            db,
            Employee,
            Employee.status == EmployeeStatus.ACTIVE,
        )
        pending_onboarding = _count(
            db,
            Employee,
            Employee.status == EmployeeStatus.PENDING_ONBOARDING,
        )
        pending_approvals = _count(
            db,
            OnboardingRequest,
            OnboardingRequest.status == OnboardingStatus.PENDING_APPROVAL,
        )

        events = db.execute(
            select(EmployeeLifecycleEvent, Employee)
            .join(Employee, Employee.id == EmployeeLifecycleEvent.employee_id)
            .order_by(EmployeeLifecycleEvent.occurred_at.desc())
            .limit(8)
        ).all()
        recent_activity = [
            {
                "id": event.id,
                "title": f"{employee.first_name} {employee.last_name}",
                "description": event.description or event.event_type.replace("_", " ").title(),
                "status": event.event_type.replace("_", " ").title(),
                "occurred_at": event.occurred_at,
            }
            for event, employee in events
        ]
        sections = [
            {
                "title": "Employee status",
                "items": _status_counts(db, Employee, Employee.status),
            },
            {
                "title": "Onboarding status",
                "items": _status_counts(db, OnboardingRequest, OnboardingRequest.status),
            },
        ]
        cards = [
            {"label": "Total employees", "value": total_employees, "href": "/employees"},
            {"label": "Active employees", "value": active_employees, "href": "/employees?status=ACTIVE"},
            {"label": "Pending onboarding", "value": pending_onboarding, "href": "/onboarding"},
            {"label": "Pending approvals", "value": pending_approvals, "href": "/onboarding"},
        ]

    elif user.role == UserRole.MANAGER:
        assigned = OnboardingRequest.manager_email == user.email
        assigned_count = _count(db, OnboardingRequest, assigned)
        pending = _count(
            db,
            OnboardingRequest,
            assigned,
            OnboardingRequest.status == OnboardingStatus.PENDING_APPROVAL,
        )
        approved = _count(
            db,
            OnboardingRequest,
            assigned,
            OnboardingRequest.status == OnboardingStatus.APPROVED,
        )
        in_progress = _count(
            db,
            OnboardingRequest,
            assigned,
            OnboardingRequest.status == OnboardingStatus.IN_PROGRESS,
        )

        rows = db.execute(
            select(OnboardingRequest, Employee)
            .join(Employee, Employee.id == OnboardingRequest.employee_id)
            .where(assigned)
            .order_by(OnboardingRequest.updated_at.desc())
            .limit(8)
        ).all()
        recent_activity = [
            {
                "id": request.id,
                "title": f"{employee.first_name} {employee.last_name}",
                "description": f"Onboarding {request.status.value.replace('_', ' ').lower()}",
                "status": request.status.value.replace("_", " ").title(),
                "occurred_at": request.updated_at,
            }
            for request, employee in rows
        ]
        sections = [
            {
                "title": "My onboarding requests",
                "items": _status_counts_for_manager(db, user),
            }
        ]
        cards = [
            {"label": "Assigned requests", "value": assigned_count, "href": "/onboarding"},
            {"label": "Pending decisions", "value": pending, "href": "/approvals"},
            {"label": "Approved requests", "value": approved, "href": "/onboarding"},
            {"label": "In progress", "value": in_progress, "href": "/onboarding"},
        ]

    else:
        review_count = _count(
            db,
            ITAccessRequest,
            ITAccessRequest.status.in_(
                [ITAccessRequestStatus.REQUESTED, ITAccessRequestStatus.UNDER_REVIEW]
            ),
        )
        provisioned_count = _count(
            db,
            ITAccessItem,
            ITAccessItem.status == ITAccessItemStatus.PROVISIONED,
        )
        provisioning_count = _count(
            db,
            ITAccessItem,
            ITAccessItem.status.in_(
                [ITAccessItemStatus.APPROVED, ITAccessItemStatus.IN_PROGRESS, ITAccessItemStatus.FAILED]
            ),
        )
        pending_outbox = _count(
            db,
            OutboxEvent,
            OutboxEvent.status == OutboxStatus.PENDING,
        )

        audits = db.execute(
            select(ITAccessAudit, ITAccessRequest, Employee)
            .join(ITAccessRequest, ITAccessRequest.id == ITAccessAudit.access_request_id)
            .join(Employee, Employee.id == ITAccessRequest.employee_id)
            .order_by(ITAccessAudit.occurred_at.desc())
            .limit(8)
        ).all()
        recent_activity = [
            {
                "id": audit.id,
                "title": f"{employee.first_name} {employee.last_name}",
                "description": audit.description or audit.action.replace("_", " ").title(),
                "status": audit.action.replace("_", " ").title(),
                "occurred_at": audit.occurred_at,
            }
            for audit, _request, employee in audits
        ]
        sections = [
            {
                "title": "IT access request status",
                "items": _status_counts(db, ITAccessRequest, ITAccessRequest.status),
            },
            {
                "title": "Provisioning status",
                "items": _status_counts(db, ITAccessItem, ITAccessItem.status),
            },
            {
                "title": "Workflow event queue",
                "items": _status_counts(db, OutboxEvent, OutboxEvent.status),
            },
        ]
        cards = [
            {"label": "Requests for review", "value": review_count, "href": "/it-access"},
            {"label": "Items provisioned", "value": provisioned_count, "href": "/it-access"},
            {"label": "Items needing provisioning", "value": provisioning_count, "href": "/it-access"},
            {"label": "Pending workflow events", "value": pending_outbox, "href": "/workflows"},
        ]

    return {
        "role": user.role.value,
        "cards": cards,
        "sections": sections,
        "recent_activity": recent_activity,
    }


def _status_counts_for_manager(db: Session, user: User) -> list[dict]:
    rows = db.execute(
        select(OnboardingRequest.status, func.count())
        .where(OnboardingRequest.manager_email == user.email)
        .group_by(OnboardingRequest.status)
    ).all()
    return [
        {"label": status.value.replace("_", " ").title(), "value": count}
        for status, count in rows
    ]
