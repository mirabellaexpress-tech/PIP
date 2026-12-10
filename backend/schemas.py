
from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
)


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


InvestigationStatus = Literal[
    "open",
    "in_progress",
    "completed",
    "archived",
]


class InvestigationCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)


class InvestigationUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    status: InvestigationStatus | None = None

    @field_validator("status", mode="before")
    @classmethod
    def reject_null_status(cls, value):
        if value is None:
            raise ValueError("Investigation status cannot be null")
        return value


class InvestigationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    description: str
    status: InvestigationStatus
    created_at: datetime
    updated_at: datetime


class EvidenceLinkRequest(BaseModel):
    evidence_id: int = Field(gt=0)


ReportStatus = Literal[
    "draft",
    "final",
]


class ResearchReportCreate(BaseModel):
    investigation_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=300)
    executive_summary: str = Field(default="", max_length=20000)
    key_findings: str = Field(default="", max_length=20000)
    research_limitations: str = Field(default="", max_length=20000)


class ResearchReportUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    executive_summary: str | None = Field(default=None, max_length=20000)
    key_findings: str | None = Field(default=None, max_length=20000)
    research_limitations: str | None = Field(default=None, max_length=20000)
    status: ReportStatus | None = None


class ResearchReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    investigation_id: int
    title: str
    executive_summary: str
    key_findings: str
    research_limitations: str
    status: ReportStatus
    created_at: datetime
    updated_at: datetime


# Evidence Verification Schemas

EvidenceVerificationStatus = Literal[
    "unverified",
    "verified",
    "rejected",
]


class EvidenceVerificationRequest(BaseModel):
    status: EvidenceVerificationStatus
    notes: str = Field(default="", max_length=10000)


class EvidenceVerificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    verification_status: EvidenceVerificationStatus
    verification_notes: str | None
    verified_by: int | None
    verified_at: datetime | None


class EvidenceVerificationAuditResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    evidence_id: int
    reviewed_by: int | None
    previous_status: EvidenceVerificationStatus
    new_status: EvidenceVerificationStatus
    notes: str
    reviewed_at: datetime
