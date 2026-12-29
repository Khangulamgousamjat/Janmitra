from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed environment settings — fails fast on invalid values, never hardcodes secrets."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "JanMitra AI API"
    app_version: str = "0.1.0"
    schema_version: str = "v1"
    app_env: Literal["development", "test", "staging", "production"] = "development"
    app_profile: Literal["hackfusion_demo", "production"] = "hackfusion_demo"
    app_secret_key: str = Field(default="dev-only-replace-in-env", min_length=8)
    cors_origins: str = "http://localhost:3000"

    # Database (configured in Phase 2 — replaceable adapter)
    database_url: str = ""
    db_schema: str = "public"

    # Auth & Cookie defaults
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    auth_lockout_max_attempts: int = 5
    auth_lockout_seconds: int = 120
    staff_idle_timeout_minutes: int = 30
    otp_expiry_seconds: int = 600
    otp_resend_cooldown_seconds: int = 60

    # Email delivery: use 'brevo' or 'resend' (HTTPS 443) on Render Free (SMTP 587 blocked).
    email_provider: Literal["smtp", "brevo", "resend", "mock_outbox"] = "smtp"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True
    resend_api_key: str = ""
    brevo_api_key: str = ""
    email_from_address: str = ""
    email_from_name: str = "JanMitra AI"

    # Replaceable AI adapters
    llm_provider: str = ""
    gemini_api_key: str = ""
    gemini_model: str = ""
    openai_api_key: str = ""
    openai_model: str = ""
    groq_api_key: str = ""
    groq_whisper_model: str = "whisper-large-v3-turbo"
    whisper_provider: Literal["local", "api", "groq"] = "api"
    embedding_provider: str = ""
    embedding_model: str = ""
    ai_autonomous_actions_enabled: bool = True
    ai_autonomous_min_confidence: float = 0.85

    # Proactive SLA escalation scheduler (fail-closed CRON_SECRET for external cron; 0 = off)
    cron_secret: str = ""
    auto_escalation_interval_minutes: int = 0

    # Observability (Langfuse — graceful fallback when unset)
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = ""

    # Google Sign-In OAuth client ID (verified server-side via Google tokeninfo HTTPS)
    google_client_id: str = ""

    # Security Layers: In-App WAF, Global Rate Limiting & Cloudflare Turnstile CAPTCHA
    waf_enabled: bool = True
    waf_max_body_bytes: int = 2 * 1024 * 1024  # 2 MB JSON/default cap
    waf_max_upload_body_bytes: int = 55 * 1024 * 1024  # 55 MB cap for MP4/media/audio routes
    rate_limit_enabled: bool = True
    rate_limit_global_per_minute: int = 120
    rate_limit_auth_per_minute: int = 15
    rate_limit_submit_per_minute: int = 10
    rate_limit_uploads_per_minute: int = 25
    rate_limit_tracker_per_minute: int = 30
    captcha_enabled: bool = False
    captcha_provider: Literal["turnstile"] = "turnstile"
    turnstile_site_key: str = ""
    turnstile_secret_key: str = ""
    turnstile_verify_url: str = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
    trusted_proxy_hops: int = 1

    # Storage & malware scan (supports 'local_private' or S3-compatible / Neon Object Storage 's3')
    storage_backend: str = "local_private"
    storage_bucket: str = ""
    storage_local_root: str = "./private_uploads"
    aws_endpoint_url_s3: str = ""
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_region: str = "ap-southeast-1"
    malware_scan_mode: Literal["fail_closed", "clamav", "mock_dev"] = "fail_closed"

    mock_webhook_base_url: str = "http://localhost:8000/mock-webhooks"
    # Optional real n8n / Zapier / external workflow webhook (empty = simulated mock dispatch)
    workflow_webhook_url: str = ""
    webhook_signing_secret: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()
        ]

    @property
    def observability_configured(self) -> bool:
        return bool(self.langfuse_public_key and self.langfuse_secret_key and self.langfuse_host)

    @property
    def smtp_configured(self) -> bool:
        if self.email_provider == "brevo":
            return bool(self.brevo_api_key and self.email_from_address)
        if self.email_provider == "resend":
            return bool(self.resend_api_key and self.email_from_address)
        return bool(self.smtp_host and self.email_from_address)


@lru_cache
def get_settings() -> Settings:
    return Settings()
