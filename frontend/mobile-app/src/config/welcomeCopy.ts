import type { LocaleCode } from "@janmitra/shared";

export interface WelcomeCopy {
  govtIndia: string;
  govtMh: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  searchCta: string;
  leadershipEyebrow: string;
  entryEyebrow: string;
  entryHeading: string;
  citizenTitle: string;
  citizenDesc: string;
  citizenCta: string;
  guestTitle: string;
  guestBadge: string;
  guestDesc: string;
  guestCta: string;
  chatTitle: string;
  chatDesc: string;
  chatCta: string;
  trackTitle: string;
  trackDesc: string;
  trackCta: string;
  liveTracesLabel: string;
  liveTracesLink: string;
  footerLinks: { key: string; label: string }[];
  prototypeNote: string;
}

export const WELCOME_COPY: Record<LocaleCode, WelcomeCopy> = {
  en: {
    govtIndia: "Government of India",
    govtMh: "Government of Maharashtra",
    heroEyebrow: "PUBLIC GRIEVANCE PORTAL",
    heroTitle: "Listens clearly. Understands carefully. Routes responsibly.",
    heroSubtitle: "File a complaint in Marathi, Hindi, English, or Hinglish with photos, videos, or PDFs.",
    searchPlaceholder: "Enter Grievance ID (e.g. GRV-2026-…)",
    searchCta: "Track",
    leadershipEyebrow: "LEADERSHIP",
    entryEyebrow: "CHOOSE HOW TO CONTINUE",
    entryHeading: "Chat, submit without logging in, or track your complaint",
    citizenTitle: "Citizen Login / Register",
    citizenDesc: "Manage drafts, 30-min edit window, full history, and replies in one dashboard.",
    citizenCta: "Continue as Citizen",
    guestTitle: "Submit Without Login (Guest)",
    guestBadge: "Photos, Videos & PDFs Allowed · No Login Blockage",
    guestDesc: "Upload up to 10 photos, 3 MP4 videos, and 3 PDFs — zero account or OTP needed.",
    guestCta: "Submit as Guest",
    chatTitle: "Chat Assistant (Voice + Text)",
    chatDesc:
      "Describe your issue in EN, हिंदी, मराठी, or Hinglish — AI drafts it for confirmation and sends it straight to your department.",
    chatCta: "Open Chat Assistant",
    trackTitle: "Track by Grievance ID",
    trackDesc: "Check public-safe live status and timeline using only your Grievance ID.",
    trackCta: "Track Status",
    liveTracesLabel: "Public Transparency:",
    liveTracesLink: "Live AI Traces",
    footerLinks: [
      { key: "privacy", label: "Privacy" },
      { key: "terms", label: "Terms" },
      { key: "cookies", label: "Cookies" },
      { key: "rti", label: "RTI" },
      { key: "help", label: "Help" },
    ],
    prototypeNote: "Citizen app — submissions sync securely to department officers on the web portal.",
  },
  hi: {
    govtIndia: "भारत सरकार",
    govtMh: "महाराष्ट्र शासन",
    heroEyebrow: "जन शिकायत निवारण पोर्टल",
    heroTitle: "स्पष्ट सुनता है। ध्यान से समझता है। जिम्मेदारी से पहुँचाता है।",
    heroSubtitle: "मराठी, हिंदी, अंग्रेज़ी या Hinglish में फोटो, वीडियो या PDF के साथ शिकायत दर्ज करें।",
    searchPlaceholder: "Grievance ID दर्ज करें (जैसे GRV-2026-…)",
    searchCta: "खोजें",
    leadershipEyebrow: "नेतृत्व",
    entryEyebrow: "आगे कैसे बढ़ें",
    entryHeading: "चैट करें, बिना लॉगिन के शिकायत दर्ज करें या स्थिति देखें",
    citizenTitle: "नागरिक लॉगिन / पंजीकरण",
    citizenDesc: "ड्राफ्ट, 30 मिनट का संपादन समय, पूरा इतिहास और जवाब एक ही डैशबोर्ड में देखें।",
    citizenCta: "नागरिक के रूप में आगे बढ़ें",
    guestTitle: "बिना लॉगिन के शिकायत दर्ज करें (Guest)",
    guestBadge: "फोटो, वीडियो व PDF की अनुमति · कोई लॉगिन बाधा नहीं",
    guestDesc: "अधिकतम 10 फोटो, 3 MP4 वीडियो और 3 PDF अपलोड करें — कोई खाता या OTP आवश्यक नहीं।",
    guestCta: "Guest के रूप में दर्ज करें",
    chatTitle: "चैट सहायक (बोलकर या लिखकर)",
    chatDesc:
      "EN, हिंदी, मराठी या Hinglish में शिकायत बताएँ — AI सारांश तैयार करेगा और पुष्टि के बाद संबंधित विभाग को भेजेगा।",
    chatCta: "चैट सहायक खोलें",
    trackTitle: "Grievance ID से ट्रैक करें",
    trackDesc: "केवल अपनी Grievance ID से शिकायत की लाइव स्थिति और समयरेखा देखें।",
    trackCta: "स्थिति देखें",
    liveTracesLabel: "सार्वजनिक पारदर्शिता:",
    liveTracesLink: "लाइव AI ट्रेस",
    footerLinks: [
      { key: "privacy", label: "गोपनीयता" },
      { key: "terms", label: "नियम" },
      { key: "cookies", label: "कुकीज़" },
      { key: "rti", label: "आरटीआई" },
      { key: "help", label: "सहायता" },
    ],
    prototypeNote: "नागरिक ऐप — आपकी शिकायतें सीधे वेब पोर्टल पर विभाग अधिकारियों को पहुँचती हैं।",
  },
  mr: {
    govtIndia: "भारत सरकार",
    govtMh: "महाराष्ट्र शासन",
    heroEyebrow: "सार्वजनिक तक्रार निवारण पोर्टल",
    heroTitle: "स्पष्ट ऐकते. काळजीपूर्वक समजते. जबाबदारीने पोहोचवते.",
    heroSubtitle: "मराठी, हिंदी, इंग्रजी किंवा Hinglish मध्ये फोटो, व्हिडिओ किंवा PDF सह तक्रार नोंदवा.",
    searchPlaceholder: "Grievance ID टाका (उदा. GRV-2026-…)",
    searchCta: "तपासा",
    leadershipEyebrow: "नेतृत्व",
    entryEyebrow: "पुढे कसे जायचे",
    entryHeading: "चॅट करा, लॉगिनशिवाय तक्रार नोंदवा किंवा स्थिती तपासा",
    citizenTitle: "नागरिक लॉगिन / नोंदणी",
    citizenDesc: "मसुदे, 30 मिनिटांचा संपादन कालावधी, संपूर्ण इतिहास आणि उत्तरे एकाच डॅशबोर्डवर.",
    citizenCta: "नागरिक म्हणून पुढे जा",
    guestTitle: "लॉगिनशिवाय तक्रार नोंदवा (Guest)",
    guestBadge: "फोटो, व्हिडिओ व PDF अपलोड खुला · लॉगिन अडथळा नाही",
    guestDesc: "कमाल 10 फोटो, 3 MP4 व्हिडिओ आणि 3 PDF जोडा — खाते किंवा OTP ची गरज नाही.",
    guestCta: "Guest म्हणून नोंदवा",
    chatTitle: "चॅट सहाय्यक (आवाज व मजकूर)",
    chatDesc:
      "EN, हिंदी, मराठी किंवा Hinglish मध्ये समस्या सांगा — AI मसुदा तयार करेल व खात्री केल्यानंतर विभागाला पाठवेल.",
    chatCta: "चॅट सहाय्यक उघडा",
    trackTitle: "Grievance ID द्वारे स्थिती तपासा",
    trackDesc: "फक्त तुमच्या Grievance ID वरून तक्रारीची सद्यस्थिती आणि टाइमलाइन पहा.",
    trackCta: "स्थिती पहा",
    liveTracesLabel: "सार्वजनिक पारदर्शकता:",
    liveTracesLink: "लाइव्ह AI ट्रेस",
    footerLinks: [
      { key: "privacy", label: "गोपनीयता" },
      { key: "terms", label: "अटी" },
      { key: "cookies", label: "कुकीज" },
      { key: "rti", label: "माहितीचा अधिकार" },
      { key: "help", label: "मदत" },
    ],
    prototypeNote: "नागरिक अ‍ॅप — सर्व तक्रारी थेट वेब पोर्टलवरील विभाग अधिकाऱ्यांकडे जातात.",
  },
};
