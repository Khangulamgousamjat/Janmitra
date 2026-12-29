from enum import StrEnum


class RoleCode(StrEnum):
    """Canonical 4-login model (APR-045) — supersedes legacy 7-role split."""

    CITIZEN = "citizen"
    DISTRICT_MUNICIPAL_ADMIN = "district_municipal_admin"
    STATE_ADMIN = "state_admin"
    DEVELOPER_MAIN_ADMIN = "developer_main_admin"


class AccountStatus(StrEnum):
    ACTIVE = "ACTIVE"
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    BLOCKED = "BLOCKED"
    DEACTIVATED = "DEACTIVATED"
    DELETION_PENDING = "DELETION_PENDING"


class AuthProvider(StrEnum):
    EMAIL_PASSWORD = "EMAIL_PASSWORD"
    GOOGLE = "GOOGLE"


class ClientType(StrEnum):
    WEB_COOKIE = "WEB_COOKIE"
    MOBILE_SECURE_STORE = "MOBILE_SECURE_STORE"


class OtpPurpose(StrEnum):
    SIGNUP = "SIGNUP"
    STAFF_LOGIN_MFA = "STAFF_LOGIN_MFA"
    PASSWORD_RESET = "PASSWORD_RESET"
    CONTACT_CHANGE = "CONTACT_CHANGE"
    ACCOUNT_DELETE = "ACCOUNT_DELETE"


class SubmissionMode(StrEnum):
    REGISTERED_CITIZEN = "REGISTERED_CITIZEN"
    GUEST = "GUEST"


class GrievanceStatus(StrEnum):
    """8 official statuses + 2 demo-only statuses isolated to APP_PROFILE=hackfusion_demo."""

    SUBMITTED = "SUBMITTED"
    UNDER_AI_ANALYSIS = "UNDER_AI_ANALYSIS"
    PENDING_OFFICER_REVIEW = "PENDING_OFFICER_REVIEW"
    ASSIGNED = "ASSIGNED"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    REJECTED = "REJECTED"
    CLOSED = "CLOSED"
    # Feature-flagged HackFusion demo statuses only (disabled in APP_PROFILE=production)
    RESOLVED_PENDING_CITIZEN_CONFIRMATION = "RESOLVED_PENDING_CITIZEN_CONFIRMATION"
    REOPENED = "REOPENED"


OFFICIAL_GRIEVANCE_STATUSES: frozenset[GrievanceStatus] = frozenset(
    {
        GrievanceStatus.SUBMITTED,
        GrievanceStatus.UNDER_AI_ANALYSIS,
        GrievanceStatus.PENDING_OFFICER_REVIEW,
        GrievanceStatus.ASSIGNED,
        GrievanceStatus.IN_PROGRESS,
        GrievanceStatus.RESOLVED,
        GrievanceStatus.REJECTED,
        GrievanceStatus.CLOSED,
    }
)


class PriorityLevel(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class ActorType(StrEnum):
    CITIZEN = "CITIZEN"
    GUEST = "GUEST"
    DISTRICT_MUNICIPAL_ADMIN = "DISTRICT_MUNICIPAL_ADMIN"
    STATE_ADMIN = "STATE_ADMIN"
    DEVELOPER_MAIN_ADMIN = "DEVELOPER_MAIN_ADMIN"
    AI_SYSTEM = "AI_SYSTEM"
    SYSTEM = "SYSTEM"


class ReviewState(StrEnum):
    NOT_REQUIRED = "NOT_REQUIRED"
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    RETURNED_FOR_CLARIFICATION = "RETURNED_FOR_CLARIFICATION"


class FileKind(StrEnum):
    IMAGE = "IMAGE"
    VIDEO = "VIDEO"
    PDF = "PDF"
    AUDIO = "AUDIO"


class EvidenceStage(StrEnum):
    SUBMISSION = "SUBMISSION"
    RESOLUTION_BEFORE = "RESOLUTION_BEFORE"
    RESOLUTION_AFTER = "RESOLUTION_AFTER"


class ScanStatus(StrEnum):
    PENDING = "PENDING"
    CLEAN = "CLEAN"
    REJECTED = "REJECTED"
    ERROR = "ERROR"


class ProcessingStatus(StrEnum):
    PENDING = "PENDING"
    READY = "READY"
    FAILED = "FAILED"


class NotificationChannel(StrEnum):
    EMAIL = "EMAIL"
    SMS = "SMS"
    WHATSAPP = "WHATSAPP"
    IN_APP = "IN_APP"


class AssignmentType(StrEnum):
    PRIMARY = "PRIMARY"
    ASSISTING = "ASSISTING"


class SlaState(StrEnum):
    ACTIVE = "ACTIVE"
    MET = "MET"
    BREACHED = "BREACHED"
    CANCELLED = "CANCELLED"


class DisputeStatus(StrEnum):
    OPEN = "OPEN"
    REVIEWED = "REVIEWED"
    REOPENED = "REOPENED"
    CLOSED = "CLOSED"


class JurisdictionType(StrEnum):
    STATE = "STATE"
    DISTRICT = "DISTRICT"
    MUNICIPAL = "MUNICIPAL"
    TALUKA = "TALUKA"
    CITY = "CITY"
    VILLAGE = "VILLAGE"
    WARD = "WARD"


class AnnouncementScope(StrEnum):
    PORTAL_WIDE = "PORTAL_WIDE"
    STATE = "STATE"
