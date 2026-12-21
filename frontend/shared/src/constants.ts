export const JANMITRA_API_PATHS = {
  // Public
  health: "/api/v1/health",
  publicDepartments: "/api/v1/public/departments",
  publicCategories: "/api/v1/public/categories",
  publicJurisdictions: "/api/v1/public/jurisdictions",
  publicAnnouncements: "/api/v1/public/announcements",
  // Auth & Account
  authRegister: "/api/v1/auth/register",
  authLogin: "/api/v1/auth/login",
  authVerifyOtp: "/api/v1/auth/verify-otp",
  authResendOtp: "/api/v1/auth/resend-otp",
  authGoogle: "/api/v1/auth/google",
  authForgotPassword: "/api/v1/auth/forgot-password",
  authChangePassword: "/api/v1/auth/change-password",
  authMe: "/api/v1/auth/me",
  authSessions: "/api/v1/auth/sessions",
  authLogout: "/api/v1/auth/logout",
  deleteAccount: "/api/v1/account",
  // Intake, Drafts & Grievances
  intakeMessages: "/api/v1/intake/messages",
  intakeTranscribe: "/api/v1/intake/transcribe",
  drafts: "/api/v1/grievances/drafts",
  grievances: "/api/v1/grievances",
  grievanceById: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}`,
  grievanceTimeline: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/timeline`,
  grievancePublicStatus: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/public-status`,
  grievanceDisputes: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/disputes`,
  grievanceReopen: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/reopen`,
  // Staff & Admin
  officerQueue: "/api/v1/officer/queue",
  grievanceAssign: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/assign`,
  grievanceActions: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/actions`,
  grievanceEscalate: (id: string) => `/api/v1/grievances/${encodeURIComponent(id)}/escalate`,
  agentRun: (runId: string) => `/api/v1/agents/runs/${encodeURIComponent(runId)}`,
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
export const CITIZEN_EDIT_WINDOW_MINUTES = 30;
export const LOCKOUT_DEFAULTS = { maxAttempts: 5, cooldownSeconds: 300 } as const;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
