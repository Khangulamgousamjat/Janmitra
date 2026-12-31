export const JANMITRA_API_PATHS = {
  // Public
  health: "/api/v1/health",
  publicDepartments: "/api/v1/public/departments",
  publicCategories: "/api/v1/public/categories",
  publicJurisdictions: "/api/v1/public/jurisdictions",
  publicAnnouncements: "/api/v1/public/announcements",
  publicPortalConfig: "/api/v1/public/portal-config",
  publicSecurityConfig: "/api/v1/public/security-config",
  publicTranslate: "/api/v1/public/translate",
  // Auth & Account
  authRegister: "/api/v1/auth/register",
  authLogin: "/api/v1/auth/login",
  authVerifyOtp: "/api/v1/auth/verify-otp",
  authResendOtp: "/api/v1/auth/resend-otp",
  authGoogle: "/api/v1/auth/google",
  authGoogleOnboarding: "/api/v1/auth/google/onboarding",
  authForgotPassword: "/api/v1/auth/forgot-password",
  authResetPassword: "/api/v1/auth/reset-password",
  authChangePassword: "/api/v1/auth/change-password",
  authMe: "/api/v1/auth/me",
  authSessions: "/api/v1/auth/sessions",
  authLogout: "/api/v1/auth/logout",
  accountDeleteRequestOtp: "/api/v1/account/delete/request-otp",
  deleteAccount: "/api/v1/account",
  // Citizen Profile
  citizenMe: "/api/v1/me",
  citizenGrievances: "/api/v1/me/grievances",
  // Intake, Drafts & Grievances
  intakeMessages: "/api/v1/intake/messages",
  intakeTranscribe: "/api/v1/intake/transcribe",
  intakeStructure: "/api/v1/intake/structure",
  intakeChat: "/api/v1/intake/chat",
  intakeTts: "/api/v1/intake/tts",
  drafts: "/api/v1/grievances/drafts",
  draftById: (id: string) => `/api/v1/grievances/drafts/${encodeURIComponent(id)}`,
  draftAnalyse: (id: string) => `/api/v1/grievances/drafts/${encodeURIComponent(id)}/analyse`,
  draftUploads: (id: string) => `/api/v1/grievances/drafts/${encodeURIComponent(id)}/uploads`,
  grievances: "/api/v1/grievances",
  grievanceExports: "/api/v1/grievances/exports",
  grievanceLinkGuest: "/api/v1/grievances/link-guest",
  grievanceById: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}`,
  grievanceTimeline: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/timeline`,
  grievancePublicStatus: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/public-status`,
  grievanceWithdraw: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/withdraw`,
  grievanceFeedback: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/feedback`,
  grievanceDisputes: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/disputes`,
  grievanceReopen: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/reopen`,
  grievanceNotes: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/notes`,
  grievanceClarifications: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/clarifications`,
  clarificationResponse: (requestId: string) => `/api/v1/clarifications/${encodeURIComponent(requestId)}/response`,
  // Staff & Admin
  staffDevices: "/api/v1/staff/devices",
  officerDashboard: "/api/v1/officer/dashboard",
  officerQueue: "/api/v1/officer/queue",
  officerGrievanceDetail: (id: string) => `/api/v1/officer/grievances/${encodeURIComponent(id)}`,
  officerDuplicateCandidates: "/api/v1/officer/duplicate-candidates",
  officerDuplicateLink: (id: string) =>
    `/api/v1/officer/duplicate-candidates/${encodeURIComponent(id)}/link-incident`,
  officerDuplicateDismiss: (id: string) =>
    `/api/v1/officer/duplicate-candidates/${encodeURIComponent(id)}/dismiss`,
  officerIncidents: "/api/v1/officer/incidents",
  officerIncidentNotify: (ref: string) =>
    `/api/v1/officer/incidents/${encodeURIComponent(ref)}/notify`,
  officerMapSummary: "/api/v1/officer/map-summary",
  grievanceAssign: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/assign`,
  grievanceActions: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/actions`,
  grievanceEscalate: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/escalate`,
  agentsStatus: "/api/v1/agents/status",
  agentsRuns: "/api/v1/agents/runs",
  agentRun: (runId: string) => `/api/v1/agents/runs/${encodeURIComponent(runId)}`,
  agentRunForGrievance: (id: string) => `/api/v1/agents/grievances/${encodeURIComponent(id)}/run`,
  stateOverview: "/api/v1/admin/state/overview",
  stateEscalations: "/api/v1/admin/state/escalations",
  stateLocalAdmins: "/api/v1/admin/state/local-admins",
  mainOverview: "/api/v1/admin/main/overview",
  mainTechHealth: "/api/v1/admin/main/tech/health",
  adminAnalytics: "/api/v1/admin/analytics",
  adminAnnouncements: "/api/v1/admin/announcements",
} as const;

