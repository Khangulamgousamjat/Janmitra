import AsyncStorage from "@react-native-async-storage/async-storage";
import { JANMITRA_API_PATHS, type LocaleCode } from "@janmitra/shared";
import { mobileEnv } from "@/config/env";

const STORAGE_CACHE_KEY = "jm_i18n_cache_v1";
const MAX_CACHE_ENTRIES = 1500;

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;
const PURE_CODE_OR_ID_RE =
  /^(?:GRV-\d{4}-[A-Z0-9-]+|C\d{3}|v\d+\.\d+(?:\.\d+)?|https?:\/\/\S+|[^\s@]+@[^\s@]+\.[^\s@]+|[\d\s.,:/+\-–—·()[\]%₹]+)$/i;

/**
 * Instant 0ms offline dictionary for core mobile UI labels (works even before
 * the backend wakes up or when the user is offline!).
 */
const INSTANT_UI_DICT: Record<Exclude<LocaleCode, "en">, Record<string, string>> = {
  hi: {
    "Citizen Login": "नागरिक लॉगिन",
    "CITIZEN PORTAL": "नागरिक पोर्टल",
    "Sign In": "साइन इन करें",
    "Create Account": "खाता बनाएँ",
    "Verify Your Email": "अपना ईमेल सत्यापित करें",
    "Complete Your Profile": "अपनी प्रोफ़ाइल पूरी करें",
    "Login": "लॉगिन",
    "Register": "पंजीकरण",
    "Email or 10-digit Mobile": "ईमेल या 10 अंकों का मोबाइल",
    "you@example.com or 9876543210": "ईमेल या 10 अंकों का मोबाइल नंबर",
    "Password": "पासवर्ड",
    "Confirm Password": "पासवर्ड की पुष्टि करें",
    "Full Name": "पूरा नाम",
    "Mobile Number (10 digits)": "मोबाइल नंबर (10 अंक)",
    "Email Address (OTP verification)": "ईमेल पता (OTP सत्यापन)",
    "Forgot Password?": "पासवर्ड भूल गए?",
    "Continue with Google": "Google से जारी रखें",
    "Register & Send Email OTP": "पंजीकरण करें और OTP भेजें",
    "8+ characters with uppercase, lowercase, and a number.": "कम से कम 8 अक्षर, बड़ा/छोटा अक्षर और संख्या।",
    "Google Sign-In is coming soon on mobile. Please sign in with email or mobile and password.":
      "मोबाइल पर Google साइन-इन जल्द उपलब्ध होगा। कृपया ईमेल/मोबाइल व पासवर्ड से लॉगिन करें।",
    "Citizen mobile app · Complaints sync securely with department officers on the web portal.":
      "नागरिक मोबाइल ऐप · आपकी शिकायतें सुरक्षित रूप से वेब पोर्टल पर विभाग अधिकारियों तक पहुँचती हैं।",
    "Sync Active": "सिंक सक्रिय",
    "Offline": "ऑफ़लाइन",
    "Voice Note (optional)": "वॉइस नोट (वैकल्पिक)",
    "Record Voice Note (Send to Officer)": "वॉइस नोट रिकॉर्ड करें (अधिकारी को भेजें)",
    "Attached — Officer can listen": "जुड़ गया — अधिकारी सुन सकते हैं",
    "Voice Note for Officer": "अधिकारी के लिए वॉइस नोट",
    "Security check could not load. Check internet and retry.": "सुरक्षा जांच लोड नहीं हुई। इंटरनेट जांचें और पुनः प्रयास करें।",
    "Transcribing…": "आवाज़ को लिखा जा रहा है…",
    "Transcribing voice note…": "वॉइस नोट लिखा जा रहा है…",
    "Play": "चलाएँ",
    "Voice note transcribed — review or edit text below.": "वॉइस नोट लिख दिया गया है — नीचे जाँचें या बदलें।",
    "Microphone permission denied — please type your complaint below.": "माइक की अनुमति नहीं मिली — कृपया नीचे टाइप करें।",
    "Live AI Traces": "लाइव AI ट्रेस",
    "Redacted Trace Detail": "गोपनीयता-सुरक्षित ट्रेस विवरण",
    "Observability not configured": "लाइव ट्रेस मॉनिटरिंग अभी कॉन्फ़िगर नहीं है",
    "Zero citizen PII exposed. Sensitive and identity-hidden case text is redacted.":
      "नागरिकों की कोई निजी जानकारी साझा नहीं की जाती। संवेदनशील विवरण छुपाए जाते हैं।",
    "Loading live AI traces…": "लाइव AI ट्रेस लोड हो रहे हैं…",
    "Connecting securely to server. First request may take a few seconds while the server wakes up.":
      "सर्वर से सुरक्षित रूप से जुड़ रहा है। पहली बार कुछ सेकंड लग सकते हैं।",
    "No AI traces recorded yet.": "अभी कोई AI ट्रेस रिकॉर्ड नहीं हुआ है।",
    "Submit a complaint via Chat or Form to see live redacted pipeline decisions here.":
      "लाइव AI निर्णय देखने के लिए चैट या फ़ॉर्म से शिकायत दर्ज करें।",
    "Refresh Traces": "ट्रेस रिफ्रेश करें",
    "Close Policy Viewer": "नीति दर्शक बंद करें",
    "Retry": "पुनः प्रयास करें",
    "Send": "भेजें",
    "Cancel": "रद्द करें",
    "Back": "पीछे",
    "Continue": "आगे बढ़ें",
    "Done": "हो गया",
  },
  mr: {
    "Citizen Login": "नागरिक लॉगिन",
    "CITIZEN PORTAL": "नागरिक पोर्टल",
    "Sign In": "साइन इन करा",
    "Create Account": "खाते तयार करा",
    "Verify Your Email": "तुमचा ईमेल पडताळा",
    "Complete Your Profile": "तुमची प्रोफाइल पूर्ण करा",
    "Login": "लॉगिन",
    "Register": "नोंदणी",
    "Email or 10-digit Mobile": "ईमेल किंवा 10 अंकी मोबाईल",
    "you@example.com or 9876543210": "ईमेल किंवा 10 अंकी मोबाईल नंबर",
    "Password": "पासवर्ड",
    "Confirm Password": "पासवर्डची खात्री करा",
    "Full Name": "पूर्ण नाव",
    "Mobile Number (10 digits)": "मोबाईल नंबर (10 अंक)",
    "Email Address (OTP verification)": "ईमेल पत्ता (OTP पडताळणी)",
    "Forgot Password?": "पासवर्ड विसरलात?",
    "Continue with Google": "Google ने सुरू ठेवा",
    "Register & Send Email OTP": "नोंदणी करा व OTP पाठवा",
    "8+ characters with uppercase, lowercase, and a number.": "किमान 8 अक्षरे, मोठे/लहान अक्षर व संख्या आवश्यक.",
    "Google Sign-In is coming soon on mobile. Please sign in with email or mobile and password.":
      "मोबाईलवर Google साइन-इन लवकरच उपलब्ध होईल. कृपया ईमेल/मोबाईल व पासवर्डने लॉगिन करा.",
    "Citizen mobile app · Complaints sync securely with department officers on the web portal.":
      "नागरिक मोबाईल अ‍ॅप · तुमच्या तक्रारी सुरक्षितपणे वेब पोर्टलवरील अधिकाऱ्यांपर्यंत पोहोचतात.",
    "Sync Active": "सिंक सुरू",
    "Offline": "ऑफलाइन",
    "Voice Note (optional)": "व्हॉइस नोट (ऐच्छिक)",
    "Record Voice Note (Send to Officer)": "व्हॉइस नोट रेकॉर्ड करा (अधिकाऱ्यांना पाठवा)",
    "Attached — Officer can listen": "जोडले — अधिकारी ऐकू शकतात",
    "Voice Note for Officer": "अधिकाऱ्यांसाठी व्हॉइस नोट",
    "Security check could not load. Check internet and retry.": "सुरक्षा तपासणी लोड झाली नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.",
    "Transcribing…": "आवाज मजकुरात लिहीत आहे…",
    "Transcribing voice note…": "व्हॉइस नोट मजकुरात रूपांतरित होत आहे…",
    "Play": "ऐका",
    "Voice note transcribed — review or edit text below.": "व्हॉइस नोट लिहिले गेले आहे — खाली तपासा किंवा बदला.",
    "Microphone permission denied — please type your complaint below.": "मायक्रोफोन परवानगी नाही — कृपया खाली टाइप करा.",
    "Live AI Traces": "लाइव्ह AI ट्रेस",
    "Redacted Trace Detail": "गोपनीयता-सुरक्षित ट्रेस तपशील",
    "Observability not configured": "लाइव्ह ट्रेस मॉनिटरिंग सध्या कॉन्फिगर केलेले नाही",
    "Zero citizen PII exposed. Sensitive and identity-hidden case text is redacted.":
      "नागरिकांची कोणतीही वैयक्तिक माहिती उघड केली जात नाही. संवेदनशील मजकूर लपवला जातो.",
    "Loading live AI traces…": "लाइव्ह AI ट्रेस लोड होत आहेत…",
    "Connecting securely to server. First request may take a few seconds while the server wakes up.":
      "सर्व्हरशी सुरक्षितपणे जोडत आहे. पहिल्या वेळी काही सेकंद लागू शकतात.",
    "No AI traces recorded yet.": "अद्याप कोणतेही AI ट्रेस नोंदवलेले नाहीत.",
    "Submit a complaint via Chat or Form to see live redacted pipeline decisions here.":
      "लाइव्ह AI निर्णय पाहण्यासाठी चॅट किंवा फॉर्मद्वारे तक्रार नोंदवा.",
    "Refresh Traces": "ट्रेस रिफ्रेश करा",
    "Close Policy Viewer": "धोरण दर्शक बंद करा",
    "Retry": "पुन्हा प्रयत्न करा",
    "Send": "पाठवा",
    "Cancel": "रद्द करा",
    "Back": "मागे",
    "Continue": "पुढे जा",
    "Done": "झाले",
  },
};

