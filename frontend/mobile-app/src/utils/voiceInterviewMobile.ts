import { isValidEmail, isValidIndianMobile } from "@janmitra/shared";

export type VoiceLang = "en" | "hi" | "mr" | "hinglish";

export type InterviewStepId =
  | "issue"
  | "location"
  | "landmark"
  | "duration"
  | "impact"
  | "guest_email"
  | "guest_mobile"
  | "confirm";

export type CallPhase =
  | "idle"
  | "speaking"
  | "listening"
  | "processing"
  | "submitting"
  | "paused"
  | "done";

export interface InterviewFields {
  issue: string;
  title: string;
  summary: string;
  category_id: string;
  category_name: string;
  urgency: string;
  taluka_code: string;
  taluka_name: string;
  address: string;
  landmark: string;
  landmark_skipped: boolean;
  duration: string;
  impact: string;
  impact_skipped: boolean;
  guest_email: string;
  guest_mobile: string;
}

export function createEmptyInterviewFields(): InterviewFields {
  return {
    issue: "",
    title: "",
    summary: "",
    category_id: "",
    category_name: "",
    urgency: "",
    taluka_code: "",
    taluka_name: "",
    address: "",
    landmark: "",
    landmark_skipped: false,
    duration: "",
    impact: "",
    impact_skipped: false,
    guest_email: "",
    guest_mobile: "",
  };
}

export function getActiveSteps(isLoggedIn: boolean): InterviewStepId[] {
  const base: InterviewStepId[] = ["issue", "location", "landmark", "duration", "impact"];
  if (!isLoggedIn) base.push("guest_email", "guest_mobile");
  base.push("confirm");
  return base;
}

export function findNextMissingStep(
  fields: InterviewFields,
  isLoggedIn: boolean,
): InterviewStepId {
  if (!fields.issue.trim()) return "issue";
  if (!fields.address.trim() && !fields.taluka_code.trim()) return "location";
  if (!fields.landmark.trim() && !fields.landmark_skipped) return "landmark";
  if (!fields.duration.trim()) return "duration";
  if (!fields.impact.trim() && !fields.impact_skipped) return "impact";
  if (!isLoggedIn) {
    if (!isValidEmail(fields.guest_email)) return "guest_email";
    if (!isValidIndianMobile(fields.guest_mobile)) return "guest_mobile";
  }
  return "confirm";
}

