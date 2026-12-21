import type {
  DEMO_ONLY_STATUSES,
  OFFICIAL_GRIEVANCE_STATUSES,
  OPERATIONAL_ROLES,
  PRIORITY_LEVELS,
  SUPPORTED_LOCALES,
  UI_THEMES,
} from "./constants";

export type OperationalRole = (typeof OPERATIONAL_ROLES)[number];
export type OfficialGrievanceStatus = (typeof OFFICIAL_GRIEVANCE_STATUSES)[number];
export type DemoOnlyStatus = (typeof DEMO_ONLY_STATUSES)[number];
export type GrievanceStatus = OfficialGrievanceStatus | DemoOnlyStatus;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];
export type LocaleCode = (typeof SUPPORTED_LOCALES)[number]["code"];
export type UiThemeId = (typeof UI_THEMES)[number]["id"];

export interface ResponseMetadata {
  timestamp: string;
  correlation_id: string;
  schema_version?: string;
  confidence?: number | null;
  references?: string[];
}

export interface ApiEnvelope<T> {
  status: "success" | "error" | "warning" | "no_results";
  message: string;
  data: T | null;
  error_code: string | null;
  metadata: ResponseMetadata;
}

export interface HealthPayload {
  service: string;
  version: string;
  env: string;
  profile: "hackfusion_demo" | "production";
  status: string;
  dependencies: {
    required: {
      api: string;
      database: string;
    };
    optional: {
      llm: string;
      whisper: string;
      email: string;
      observability: string;
    };
  };
}

export interface PaginationContract<T> {
  page: number;
  pageSize: number;
  total: number;
  items: T[];
  sortBy?: string;
  sortDir?: "asc" | "desc";
}