const memoryCache = new Map<string, string>();
let hydrated = false;
let hydratePromise: Promise<void> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

interface PendingItem {
  text: string;
  resolvers: Array<(value: string) => void>;
}

const pendingByLang = new Map<LocaleCode, Map<string, PendingItem>>();
const flushTimers = new Map<LocaleCode, ReturnType<typeof setTimeout>>();

export function shouldAutoTranslateMobileText(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 1500) return false;
  if (DEVANAGARI_RE.test(trimmed)) return false;
  if (!LATIN_WORD_RE.test(trimmed)) return false;
  if (PURE_CODE_OR_ID_RE.test(trimmed)) return false;
  return true;
}

export async function hydrateMobileTranslationCache(): Promise<void> {
  if (hydrated) return;
  if (hydratePromise) return hydratePromise;
  hydratePromise = AsyncStorage.getItem(STORAGE_CACHE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (!parsed || typeof parsed !== "object") return;
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") memoryCache.set(k, v);
      }
    })
    .catch(() => {
      // Keep running with in-memory cache cleanly.
    })
    .finally(() => {
      hydrated = true;
      hydratePromise = null;
    });
  return hydratePromise;
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (memoryCache.size > MAX_CACHE_ENTRIES) {
      const dropCount = memoryCache.size - MAX_CACHE_ENTRIES;
      const iter = memoryCache.keys();
      for (let i = 0; i < dropCount; i += 1) {
        const next = iter.next();
        if (next.done) break;
        memoryCache.delete(next.value);
      }
    }
    const obj: Record<string, string> = {};
    memoryCache.forEach((v, k) => {
      obj[k] = v;
    });
    void AsyncStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj)).catch(() => {});
  }, 600);
}