export const OPERATIONAL_ROLES = [
  "citizen",
  "district_municipal_admin",
  "state_admin",
  "developer_main_admin",
] as const;

export const OFFICIAL_GRIEVANCE_STATUSES = [
  "Submitted",
  "Under AI Analysis",
  "Pending Officer Review",
  "Assigned",
  "In Progress",
  "Resolved",
  "Rejected",
  "Closed",
] as const;

export const DEMO_ONLY_STATUSES = [
  "RESOLVED_PENDING_CITIZEN_CONFIRMATION",
  "REOPENED",
] as const;

export const PRIORITY_LEVELS = ["Low", "Medium", "High", "Critical"] as const;

/** Exact evidence limits — identical for Logged-In Citizens AND Guests (APR-047: zero login blockage). */
export const EVIDENCE_LIMITS = {
  maxImages: 10,
  imageExts: ["jpg", "jpeg", "png"],
  maxVideos: 3,
  videoExts: ["mp4"],
  maxPdfs: 3,
  pdfExts: ["pdf"],
} as const;

export const SUPPORTED_LOCALES = [
  { code: "en", bcp47: "en-IN", label: "English", shortLabel: "EN" },
  { code: "hi", bcp47: "hi-IN", label: "हिंदी", shortLabel: "HI" },
  { code: "mr", bcp47: "mr-IN", label: "मराठी", shortLabel: "MR" },
] as const;

/** Locked 4 UI Themes (APR-051): colors only in UI — no visible text names. */
export const UI_THEMES = [
  { id: "peacock", hex: "#14475A", hover: "#0F3746", active: "#0B2833", label: "Peacock Blue", isDefault: true },
  { id: "maroon", hex: "#6E1F2E", hover: "#571723", active: "#45111B", label: "Rich Maroon", isDefault: false },
  { id: "black", hex: "#1A1A1A", hover: "#0F0F0F", active: "#050505", label: "Classic Black", isDefault: false },
  { id: "navy", hex: "#14233F", hover: "#0E1A30", active: "#091120", label: "Midnight Navy", isDefault: false },
] as const;

export const THEME_STORAGE_KEY = "janmitra_theme_v1";
export const LOCALE_STORAGE_KEY = "janmitra_locale_v1";
export const CITIZEN_EDIT_WINDOW_MINUTES = 30;
export const LOCKOUT_DEFAULTS = { maxAttempts: 5, cooldownSeconds: 300 } as const;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

/** Strict non-sensitive AsyncStorage allowlist (ZERO tokens/OTPs/passwords/staff notes!). */
export const ASYNC_STORAGE_ALLOWLIST = [
  "janmitra_locale_v1",
  "janmitra_theme_v1",
  "janmitra_tutorial_completed_v1",
  "janmitra_biometric_lock_pref_v1",
  "janmitra_push_device_id_v1",
] as const;

export const CITIZEN_DRAFT_KEY_PREFIX = "janmitra_drafts_";
