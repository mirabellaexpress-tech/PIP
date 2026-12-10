
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from auth_dependencies import get_current_user
from dependencies import get_db
from rbac import require_roles
from models import Investigation, ResearchReport
from schemas import (
    ResearchReportCreate,
    ResearchReportUpdate,
    ResearchReportResponse,
)


router = APIRouter(
    prefix="/reports",
    tags=["Research Reports"],
)


def get_report_by_id(
    report_id: int,
    current_user,
    db: Session,
):
    query = db.query(ResearchReport).filter(
        ResearchReport.id == report_id
    )

    # Researchers can only access their own reports.
    if current_user.role == "researcher":
        query = query.filter(
            ResearchReport.user_id == current_user.id
        )

    report = query.first()

    if report is None:
        raise HTTPException(
            status_code=404,
            detail="Research report not found",
        )

    return report


def check_report_access(report, current_user):
    if (
        current_user.role == "researcher"
        and report.user_id != current_user.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Research report not found",
        )


# Create report: researcher, reviewer, admin.
@router.post(
    "",
    response_model=ResearchReportResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_report(
    payload: ResearchReportCreate,
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    investigation = (
        db.query(Investigation)
        .filter(
            Investigation.id == payload.investigation_id,
            Investigation.user_id == current_user.id,
        )
        .first()
    )

    if investigation is None:
        raise HTTPException(
            status_code=404,
            detail="Investigation not found",
        )

    if investigation.status == "archived":
        raise HTTPException(
            status_code=409,
            detail="Cannot create a report for an archived investigation",
        )

    title = payload.title.strip()

    if not title:
        raise HTTPException(
            status_code=422,
            detail="Report title cannot be empty",
        )

    report = ResearchReport(
        user_id=current_user.id,
        investigation_id=investigation.id,
        title=title,
        executive_summary=payload.executive_summary.strip(),
        key_findings=payload.key_findings.strip(),
        research_limitations=payload.research_limitations.strip(),
        status="draft",
    )

    db.add(report)
    db.commit()
    db.refresh(report)

    return report


# Researchers see their own reports.
# Reviewers and admins can see all reports.
@router.get("")
def list_reports(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(ResearchReport)

    if current_user.role == "researcher":
        query = query.filter(
            ResearchReport.user_id == current_user.id
        )

    total_records = query.count()

    records = (
        query.order_by(ResearchReport.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return {
        "total_records": total_records,
        "limit": limit,
        "offset": offset,
        "results": records,
    }


# Authenticated users can view reports according to their role.
@router.get(
    "/{report_id}",
    response_model=ResearchReportResponse,
)
def get_report(
    report_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = get_report_by_id(
        report_id,
        current_user,
        db,
    )

    check_report_access(report, current_user)

    return report


# Update report.
@router.patch(
    "/{report_id}",
    response_model=ResearchReportResponse,
)
def update_report(
    report_id: int,
    payload: ResearchReportUpdate,
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    report = get_report_by_id(
        report_id,
        current_user,
        db,
    )

    check_report_access(report, current_user)

    if report.status == "final":
        raise HTTPException(
            status_code=409,
            detail="Final reports cannot be edited",
        )

    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="No update fields provided",
        )

    is_other_user_report = (
        report.user_id != current_user.id
    )

    # Reviewer can only finalize another user's report.
    # Admin can edit or finalize another user's draft report.
    if is_other_user_report:
        if current_user.role == "reviewer":
            if updates != {"status": "final"}:
                raise HTTPException(
                    status_code=403,
                    detail="Reviewers can only finalize another user's report",
                )

        elif current_user.role != "admin":
            raise HTTPException(
                status_code=403,
                detail="You cannot edit another user's report",
            )

    # Only reviewer and admin can finalize reports.
    if updates.get("status") == "final":
        if current_user.role not in ("reviewer", "admin"):
            raise HTTPException(
                status_code=403,
                detail="Only reviewers or admins can finalize reports",
            )

    editable_fields = (
        "title",
        "executive_summary",
        "key_findings",
        "research_limitations",
    )

    for field in editable_fields:
        if field in updates:
            if updates[field] is None:
                raise HTTPException(
                    status_code=422,
                    detail=f"{field} cannot be null",
                )

            updates[field] = updates[field].strip()

    if "title" in updates and not updates["title"]:
        raise HTTPException(
            status_code=422,
            detail="Report title cannot be empty",
        )

    if "status" in updates and updates["status"] is None:
        raise HTTPException(
            status_code=422,
            detail="Report status cannot be null",
        )

    for field, value in updates.items():
        setattr(report, field, value)

    db.commit()
    db.refresh(report)

    return report


# Delete report.
@router.delete("/{report_id}")
def delete_report(
    report_id: int,
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    report = get_report_by_id(
        report_id,
        current_user,
        db,
    )

    check_report_access(report, current_user)

    if report.status == "final":
        raise HTTPException(
            status_code=409,
            detail="Final reports cannot be deleted",
        )

    # Only the owner or admin can delete a draft.
    if (
        report.user_id != current_user.id
        and current_user.role != "admin"
    ):
        raise HTTPException(
            status_code=403,
            detail="You cannot delete another user's report",
        )

    db.delete(report)
    db.commit()

    return {
        "message": "Research report deleted successfully",
        "report_id": report_id,
    }
