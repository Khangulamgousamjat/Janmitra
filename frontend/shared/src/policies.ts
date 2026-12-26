/**
 * Unified Legal, Privacy, Security, Cookie, RTI, Accessibility & Help Policies Catalog.
 * Zero React Native or DOM imports — shared identically by Web (Next.js) and Mobile (Expo).
 */

export type PolicyKey =
  | "privacy"
  | "terms"
  | "security"
  | "cookies"
  | "rti"
  | "accessibility"
  | "help";

export interface PolicySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  ordered?: string[];
}

export interface PolicyDocument {
  key: PolicyKey;
  eyebrow: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  webPath: string;
  sections: PolicySection[];
}

export const POLICY_LAST_UPDATED = "26 December 2026";

export const JANMITRA_POLICIES: Record<PolicyKey, PolicyDocument> = {
  privacy: {
    key: "privacy",
    eyebrow: "Privacy Policy",
    shortLabel: "Privacy",
    title: "Data Protection & Privacy Notice",
    subtitle:
      "Built on data minimization, purpose limitation, encryption, and identity-protection principles aligned with India's Digital Personal Data Protection (DPDP) Act, 2023.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/privacy",
    sections: [
      {
        heading: "1. What Information We Collect",
        paragraphs: [
          "JanMitra collects only the information necessary to receive, route, investigate, and respond to public grievances:",
        ],
        bullets: [
          "Contact details (mobile number and email address) solely for official receipts, OTP verification, and status updates.",
          "Complaint title, description, optional voice note transcript, category context, and issue location (address/landmark or optional GPS coordinates).",
          "Optional supporting evidence voluntarily attached by Citizens or Guests (up to 10 photos, 3 MP4 videos, and 3 PDFs).",
          "Account credentials (stored strictly as Argon2id hashes — never plaintext) and active session metadata for multi-device sign-out.",
          "Operational security telemetry (IP address used ephemerally by WAF/rate limiter, correlation IDs, and immutable audit events).",
        ],
      },
      {
        heading: "2. Purpose Limitation & Zero Commercial Use",
        paragraphs: [
          "Your personal data is processed strictly for public grievance redressal, fraud/abuse prevention, and statutory audit compliance.",
          "JanMitra never sells, rents, or shares citizen contact details with advertisers, data brokers, or unrelated third-party marketing networks.",
        ],
      },
      {
        heading: "3. Sensitive Cases & Identity Hiding",
        paragraphs: [
          "Categories flagged as sensitive — including women and child safety, harassment, threats, and critical hazards — trigger identity-hiding safeguards and mandatory human review.",
          "Public Grievance ID tracking endpoints never expose complainant names, mobile numbers, emails, addresses, officer identities, or private evidence attachments.",
        ],
      },
      {
        heading: "4. Guest Submissions & Full Evidence Upload (Zero Login Blockage)",
        paragraphs: [
          "Guests may submit grievances with full photo, MP4 video, and PDF evidence without creating an account or completing login OTP.",
          "Guest draft access is protected by a scoped opaque draft token. After submission, public tracking displays status and timeline only — never personal contact details or receipt re-downloads.",
        ],
      },
      {
        heading: "5. Storage, Cookies & Token Hygiene",
        bullets: [
          "Web Portal: Uses secure HttpOnly session cookies (plus double-submit CSRF protection). Zero auth tokens, passwords, or OTPs are stored in localStorage or sessionStorage.",
          "Mobile App: Stores session tokens exclusively inside hardware-backed Expo SecureStore (Android Keystore / iOS Keychain) — never in AsyncStorage.",
          "Only non-sensitive UI preferences (selected theme color, language choice, tutorial state, biometric lock flag, push device ID, and offline draft text metadata) are saved locally.",
        ],
      },
      {
        heading: "6. Evidence Security & Malware Scanning",
        paragraphs: [
          "Every uploaded photo, video, PDF, or audio clip is stored in private object/disk storage, checked by magic-byte MIME validation, scanned for malware (fail-closed mode in production), and served solely through short-lived authorised routes.",
          "Every privileged staff read of sensitive or identity-hidden cases generates an immutable DataAccessEvent audit record.",
        ],
      },
      {
        heading: "7. AI Processing & Human Oversight",
        paragraphs: [
          "Automated language, transcription, and classification models assist with intake summarization, routing suggestions, and duplicate-link detection for staff.",
          "AI outputs are strictly advisory. Final routing, rejections, closures, and escalations require authorised human action and deterministic policy rules. Citizens are never asked duplicate prompts or auto-blocked from filing.",
        ],
      },
      {
        heading: "8. Bot Protection, WAF & Rate Limiting",
        paragraphs: [
          "To prevent automated abuse and spam without requiring Guest logins, requests pass through an in-app Web Application Firewall (WAF), sliding-window per-IP rate limiting, and optional Cloudflare Turnstile verification.",
          "IP addresses processed for rate limiting and security logs are retained only as long as necessary to defend service availability and investigate security incidents.",
        ],
      },
      {
        heading: "9. Data Retention, Account Deletion & Your DPDP Rights",
        bullets: [
          "Access & Correction: Registered citizens can view and edit profile contact details (subject to re-verification) and edit/withdraw submitted grievances within the 30-minute window.",
          "Right to Erasure: Citizens may request immediate account deletion inside Profile using mandatory Email OTP verification. Personal account identifiers are anonymised while official grievance/audit history is retained where required by public record policy.",
          "Grievance & Privacy Contact: For formal data-fiduciary or privacy inquiries during live deployment, the designated Data Protection / Grievance Officer contact will be published here by the authorised State Admin.",
        ],
      },
      {
        heading: "10. Prototype & Synthetic Data Notice",
        paragraphs: [
          "During HackFusion 4 evaluation, preloaded departments, categories, and historical grievances are synthetic reference records (SYNTHETIC_DEMO) with non-deliverable .invalid mock addresses. Formal legal review and sign-off are required prior to live government deployment.",
        ],
      },
    ],
  },

  terms: {
    key: "terms",
    eyebrow: "Terms of Use",
    shortLabel: "Terms",
    title: "Portal Terms, Declarations & Disclaimer",
    subtitle:
      "Rules governing responsible grievance filing, AI-assisted drafting, anti-abuse protection, and prototype status across Web and Mobile.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/terms",
    sections: [
      {
        heading: "1. Three Mandatory Declarations Before Filing",
        paragraphs: [
          "Every filer (Guest or Registered Citizen) must review the draft summary and explicitly accept three unticked declarations before submission:",
        ],
        ordered: [
          "The facts stated in the complaint are accurate to the best of the filer's knowledge.",
          "Attached evidence files relate directly to the grievance and contain no forged media, malicious files, or abusive content.",
          "The filer understands the consequences of submitting false or intentionally misleading complaints and acknowledges AI suggestions are advisory.",
        ],
      },
      {
        heading: "2. Emergency Life-Safety Notice",
        paragraphs: [
          "JanMitra is for civic and public-service grievances only. Do NOT use this portal for active life-safety emergencies, violence, fire, or medical crises — call 112 immediately.",
        ],
      },
      {
        heading: "3. Responsible Use & Anti-Abuse Enforcement",
        paragraphs: [
          "Automated scraping, credential stuffing, spam submissions, exploit probes, or attempts to bypass WAF, rate limits, CAPTCHA, or access controls are strictly prohibited and may result in HTTP 403/429 blocking, account lockout (5 failures / 300s), suspension, and security audit logging.",
        ],
      },
      {
        heading: "4. AI Advisory Disclaimer",
        paragraphs: [
          "AI summaries, category suggestions, and RAG precedent links assist speed and clarity but do not constitute legal advice or binding government orders. Human officers and official category policies govern final outcomes.",
        ],
      },
      {
        heading: "5. Staff & Admin Governance Rules",
        bullets: [
          "Staff accounts require official credentials plus mandatory single-use Email OTP MFA on every sign-in.",
          "Public signup and role selection are disabled for staff doors. Roles and fine-grained permissions are enforced server-side.",
          "Field workers with personal-only scope can submit rejection recommendations only; authorised leads handle assignments and final rejections.",
        ],
      },
      {
        heading: "6. Official Emblem & Prototype Disclaimer",
        paragraphs: [
          "Visual references to the Government of India Emblem, Government of Maharashtra Seal, Red Fort banner, and leadership portraits represent demonstration layout slots and do not imply official government endorsement. Formal government approval is required prior to public production release.",
        ],
      },
      {
        heading: "7. Governing Law & Policy Updates",
        paragraphs: [
          "These terms are governed by applicable laws of India. Material updates will be reflected with a revised Last Updated date and published through the portal Updates Ticker when applicable.",
        ],
      },
    ],
  },

  security: {
    key: "security",
    eyebrow: "Security Policy",
    shortLabel: "Security",
    title: "Security, Anti-Abuse & Data Protection",
    subtitle:
      "Multi-layered defense-in-depth protecting citizens, guests, staff, and public grievance records across Web and Mobile.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/security",
    sections: [
      {
        heading: "1. Authentication & Account Protection",
        bullets: [
          "Passwords hashed strictly with Argon2id (never trimmed, never stored or logged in plaintext).",
          "Mandatory single-use 6-digit Email OTP MFA on every Staff / Admin login.",
          "Server-authoritative brute-force lockout: 5 consecutive failures trigger a 300-second cooldown (HTTP 423).",
          "Multi-device active session listing and instant individual / other-device revocation.",
        ],
      },
      {
        heading: "2. Web Application Firewall (WAF)",
        paragraphs: [
          "Every API request passes through JanMitra's in-app WAF middleware checking for null-byte injection, path traversal (../), exploit scanner probes (/.env, /.git, /wp-admin, /phpmyadmin), malicious scanner User-Agents, high-signal SQLi/XSS query patterns, and oversized payload caps (2 MB default, 55 MB media upload ceiling).",
          "In production cloud deployments, an external Edge WAF (such as Cloudflare) sits in front of custom domains for DDoS mitigation and managed bot rules.",
        ],
      },
      {
        heading: "3. Global Sliding-Window Rate Limiting",
        paragraphs: [
          "Per-IP / per-route throttling returns HTTP 429 Too Many Requests with standard Retry-After headers across authentication (15/min), intake/submit (10/min), evidence uploads (25/min), public tracker anti-enumeration (30/min), and general API traffic (120/min).",
        ],
      },
      {
        heading: "4. Cloudflare Turnstile CAPTCHA Protection",
        paragraphs: [
          "Unauthenticated entry doors (Guest Submit, Citizen Registration, Login, Forgot Password, and Resend OTP) support privacy-preserving Cloudflare Turnstile verification checked server-side in fail-closed mode when enabled. Guests continue uploading full evidence without login blockage.",
        ],
      },
      {
        heading: "5. Storage, Malware Scanning & Audit Trails",
        bullets: [
          "Evidence files undergo magic-byte MIME verification and fail-closed malware scanning before serving.",
          "Zero auth tokens stored in Web localStorage/sessionStorage or Mobile AsyncStorage.",
          "Immutable AuditEvent, SecurityEvent, and DataAccessEvent records protect tamper-evident accountability. Developer Main Admin cannot delete audit logs.",
        ],
      },
      {
        heading: "6. Transport & HTTP Security Headers",
        paragraphs: [
          "Production deployments require HTTPS/TLS alongside strict security headers: X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, Content-Security-Policy, and Cache-Control: no-store on private API routes.",
        ],
      },
      {
        heading: "7. Responsible Vulnerability Disclosure",
        paragraphs: [
          "If you discover a potential security issue, do not access, modify, or exfiltrate other users' data. Report the reproduction steps responsibly to the designated portal administrator or CERT-In contact published for production deployment.",
        ],
      },
    ],
  },

  cookies: {
    key: "cookies",
    eyebrow: "Cookies & Storage",
    shortLabel: "Cookies",
    title: "Cookie & Local Storage Policy",
    subtitle:
      "Complete transparency on every cookie and local storage key used by the JanMitra Web Portal and Mobile App — zero advertising or third-party tracking cookies.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/cookies",
    sections: [
      {
        heading: "1. Zero Advertising or Analytics Tracking Cookies",
        paragraphs: [
          "JanMitra sets ZERO advertising cookies, cross-site tracking pixels, or behavioural profiling beacons on either Web or Mobile.",
        ],
      },
      {
        heading: "2. Strictly Necessary Cookies (Web Portal)",
        bullets: [
          "jm_session (HttpOnly, SameSite, Secure in prod): Maintains your authenticated server session safely — unreadable by JavaScript.",
          "jm_csrf (double-submit CSRF token): Protects authenticated state-changing requests against Cross-Site Request Forgery.",
        ],
      },
      {
        heading: "3. Non-Sensitive Browser Storage Allowlist (Web)",
        bullets: [
          "janmitra_theme_v1 — Selected solid UI theme color (Peacock, Maroon, Black, or Navy).",
          "janmitra_locale_v1 — Preferred language code (en, hi, or mr).",
        ],
      },
      {
        heading: "4. Mobile App Storage Allowlist (Expo)",
        bullets: [
          "Hardware-backed Expo SecureStore (Android Keystore / iOS Keychain): Exclusively holds your active opaque session token.",
          "AsyncStorage (strict non-sensitive allowlist only): janmitra_theme_v1, janmitra_locale_v1, janmitra_tutorial_completed_v1, janmitra_biometric_lock_pref_v1, janmitra_push_device_id_v1, and janmitra_drafts_<citizenId>_v1 (non-sensitive draft text only — never passwords or OTPs).",
        ],
      },
      {
        heading: "5. Managing & Clearing Stored Data",
        paragraphs: [
          "Signing out immediately revokes your server session and clears authentication credentials. You may also clear browser site data or uninstall the mobile app at any time to remove local preferences.",
        ],
      },
    ],
  },

  rti: {
    key: "rti",
    eyebrow: "Right to Information",
    shortLabel: "RTI",
    title: "RTI Guidance & Public Disclosure Route",
    subtitle:
      "Information requests under the Right to Information (RTI) Act follow a dedicated official process separate from routine grievance support.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/rti",
    sections: [
      {
        heading: "1. Separate From Grievance Support",
        paragraphs: [
          "Filing a public grievance asks a department to fix a civic or service issue. Filing an RTI application formally requests access to official records held by a public authority.",
        ],
      },
      {
        heading: "2. What Portal Records May Be Disclosable",
        bullets: [
          "Aggregated department-wise grievance counts and SLA performance summaries.",
          "Published category definitions, official department scopes, and SLA target policies.",
          "Non-sensitive, anonymised workflow audit statistics where permitted by law.",
        ],
      },
      {
        heading: "3. Privacy & Mandatory Redaction",
        paragraphs: [
          "Personal details of other citizens (names, mobile numbers, emails, addresses), identity records for sensitive/whistleblower cases, and private evidence attachments are redacted or exempt from disclosure in accordance with statutory privacy exemptions.",
        ],
      },
      {
        heading: "4. Official Filing Channel (Production Requirement)",
        paragraphs: [
          "For production deployment, designated Public Information Officer (PIO) details, postal address, and the official RTI portal link are published by the authorised state_admin or department authority. This HackFusion 4 prototype does not accept legal RTI filings.",
        ],
      },
    ],
  },

  accessibility: {
    key: "accessibility",
    eyebrow: "Accessibility Statement",
    shortLabel: "Accessibility",
    title: "WCAG 2.2 AA Accessibility & Inclusion",
    subtitle:
      "Engineered for high contrast, keyboard operability, screen-reader support, and crisp Devanagari rendering across phones, tablets, and desktops.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/accessibility",
    sections: [
      {
        heading: "1. Verified Contrast Across All 4 Solid Themes",
        bullets: [
          "Peacock Blue (Default): White text on #14475A — 10.10:1",
          "Rich Maroon: White text on #6E1F2E — 11.06:1",
          "Classic Black: White text on #1A1A1A — 17.40:1",
          "Midnight Navy: White text on #14233F — 15.65:1",
        ],
      },
      {
        heading: "2. Keyboard Navigation & Focus Management",
        bullets: [
          "Keyboard-focus-only skip link jumps straight to #main-content without cluttering the visual header.",
          "Dialogs, Language Shutter menus, and theme swatches support Tab, Enter/Space, and Escape with visible focus rings.",
          "Validation error summaries focus directly on the referenced field.",
        ],
      },
      {
        heading: "3. Multilingual & Devanagari Readability",
        paragraphs: [
          "Manrope, Lato, and Devanagari-safe line heights (>= 1.45×) ensure Hindi and Marathi matras never clip. Status badges use dual encoding (icon + label + color) so meaning never depends on color alone.",
        ],
      },
      {
        heading: "4. Motion & Ticker Controls",
        paragraphs: [
          "The scrolling Latest Updates ticker provides a Pause / Play button, pauses on hover/focus, and renders statically when reduced motion is enabled.",
        ],
      },
      {
        heading: "5. Mobile Responsiveness",
        paragraphs: [
          "Layouts reflow cleanly from 320dp phones through desktop widescreens with zero horizontal scroll and comfortable touch targets.",
        ],
      },
    ],
  },

  help: {
    key: "help",
    eyebrow: "Help & FAQ",
    shortLabel: "Help",
    title: "How JanMitra Works",
    subtitle:
      "Quick answers for Citizens, Guests, and Authorised Staff using the JanMitra Web Portal and Mobile App.",
    lastUpdated: POLICY_LAST_UPDATED,
    webPath: "/help",
    sections: [
      {
        heading: "1. Submitting Without Login (Guest)",
        paragraphs: [
          "Select 'Submit Without Login (Guest)' on the Welcome screen. Guests can attach up to 10 photos (JPG/PNG), 3 MP4 videos, and 3 PDFs — identical to registered citizens, with zero login blockage. Save or share your PDF receipt immediately.",
        ],
      },
      {
        heading: "2. Tracking Your Grievance",
        paragraphs: [
          "Enter only your unique Grievance ID (e.g. GRV-2026-...) on the Track page. No OTP and no mobile-number lookup are required. Public tracking shows status and timeline only while protecting privacy.",
        ],
      },
      {
        heading: "3. 30-Minute Edit & Withdraw Window",
        paragraphs: [
          "Registered Citizens can edit or withdraw a submitted grievance within 30 minutes of filing directly inside their dashboard. After 30 minutes, the record locks for official departmental action.",
        ],
      },
      {
        heading: "4. Emergency Assistance",
        paragraphs: [
          "For immediate life-safety, crime, fire, or medical emergencies, please call 112. Do not wait for portal review.",
        ],
      },
    ],
  },
};

export const POLICY_ORDER: readonly PolicyKey[] = [
  "privacy",
  "terms",
  "security",
  "cookies",
  "rti",
  "accessibility",
  "help",
] as const;
