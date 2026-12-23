import type { LocaleCode } from "@janmitra/shared";

export const LOCALE_STORAGE_KEY = "janmitra_locale_v1";

export interface UiDictionary {
  brandTitle: string;
  brandSubtitle: string;
  navHome: string;
  navSubmit: string;
  navTrack: string;
  navHelp: string;
  signIn: string;
  latestUpdates: string;
  pauseTicker: string;
  playTicker: string;
  copied: string;
  copyId: string;
  retry: string;
  clearFilters: string;
  reloadLatest: string;
  cancel: string;
  confirm: string;
  offlineMessage: string;
  slowNetworkMessage: string;
  permissionDeniedTitle: string;
  permissionDeniedBody: string;
  sessionExpiredTitle: string;
  sessionExpiredBody: string;
  noResultsTitle: string;
  emptyMyGrievances: string;
  aiSuggestionLabel: string;
  languageMenuLabel: string;
  themeGroupLabel: string;
}

export const UI_DICTIONARIES: Record<LocaleCode, UiDictionary> = {
  en: {
    brandTitle: "JanMitra AI",
    brandSubtitle: "Public Grievance Portal",
    navHome: "Home",
    navSubmit: "Submit",
    navTrack: "Track",
    navHelp: "Help",
    signIn: "Sign In",
    latestUpdates: "Latest Updates",
    pauseTicker: "Pause updates",
    playTicker: "Play updates",
    copied: "Copied!",
    copyId: "Copy ID",
    retry: "Retry",
    clearFilters: "Clear All Filters",
    reloadLatest: "Reload Latest",
    cancel: "Cancel",
    confirm: "Confirm",
    offlineMessage: "No internet connection. Check your connection and try again.",
    slowNetworkMessage: "Still working — please wait and do not re-submit.",
    permissionDeniedTitle: "Access Restricted",
    permissionDeniedBody: "You do not have permission to access this record or action.",
    sessionExpiredTitle: "Session Expired",
    sessionExpiredBody: "Your session has expired. Please sign in again to continue.",
    noResultsTitle: "No matching records found for your filters.",
    emptyMyGrievances: "No grievances submitted yet.",
    aiSuggestionLabel: "AI Suggestion — Advisory Only",
    languageMenuLabel: "Select language",
    themeGroupLabel: "Select portal color theme",
  },
  hi: {
    brandTitle: "जनमित्र एआई",
    brandSubtitle: "लोक शिकायत निवारण पोर्टल",
    navHome: "होम",
    navSubmit: "शिकायत दर्ज करें",
    navTrack: "ट्रैक करें",
    navHelp: "सहायता",
    signIn: "साइन इन",
    latestUpdates: "ताज़ा अपडेट",
    pauseTicker: "अपडेट रोकें",
    playTicker: "अपडेट चलाएँ",
    copied: "कॉपी हो गया!",
    copyId: "आईडी कॉपी करें",
    retry: "पुनः प्रयास करें",
    clearFilters: "सभी फ़िल्टर हटाएँ",
    reloadLatest: "नवीनतम लोड करें",
    cancel: "रद्द करें",
    confirm: "पुष्टि करें",
    offlineMessage: "इंटरनेट कनेक्शन नहीं है। कृपया कनेक्शन जांचें और पुनः प्रयास करें।",
    slowNetworkMessage: "प्रक्रिया जारी है — कृपया प्रतीक्षा करें और दोबारा सबमिट न करें।",
    permissionDeniedTitle: "पहुँच प्रतिबंधित",
    permissionDeniedBody: "आपको इस रिकॉर्ड या कार्य की अनुमति नहीं है।",
    sessionExpiredTitle: "सत्र समाप्त हो गया",
    sessionExpiredBody: "आपका सत्र समाप्त हो गया है। जारी रखने के लिए पुनः साइन इन करें।",
    noResultsTitle: "आपके फ़िल्टर के लिए कोई रिकॉर्ड नहीं मिला।",
    emptyMyGrievances: "अभी तक कोई शिकायत दर्ज नहीं की गई है।",
    aiSuggestionLabel: "AI सुझाव — केवल परामर्श हेतु",
    languageMenuLabel: "भाषा चुनें",
    themeGroupLabel: "पोर्टल रंग थीम चुनें",
  },
  mr: {
    brandTitle: "जनमित्र एआय",
    brandSubtitle: "सार्वजनिक तक्रार निवारण पोर्टल",
    navHome: "मुख्यपृष्ठ",
    navSubmit: "तक्रार नोंदवा",
    navTrack: "स्थिती तपासा",
    navHelp: "मदत",
    signIn: "साइन इन",
    latestUpdates: "ताज्या घडामोडी",
    pauseTicker: "अपडेट थांबवा",
    playTicker: "अपडेट सुरू करा",
    copied: "कॉपी झाले!",
    copyId: "आयडी कॉपी करा",
    retry: "पुन्हा प्रयत्न करा",
    clearFilters: "सर्व फिल्टर काढा",
    reloadLatest: "नवीनतम लोड करा",
    cancel: "रद्द करा",
    confirm: "खात्री करा",
    offlineMessage: "इंटरनेट कनेक्शन नाही. कृपया कनेक्शन तपासून पुन्हा प्रयत्न करा.",
    slowNetworkMessage: "प्रक्रिया सुरू आहे — कृपया थांबा आणि पुन्हा सबमिट करू नका.",
    permissionDeniedTitle: "प्रवेश मर्यादित",
    permissionDeniedBody: "तुम्हाला या नोंदी किंवा कृतीसाठी परवानगी नाही.",
    sessionExpiredTitle: "सत्र संपले आहे",
    sessionExpiredBody: "तुमचे सत्र संपले आहे. पुढे जाण्यासाठी कृपया पुन्हा साइन इन करा.",
    noResultsTitle: "तुमच्या फिल्टरसाठी कोणतीही नोंद आढळली नाही.",
    emptyMyGrievances: "अजून कोणतीही तक्रार नोंदवलेली नाही.",
    aiSuggestionLabel: "AI सूचना — केवळ सल्ल्यासाठी",
    languageMenuLabel: "भाषा निवडा",
    themeGroupLabel: "पोर्टल रंग थीम निवडा",
  },
};

export function normalizeLocale(raw: unknown): LocaleCode {
  if (raw === "hi" || raw === "mr" || raw === "en") return raw;
  return "en";
}

/** Non-sensitive UI preference ONLY — never stores auth tokens or PII. */
export function readStoredLocale(): LocaleCode {
  if (typeof window === "undefined") return "en";
  try {
    return normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return "en";
  }
}

export function saveStoredLocale(locale: LocaleCode): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors gracefully
    }
  }
}