export function isStepCompleted(step: InterviewStepId, fields: InterviewFields): boolean {
  switch (step) {
    case "issue":
      return Boolean(fields.issue.trim());
    case "location":
      return Boolean(fields.address.trim() || fields.taluka_code.trim());
    case "landmark":
      return Boolean(fields.landmark.trim() || fields.landmark_skipped);
    case "duration":
      return Boolean(fields.duration.trim());
    case "impact":
      return Boolean(fields.impact.trim() || fields.impact_skipped);
    case "guest_email":
      return isValidEmail(fields.guest_email);
    case "guest_mobile":
      return isValidIndianMobile(fields.guest_mobile);
    case "confirm":
      return false;
  }
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

const SPOKEN_DIGIT_WORDS: Record<string, string> = {
  zero: "0", oh: "0", o: "0", shunya: "0", sunya: "0", शून्य: "0", जीरो: "0",
  one: "1", ek: "1", एक: "1", वन: "1",
  two: "2", do: "2", don: "2", दो: "2", दोन: "2", टू: "2",
  three: "3", teen: "3", tin: "3", तीन: "3", थ्री: "3",
  four: "4", char: "4", chaar: "4", चार: "4", फोर: "4",
  five: "5", paanch: "5", panch: "5", पाँच: "5", पांच: "5", पाच: "5", फाइव: "5",
  six: "6", chhe: "6", chha: "6", saha: "6", छह: "6", छे: "6", सहा: "6", सिक्स: "6",
  seven: "7", saat: "7", sat: "7", सात: "7", सेवन: "7",
  eight: "8", aath: "8", ath: "8", आठ: "8", एट: "8",
  nine: "9", nau: "9", nav: "9", नौ: "9", नऊ: "9", नाइन: "9",
};

function replaceDevanagariDigits(raw: string): string {
  return raw.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

export function parseSpokenEmail(raw: string): string {
  let s = replaceDevanagariDigits(raw.trim().toLowerCase());
  const direct = s.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/);
  if (direct?.[0] && isValidEmail(direct[0])) return direct[0];

  s = s
    .replace(/\b(at the rate of|at the rate|at sign|add the rate)\b/g, "@")
    .replace(/एट\s*द\s*रेट(\s*ऑफ)?/g, "@")
    .replace(/(^|\s)(?:एट|ऐट)(?=\s|$)/g, "$1@")
    .replace(/\b(dot|point|period)\b/g, ".")
    .replace(/(डॉट|पॉइंट|डोट)/g, ".")
    .replace(/\b(underscore|under score)\b/g, "_")
    .replace(/\b(hyphen|dash|minus)\b/g, "-")
    .replace(/\b(g\s*mail|jee\s*mail|ji\s*mail)\b/g, "gmail")
    .replace(/(जीमेल|जी मेल)/g, "gmail")
    .replace(/(याहू)/g, "yahoo")
    .replace(/(आउटलुक)/g, "outlook")
    .replace(/(कॉम)/g, "com")
    .replace(/\b(zero|oh)\b/g, "0")
    .replace(/\b(one)\b/g, "1")
    .replace(/\b(two)\b/g, "2")
    .replace(/\b(three)\b/g, "3")
    .replace(/\b(four)\b/g, "4")
    .replace(/\b(five)\b/g, "5")
    .replace(/\b(six)\b/g, "6")
    .replace(/\b(seven)\b/g, "7")
    .replace(/\b(eight)\b/g, "8")
    .replace(/\b(nine)\b/g, "9")
    .replace(/\b(my email is|email is|email id is|email)\b/g, " ")
    .replace(/\s+at\s+/g, "@")
    .replace(/\s+/g, "")
    .replace(/[;,!?]+$/g, "");

  s = s.replace(/@(gmail|yahoo|outlook|hotmail|icloud|protonmail|rediffmail)(com|in|co\.in|org|net)$/i, "@$1.$2");
  return s.replace(/\.{2,}/g, ".");
}

export function parseSpokenMobile(raw: string): string {
  const normalized = replaceDevanagariDigits(raw.trim().toLowerCase())
    .replace(/[,.\-()/]/g, " ")
    .replace(/\s+/g, " ");
  const tokens = normalized.split(" ").filter(Boolean);
  let digits = "";
  let repeatCount = 1;

  for (const tok of tokens) {
    if (tok === "double" || tok === "डबल" || tok === "दुहेरी") {
      repeatCount = 2;
      continue;
    }
    if (tok === "triple" || tok === "ट्रिपल" || tok === "तिहेरी") {
      repeatCount = 3;
      continue;
    }
    if (/^\d+$/.test(tok)) {
      digits += tok.length === 1 && repeatCount > 1 ? tok.repeat(repeatCount) : tok;
      repeatCount = 1;
      continue;
    }
    const mapped = SPOKEN_DIGIT_WORDS[tok];
    if (mapped) {
      digits += mapped.repeat(repeatCount);
    }
    repeatCount = 1;
  }

  if (digits.length < 10) {
    const rawDigits = replaceDevanagariDigits(raw).replace(/\D/g, "");
    if (rawDigits.length >= digits.length) digits = rawDigits;
  }
  if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  if (digits.length > 10) digits = digits.slice(-10);
  return digits;
}

export function detectSkip(raw: string): boolean {
  return /^(?:skip|none|no|nothing|not\s+sure|don'?t\s+know|no\s+landmark|next|pass|nahi|nahin|nahi\s+pata|chhodo|aage\s+badho|koi\s+nahi|नहीं|नहीं\s+पता|छोड़ो|आगे\s+बढ़ो|स्किप|नाही|माहित\s+नाही|पुढे\s+जा)[!.?,\s]*$/i.test(
    raw.trim().toLowerCase(),
  );
}

export function detectRepeat(raw: string): boolean {
  const t = raw.trim().toLowerCase();
  if (t.split(/\s+/).length > 6) return false;
  return /^(?:please\s+)?(?:repeat(?:\s+(?:that|it|the\s+question|please))?|say\s+(?:that\s+)?again|pardon(?:\s+me)?|dobara(?:\s+bolo)?|phir\s+se\s+bolo|दोबारा(?:\s+बोलो)?|फिर\s+से\s+बोलो|पुन्हा\s+सांगा|परत\s+सांगा)[!.?,\s]*$/i.test(t);
}

export function detectCheckInGreeting(raw: string): boolean {
  return /^(?:hi+|hello+|helo+|hey+|namaste|namaskar|are\s+you\s+there|can\s+you\s+hear\s+me|hello\s+ji|sun\s+rahe\s+ho|aawaz\s+aa\s+rahi\s+hai|हॅलो|हेलो|हैलो|हाय|नमस्ते|नमस्कार|सुन\s+रहे\s+हो|आवाज\s+आ\s+रही\s+है|आवाज\s+येतोय\s+का|ऐकू\s+येतंय\s+का)[!.?,\s]*$/i.test(
    raw.trim(),
  );
}

export function detectCancel(raw: string): boolean {
  return /^(?:cancel|stop|stop\s+call|end\s+call|exit|quit|band\s+karo|ruko|mat\s+karo|रद्द|रद्द\s+करो|बंद\s+करो|रुको|थांबा|बंद\s+करा)[!.?,\s]*$/i.test(
    raw.trim(),
  );
}

export function detectReset(raw: string): boolean {
  const t = raw.trim().toLowerCase();
  if (t.split(/\s+/).length > 6) return false;
  return /^(?:please\s+)?(?:start\s+over|restart(?:\s+(?:call|form))?|reset(?:\s+form)?|shuru\s+se(?:\s+shuru\s+karo)?|naye\s+sire\s+se|शुरू\s+से(?:\s+शुरू\s+करो)?|नए\s+सिरे\s+से|पुन्हा\s+सुरू\s+करा)[!.?,\s]*$/i.test(t);
}

export function detectConfirmNo(raw: string): boolean {
  return /\b(?:no|don'?t|do\s+not|not\s+yet|wait|change|edit|wrong|nahi|nahin|mat|galat)\b|(?:नहीं|मत|गलत|बदलो|नाही|चूक|बदला)/i.test(raw);
}

export function detectConfirmYes(raw: string): boolean {
  if (detectConfirmNo(raw)) return false;
  return /\b(?:yes|yeah|yep|yup|confirm|confirmed|submit|file\s+it|go\s+ahead|correct|right|ok|okay|sure|haan|ha|han|theek\s+hai|sahi\s+hai|darj\s+karo|bhej\s+do|kar\s+do|ho|hoy)\b|(?:हाँ|हां|जी\s*हाँ|ठीक\s+है|सही\s+है|दर्ज\s+करो|सबमिट\s+करो|पुष्टि|हो|होय|बरोबर|नोंदवा|सबमिट\s+करा)/i.test(raw);
}

export function detectEditField(raw: string): InterviewStepId | null {
  const low = raw.toLowerCase();
  if (/(?:email|ईमेल|मेल)/i.test(low)) return "guest_email";
  if (/(?:mobile|phone|number|मोबाइल|फ़ोन|फोन|नंबर)/i.test(low)) return "guest_mobile";
  if (/(?:landmark|निशानी|खूण|लँडमार्क)/i.test(low)) return "landmark";
  if (/(?:duration|days?|since|kitne\s+din|दिन|दिवस|कधीपासून)/i.test(low)) return "duration";
  if (/(?:impact|risk|effect|danger|प्रभाव|नुकसान|धोका|खतरा)/i.test(low)) return "impact";
  if (/(?:location|area|ward|taluka|address|पता|इलाका|वार्ड|तालुका|प्रभाग|ठिकाण|भागात)/i.test(low)) return "location";
  if (/(?:issue|problem|complaint|title|समस्या|शिकायत|तक्रार)/i.test(low)) return "issue";
  return null;
}

export function sanitizeForSpeech(raw: string): string {
  return raw
    .replace(/[→•*#_`]/g, " ")
    .replace(/GRV-(\d{4})-([A-Z0-9]+)/gi, (_m, yr: string, tail: string) => {
      return `GRV ${yr} ${tail.split("").join(" ")}`;
    })
    .replace(/\s+/g, " ")
    .trim();
}

export function buildRichDescription(f: InterviewFields, lang: VoiceLang): string {
  const parts: string[] = [];
  if (f.issue.trim()) parts.push(f.issue.trim());
  const loc = [f.address.trim(), f.taluka_name.trim()].filter(Boolean).join(", ");
  if (loc) parts.push(`Location: ${loc}`);
  if (f.landmark.trim()) parts.push(`Landmark: ${f.landmark.trim()}`);
  if (f.duration.trim()) parts.push(`Duration: ${f.duration.trim()}`);
  if (f.impact.trim()) parts.push(`Impact/Risk: ${f.impact.trim()}`);
  const joined = parts.join("\n").trim();
  if (joined.length >= 10) return joined.slice(0, 4000);
  const pad =
    lang === "hi"
      ? "नागरिक वॉइस शिकायत"
      : lang === "mr"
        ? "नागरिक व्हॉइस तक्रार"
        : "Citizen voice grievance";
  return `${pad}: ${joined || f.title}`.slice(0, 4000);
}

export const SHORT_ISSUE_PROMPT: Record<VoiceLang, string> = {
  en: "What is your grievance or problem?",
  hi: "आपकी क्या समस्या है?",
  mr: "तुमची तक्रार काय आहे?",
  hinglish: "Aapki kya problem hai?",
};

export interface MobileVoiceCopy {
  speakingState: string;
  listeningState: string;
  processingState: string;
  submittingState: string;
  pausedState: string;
  doneState: string;
  doneSpeakingBtn: string;
  speakAnswerBtn: string;
  pauseBtn: string;
  resumeBtn: string;
  endCallBtn: string;
  detailsBtn: string;
  newCallBtn: string;
  listeningAck: string;
  reviewHeading: string;
  reviewSub: string;
  contactCardHeading: string;
  contactCardSub: string;
  contactSaveBtn: string;
  contactSavedLabel: string;
  typeContactState: string;
  confirmNowBtn: string;
  submittedBanner: string;
  downloadPdfBtn: string;
  skippedLabel: string;
  heardNothing: string;
  submittingSpoken: string;
  cancelledSpoken: string;
  editPrompt: string;
  editJumpSpoken: (label: string) => string;
  submittedSpoken: (ref: string) => string;
  submitFailedSpoken: string;
  invalidEmail: (heard: string) => string;
  invalidMobile: (heard: string) => string;
  autoCapturedPrefix: (items: string[]) => string;
  stepProgressLabel: (idx: number, total: number, label: string) => string;
  stepLabels: Record<InterviewStepId, string>;
  fieldLabels: {
    issue: string;
    category: string;
    urgency: string;
    location: string;
    landmark: string;
    duration: string;
    impact: string;
    email: string;
    mobile: string;
  };
  questions: Record<InterviewStepId, string>;
  confirmReadout: (f: InterviewFields, isLoggedIn: boolean) => string;
}

export const MOBILE_VOICE_COPY: Record<VoiceLang, MobileVoiceCopy> = {
  en: {
    speakingState: "JanMitra AI is speaking…",
    listeningState: "Listening… tap Done when finished",
    processingState: "Saving your answer…",
    submittingState: "Submitting your grievance…",
    pausedState: "Call paused",
    doneState: "Submitted by voice!",
    doneSpeakingBtn: "Done",
    speakAnswerBtn: "Speak",
    pauseBtn: "Pause",
    resumeBtn: "Resume",
    endCallBtn: "End",
    detailsBtn: "Details",
    newCallBtn: "New Call",
    listeningAck: "Yes, I am listening!",
    reviewHeading: "Review & Submit Your Grievance",
    reviewSub: "Edit any box below if needed, or say 'Yes, submit'.",
    contactCardHeading: "Type Your Email & Mobile Number",
    contactCardSub: "Typing avoids spelling mistakes so your receipt reaches you accurately.",
    contactSaveBtn: "Save & Continue →",
    contactSavedLabel: "Contact details saved",
    typeContactState: "Type email & mobile below",
    confirmNowBtn: "Yes, Confirm & Submit Now",
    submittedBanner: "Grievance Registered by Voice!",
    downloadPdfBtn: "Download / Share PDF Receipt",
    skippedLabel: "Skipped",
    heardNothing: "I could not hear anything clearly. Please speak again.",
    submittingSpoken: "Thank you for confirming. Submitting your grievance now.",
    cancelledSpoken: "Okay, I stopped without submitting. Your answers are safe above.",
    editPrompt: "Sure! Which detail should we change? Say email, mobile, location, landmark, duration, or problem.",
    editJumpSpoken: (label) => `Okay, let us update your ${label}.`,
    submittedSpoken: (ref) => `Done! Your complaint is registered. Your Grievance ID is ${ref}. Thank you for using JanMitra.`,
    submitFailedSpoken: "Sorry, submission could not complete right now. Please tap Confirm & Submit to retry.",
    invalidEmail: (h) => `${h ? `"${h}"` : "That"} is not a valid email. Please type it carefully below.`,
    invalidMobile: (h) => `${h ? `"${h}"` : "That"} is not a valid 10-digit mobile number. Please type it below.`,
    autoCapturedPrefix: (items) => `Great, I also noted your ${items.join(" and ")}.`,
    stepProgressLabel: (i, t, l) => `Step ${i}/${t} · ${l}`,
    stepLabels: {
      issue: "Problem", location: "Area", landmark: "Landmark", duration: "Duration",
      impact: "Impact", guest_email: "Email", guest_mobile: "Mobile", confirm: "Confirm",
    },
    fieldLabels: {
      issue: "Problem / Issue", category: "Category (AI)", urgency: "Urgency",
      location: "Area / Ward / Taluka", landmark: "Nearby Landmark", duration: "Since When",
      impact: "Impact / Risk", email: "Email (receipt)", mobile: "10-digit Mobile",
    },
    questions: {
      issue: "Hi! Let's file your complaint step by step. First, what is your problem?",
      location: "Got it. Which taluka, ward, colony, or area is this problem in?",
      landmark: "Is there any nearby landmark like a school, temple, or bus stand? You can say skip.",
      duration: "Since how many days or hours has this problem been happening?",
      impact: "How is this affecting people, or is there any safety risk? Say skip if you want.",
      guest_email: "Please type your email address and 10-digit mobile number below so your receipt is accurate.",
      guest_mobile: "Please type your 10-digit Indian mobile number below so there are no mistakes.",
      confirm: "Please review your details and say yes submit to file.",
    },
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "not specified";
      const lm = f.landmark ? ` near ${f.landmark}` : "";
      const contact = isLoggedIn ? "" : ` Email ${f.guest_email}, mobile ${f.guest_mobile.split("").join(" ")}.`;
      return `Great, I have all your details! Summary: ${f.title || f.issue}, category ${f.category_name || "general"}, at ${loc}${lm}, for ${f.duration || "not specified"}.${contact} Say yes, submit to register your grievance, or say change followed by the field name.`;
    },
  },
  hi: {
    speakingState: "जनमित्र AI बोल रहा है…",
    listeningState: "सुन रहा हूँ… बोलकर 'पूरा' दबाएँ",
    processingState: "आपका जवाब सेव हो रहा है…",
    submittingState: "शिकायत दर्ज हो रही है…",
    pausedState: "कॉल रुकी है",
    doneState: "शिकायत दर्ज हो गई!",
    doneSpeakingBtn: "पूरा",
    speakAnswerBtn: "बोलें",
    pauseBtn: "रोकें",
    resumeBtn: "जारी",
    endCallBtn: "बंद",
    detailsBtn: "विवरण",
    newCallBtn: "नई कॉल",
    listeningAck: "जी हाँ, मैं सुन रहा हूँ!",
    reviewHeading: "शिकायत विवरण जाँचें और दर्ज करें",
    reviewSub: "ज़रूरत हो तो नीचे बदलें या 'हाँ, सबमिट करो' बोलें।",
    contactCardHeading: "ईमेल और मोबाइल नंबर टाइप करें",
    contactCardSub: "टाइप करने से स्पेलिंग की गलती नहीं होती और रसीद सही पहुँचती है।",
    contactSaveBtn: "सेव करें और आगे बढ़ें →",
    contactSavedLabel: "संपर्क जानकारी सेव हुई",
    typeContactState: "नीचे ईमेल व मोबाइल टाइप करें",
    confirmNowBtn: "हाँ, पुष्टि करें और दर्ज करें",
    submittedBanner: "आवाज़ से शिकायत सफलतापूर्वक दर्ज!",
    downloadPdfBtn: "PDF रसीद डाउनलोड / शेयर करें",
    skippedLabel: "छोड़ा गया",
    heardNothing: "आवाज़ साफ़ नहीं आई। कृपया दोबारा बोलिए।",
    submittingSpoken: "पुष्टि के लिए धन्यवाद। आपकी शिकायत अभी दर्ज की जा रही है।",
    cancelledSpoken: "ठीक है, मैंने सबमिट नहीं किया। आपकी जानकारी सुरक्षित है।",
    editPrompt: "कौन सी जानकारी बदलनी है? ईमेल, मोबाइल, स्थान, निशानी, दिन या समस्या बोलें।",
    editJumpSpoken: (l) => `ठीक है, अब ${l} दोबारा बताइए।`,
    submittedSpoken: (ref) => `हो गया! आपकी शिकायत दर्ज हो गई है। शिकायत आईडी है ${ref}। धन्यवाद।`,
    submitFailedSpoken: "अभी सबमिट नहीं हो पाया। कृपया बटन दबाकर दोबारा कोशिश करें।",
    invalidEmail: (h) => `${h ? `"${h}"` : "यह"} सही ईमेल नहीं है। कृपया नीचे बॉक्स में टाइप करें।`,
    invalidMobile: (h) => `${h ? `"${h}"` : "यह"} सही 10 अंकों का मोबाइल नंबर नहीं है। कृपया नीचे टाइप करें।`,
    autoCapturedPrefix: (items) => `बढ़िया, मैंने ${items.join(" और ")} भी नोट कर लिया।`,
    stepProgressLabel: (i, t, l) => `चरण ${i}/${t} · ${l}`,
    stepLabels: {
      issue: "समस्या", location: "इलाका", landmark: "निशानी", duration: "दिन",
      impact: "प्रभाव", guest_email: "ईमेल", guest_mobile: "मोबाइल", confirm: "पुष्टि",
    },
    fieldLabels: {
      issue: "मुख्य समस्या", category: "श्रेणी (AI)", urgency: "तात्कालिकता",
      location: "इलाका / वार्ड / तालुका", landmark: "पास की निशानी", duration: "कब से है",
      impact: "प्रभाव / खतरा", email: "ईमेल (रसीद)", mobile: "10 अंकों का मोबाइल",
    },
    questions: {
      issue: "नमस्ते! हम एक-एक करके शिकायत दर्ज करेंगे। सबसे पहले बताइए, आपकी क्या समस्या है?",
      location: "समझ गया। यह समस्या किस तालुका, वार्ड या इलाके में है?",
      landmark: "पास में कोई निशानी है जैसे स्कूल, मंदिर या बस स्टैंड? न हो तो 'स्किप' बोलें।",
      duration: "यह समस्या कितने दिनों या घंटों से चल रही है?",
      impact: "इससे लोगों को क्या परेशानी या खतरा है? न बताना हो तो 'स्किप' बोलें।",
      guest_email: "रसीद सही से भेजने के लिए कृपया अपना ईमेल और 10 अंकों का मोबाइल नंबर नीचे टाइप करें।",
      guest_mobile: "कृपया अपना 10 अंकों का मोबाइल नंबर नीचे बॉक्स में टाइप करें।",
      confirm: "कृपया सारा विवरण जाँचकर 'हाँ, सबमिट करो' बोलें।",
    },
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "उल्लेखित नहीं";
      const lm = f.landmark ? `, ${f.landmark} के पास` : "";
      const contact = isLoggedIn ? "" : ` ईमेल ${f.guest_email}, मोबाइल ${f.guest_mobile.split("").join(" ")}।`;
      return `पूरी जानकारी मिल गई! सारांश: ${f.title || f.issue}, श्रेणी ${f.category_name || "सामान्य"}, स्थान ${loc}${lm}, समय ${f.duration || "उल्लेखित नहीं"}।${contact} दर्ज करने के लिए 'हाँ, सबमिट करो' बोलें।`;
    },
  },
  mr: {
    speakingState: "जनमित्र AI बोलत आहे…",
    listeningState: "ऐकत आहे… बोलून 'पूर्ण' दाबा",
    processingState: "तुमचे उत्तर जतन होत आहे…",
    submittingState: "तक्रार नोंदवली जात आहे…",
    pausedState: "कॉल थांबली आहे",
    doneState: "तक्रार नोंदवली गेली!",
    doneSpeakingBtn: "पूर्ण",
    speakAnswerBtn: "बोला",
    pauseBtn: "थांबवा",
    resumeBtn: "चालू",
    endCallBtn: "बंद",
    detailsBtn: "तपशील",
    newCallBtn: "नवीन कॉल",
    listeningAck: "होय, मी ऐकत आहे!",
    reviewHeading: "तक्रार तपशील तपासा आणि नोंदवा",
    reviewSub: "गरज असल्यास खाली बदला किंवा 'हो, नोंदवा' बोला.",
    contactCardHeading: "ईमेल व मोबाइल नंबर टाइप करा",
    contactCardSub: "टाइप केल्यामुळे स्पेलिंगची चूक होत नाही आणि पावती अचूक पोहोचते.",
    contactSaveBtn: "जतन करा आणि पुढे जा →",
    contactSavedLabel: "संपर्क माहिती जतन झाली",
    typeContactState: "खाली ईमेल व मोबाइल टाइप करा",
    confirmNowBtn: "हो, खात्री करा व नोंदवा",
    submittedBanner: "आवाजाद्वारे तक्रार यशस्वीरित्या नोंदवली!",
    downloadPdfBtn: "PDF पावती डाउनलोड / शेअर करा",
    skippedLabel: "वगळले",
    heardNothing: "स्पष्ट ऐकू आले नाही. कृपया पुन्हा बोला.",
    submittingSpoken: "खात्री केल्याबद्दल धन्यवाद. तुमची तक्रार आता नोंदवली जात आहे.",
    cancelledSpoken: "ठीक आहे, मी तक्रार नोंदवली नाही. माहिती सुरक्षित आहे.",
    editPrompt: "कोणती माहिती बदलायची आहे? ईमेल, मोबाइल, ठिकाण, खूण, कालावधी किंवा समस्या बोला.",
    editJumpSpoken: (l) => `ठीक आहे, आता ${l} पुन्हा सांगा.`,
    submittedSpoken: (ref) => `झाले! तुमची तक्रार नोंदवली गेली आहे. तक्रार आयडी आहे ${ref}. धन्यवाद.`,
    submitFailedSpoken: "सध्या नोंदणी पूर्ण झाली नाही. कृपया बटण दाबून पुन्हा प्रयत्न करा.",
    invalidEmail: (h) => `${h ? `"${h}"` : "हा"} योग्य ईमेल नाही. कृपया खाली बॉक्समध्ये टाइप करा.`,
    invalidMobile: (h) => `${h ? `"${h}"` : "हा"} योग्य 10 अंकी नंबर नाही. कृपया खाली बॉक्समध्ये टाइप करा.`,
    autoCapturedPrefix: (items) => `छान, मी ${items.join(" आणि ")} सुद्धा नोंदवले.`,
    stepProgressLabel: (i, t, l) => `टप्पा ${i}/${t} · ${l}`,
    stepLabels: {
      issue: "समस्या", location: "भाग", landmark: "खूण", duration: "कालावधी",
      impact: "परिणाम", guest_email: "ईमेल", guest_mobile: "मोबाइल", confirm: "खात्री",
    },
    fieldLabels: {
      issue: "मुख्य समस्या", category: "प्रकार (AI)", urgency: "तातडी",
      location: "भाग / प्रभाग / तालुका", landmark: "जवळची खूण", duration: "किती दिवसांपासून",
      impact: "परिणाम / धोका", email: "ईमेल (पावती)", mobile: "10 अंकी मोबाइल",
    },
    questions: {
      issue: "नमस्कार! आपण एक-एक करून तक्रार नोंदवूया. पहिले सांगा, तुमची तक्रार काय आहे?",
      location: "समजले. ही समस्या कोणत्या तालुक्यात किंवा भागात आहे?",
      landmark: "जवळ काही ओळखीची जागा आहे का? नसेल तर 'स्किप' बोला.",
      duration: "ही समस्या किती दिवसांपासून किंवा तासांपासून सुरू आहे?",
      impact: "यामुळे लोकांना कोणता त्रास किंवा धोका आहे का? नसेल तर 'स्किप' बोला.",
      guest_email: "पावती अचूक मिळण्यासाठी कृपया तुमचा ईमेल आणि 10 अंकी मोबाइल नंबर खाली टाइप करा.",
      guest_mobile: "कृपया तुमचा 10 अंकी मोबाइल नंबर खाली बॉक्समध्ये टाइप करा.",
      confirm: "कृपया सर्व तपशील तपासून 'हो, नोंदवा' बोला.",
    },
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "उल्लेख नाही";
      const lm = f.landmark ? `, ${f.landmark} जवळ` : "";
      const contact = isLoggedIn ? "" : ` ईमेल ${f.guest_email}, मोबाइल ${f.guest_mobile.split("").join(" ")}.`;
      return `सर्व माहिती मिळाली! सारांश: ${f.title || f.issue}, प्रकार ${f.category_name || "सामान्य"}, ठिकाण ${loc}${lm}, कालावधी ${f.duration || "उल्लेख नाही"}.${contact} नोंदवण्यासाठी 'हो, नोंदवा' बोला.`;
    },
  },
  hinglish: {
    speakingState: "JanMitra AI bol raha hai…",
    listeningState: "Sun raha hoon… bolkar 'Done' dabao",
    processingState: "Aapka jawaab save ho raha hai…",
    submittingState: "Complaint submit ho rahi hai…",
    pausedState: "Call pause hai",
    doneState: "Complaint submit ho gayi!",
    doneSpeakingBtn: "Done",
    speakAnswerBtn: "Bolo",
    pauseBtn: "Pause",
    resumeBtn: "Resume",
    endCallBtn: "End",
    detailsBtn: "Details",
    newCallBtn: "New Call",
    listeningAck: "Haan ji, main sun raha hoon!",
    reviewHeading: "Complaint Details Check Karke Submit Karo",
    reviewSub: "Zaroorat ho to edit karo ya 'Haan, submit karo' bolo.",
    contactCardHeading: "Email & Mobile Number Type Karo",
    contactCardSub: "Type karne se spelling ki galti nahi hoti aur receipt sahi pahunchti hai.",
    contactSaveBtn: "Save & Continue →",
    contactSavedLabel: "Contact details save ho gayi",
    typeContactState: "Niche email & mobile type karo",
    confirmNowBtn: "Haan, Confirm & Submit Karo",
    submittedBanner: "Voice Se Complaint Register Ho Gayi!",
    downloadPdfBtn: "PDF Receipt Download / Share Karo",
    skippedLabel: "Skipped",
    heardNothing: "Saaf sunai nahi diya. Ek baar phir se bolo.",
    submittingSpoken: "Confirm karne ke liye thanks. Complaint submit ho rahi hai.",
    cancelledSpoken: "Theek hai, submit nahi kiya. Details safe hain.",
    editPrompt: "Kaunsi detail change karni hai? Email, mobile, location, landmark, duration ya problem bolo.",
    editJumpSpoken: (l) => `Theek hai, ab apna ${l} phir se batao.`,
    submittedSpoken: (ref) => `Ho gaya! Complaint register ho gayi hai. Grievance ID hai ${ref}. Thank you!`,
    submitFailedSpoken: "Abhi submit nahi ho paya. Please button dabakar retry karo.",
    invalidEmail: (h) => `${h ? `"${h}"` : "Yeh"} valid email nahi hai. Niche box mein sahi se type karo.`,
    invalidMobile: (h) => `${h ? `"${h}"` : "Yeh"} valid 10-digit mobile number nahi hai. Niche type karo.`,
    autoCapturedPrefix: (items) => `Badhiya, maine ${items.join(" aur ")} bhi note kar liya.`,
    stepProgressLabel: (i, t, l) => `Step ${i}/${t} · ${l}`,
    stepLabels: {
      issue: "Problem", location: "Area", landmark: "Landmark", duration: "Duration",
      impact: "Impact", guest_email: "Email", guest_mobile: "Mobile", confirm: "Confirm",
    },
    fieldLabels: {
      issue: "Main Problem", category: "Category (AI)", urgency: "Urgency",
      location: "Area / Ward / Taluka", landmark: "Paas Ki Jagah", duration: "Kab Se Hai",
      impact: "Impact / Risk", email: "Email (receipt)", mobile: "10-digit Mobile",
    },
    questions: {
      issue: "Namaste! Hum ek-ek karke complaint file karenge. Pehle batao, aapka kya problem hai?",
      location: "Samajh gaya! Yeh problem kis taluka, ward ya area mein hai?",
      landmark: "Paas mein koi landmark hai jaise school, mandir ya bus stand? Na ho to 'skip' bolo.",
      duration: "Yeh problem kitne din ya ghante se ho raha hai?",
      impact: "Isse logon ko kya dikkat ya safety risk hai? Chahein to 'skip' bolo.",
      guest_email: "Receipt sahi se bhejne ke liye apna email aur 10-digit mobile number niche box mein type karo.",
      guest_mobile: "Apna 10-digit Indian mobile number niche box mein type karo.",
      confirm: "Saari detail check karke 'Haan, submit karo' bolo.",
    },
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "not specified";
      const lm = f.landmark ? `, ${f.landmark} ke paas` : "";
      const contact = isLoggedIn ? "" : ` Email ${f.guest_email}, mobile ${f.guest_mobile.split("").join(" ")}.`;
      return `Saari detail mil gayi! Summary: ${f.title || f.issue}, category ${f.category_name || "general"}, jagah ${loc}${lm}, time ${f.duration || "not specified"}.${contact} Submit karne ke liye 'Haan, submit karo' bolo.`;
    },
  },
};