export function getCachedMobileTranslation(text: string, targetLang: LocaleCode): string | undefined {
  if (targetLang === "en") return text;
  const trimmed = text.trim();
  const instant = INSTANT_UI_DICT[targetLang]?.[trimmed];
  if (instant !== undefined) return instant;
  return memoryCache.get(`${targetLang}::${trimmed}`);
}

async function flushBatch(targetLang: LocaleCode): Promise<void> {
  flushTimers.delete(targetLang);
  const bucket = pendingByLang.get(targetLang);
  if (!bucket || bucket.size === 0) return;
  pendingByLang.delete(targetLang);

  await hydrateMobileTranslationCache();

  const entries = Array.from(bucket.values());
  const toFetch: PendingItem[] = [];

  for (const item of entries) {
    const cached = memoryCache.get(`${targetLang}::${item.text}`);
    if (cached !== undefined) {
      item.resolvers.forEach((r) => r(cached));
    } else {
      toFetch.push(item);
    }
  }

  for (let start = 0; start < toFetch.length; start += 20) {
    const slice = toFetch.slice(start, start + 20);
    const texts = slice.map((s) => s.text);
    try {
      const resp = await fetch(`${mobileEnv.apiBaseUrl}${JANMITRA_API_PATHS.publicTranslate}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ texts, target_lang: targetLang }),
      });
      const json = (await resp.json().catch(() => null)) as {
        status?: string;
        data?: { translations?: string[] };
      } | null;
      const translated = json?.data?.translations;
      if (resp.ok && translated && translated.length === slice.length) {
        for (let j = 0; j < slice.length; j += 1) {
          const item = slice[j]!;
          const out = translated[j] ?? item.text;
          memoryCache.set(`${targetLang}::${item.text}`, out);
          item.resolvers.forEach((r) => r(out));
        }
        schedulePersist();
      } else {
        slice.forEach((item) => item.resolvers.forEach((r) => r(item.text)));
      }
    } catch {
      slice.forEach((item) => item.resolvers.forEach((r) => r(item.text)));
    }
  }
}

/**
 * Automatic batched translation request (Mobile):
 * Multiple components mounting at once share ONE HTTP call to /api/v1/public/translate
 * and cache results permanently in AsyncStorage for instant offline/repeat display.
 */
export function requestMobileTranslation(text: string, targetLang: LocaleCode): Promise<string> {
  if (targetLang === "en" || !shouldAutoTranslateMobileText(text)) {
    return Promise.resolve(text);
  }
  const trimmed = text.trim();
  const instant = INSTANT_UI_DICT[targetLang]?.[trimmed];
  if (instant !== undefined) {
    return Promise.resolve(instant);
  }
  const cached = memoryCache.get(`${targetLang}::${trimmed}`);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }

  return new Promise<string>((resolve) => {
    let bucket = pendingByLang.get(targetLang);
    if (!bucket) {
      bucket = new Map();
      pendingByLang.set(targetLang, bucket);
    }
    const existing = bucket.get(trimmed);
    if (existing) {
      existing.resolvers.push(resolve);
    } else {
      bucket.set(trimmed, { text: trimmed, resolvers: [resolve] });
    }
    if (!flushTimers.has(targetLang)) {
      const timer = setTimeout(() => {
        void flushBatch(targetLang);
      }, 60);
      flushTimers.set(targetLang, timer);
    }
  });
}
