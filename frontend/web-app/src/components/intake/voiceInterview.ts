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
  if (!isLoggedIn) {
    base.push("guest_email", "guest_mobile");
  }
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
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const SPOKEN_DIGIT_WORDS: Record<string, string> = {
  zero: "0",
  oh: "0",
  o: "0",
  shunya: "0",
  sunya: "0",
  शून्य: "0",
  शुन्य: "0",
  जीरो: "0",
  one: "1",
  ek: "1",
  एक: "1",
  वन: "1",
  two: "2",
  do: "2",
  don: "2",
  दो: "2",
  दोन: "2",
  टू: "2",
  three: "3",
  teen: "3",
  tin: "3",
  तीन: "3",
  थ्री: "3",
  four: "4",
  char: "4",
  chaar: "4",
  चार: "4",
  फोर: "4",
  five: "5",
  paanch: "5",
  panch: "5",
  पाँच: "5",
  पांच: "5",
  पाच: "5",
  फाइव: "5",
  six: "6",
  chhe: "6",
  chha: "6",
  saha: "6",
  छह: "6",
  छे: "6",
  सहा: "6",
  सिक्स: "6",
  seven: "7",
  saat: "7",
  sat: "7",
  सात: "7",
  सेवन: "7",
  eight: "8",
  aath: "8",
  ath: "8",
  आठ: "8",
  एट: "8",
  nine: "9",
  nau: "9",
  nav: "9",
  नौ: "9",
  नऊ: "9",
  नाइन: "9",
};

function replaceDevanagariDigits(raw: string): string {
  return raw.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Convert mouth-spoken emails into clean valid emails:
 * "rahul dot sharma at gmail dot com" -> "rahul.sharma@gmail.com"
 * "अमित डॉट खान एट जीमेल डॉट कॉम" -> handled gracefully if Latin tokens spoken
 */
export function parseSpokenEmail(raw: string): string {
  let s = replaceDevanagariDigits(raw.trim().toLowerCase());
  // If already contains a valid email substring, extract it directly!
  const direct = s.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/);
  const directEmail = direct?.[0];
  if (directEmail && isValidEmail(directEmail)) return directEmail;

  s = s
    .replace(/\b(at the rate of|at the rate|at sign|add the rate)\b/g, "@")
    .replace(/एट\s*द\s*रेट(\s*ऑफ)?/g, "@")
    .replace(/(^|\s)(?:एट|ऐट)(?=\s|$)/g, "$1@")
    .replace(/\b(dot|point|period)\b/g, ".")
    .replace(/(डॉट|पॉइंट|दशमलव|डोट)/g, ".")
    .replace(/\b(underscore|under score)\b/g, "_")
    .replace(/(अंडरस्कोर|अंडर स्कोर)/g, "_")
    .replace(/\b(hyphen|dash|minus)\b/g, "-")
    .replace(/(हाइफन|डैश)/g, "-")
    .replace(/\b(plus)\b/g, "+")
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
    .replace(/(मेरा ईमेल|माझा ईमेल|ईमेल|है|आहे)/g, " ")
    // Replace standalone "at" only when surrounded by spaces (so words like "patel" stay intact)
    .replace(/\s+at\s+/g, "@")
    .replace(/\s+/g, "")
    .replace(/[;,!?]+$/g, "");

  // Fix common missing dot before TLD: "gmailcom" -> "gmail.com"
  s = s.replace(/@(gmail|yahoo|outlook|hotmail|icloud|protonmail|rediffmail)(com|in|co\.in|org|net)$/i, "@$1.$2");
  s = s.replace(/\.{2,}/g, ".");
  return s;
}

/**
 * Convert spoken phone digits in EN / HI / MR / Hinglish (incl. "double 9", "triple 0")
 * into a clean 10-digit Indian mobile string.
 */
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
      if (tok.length === 1 && repeatCount > 1) {
        digits += tok.repeat(repeatCount);
      } else {
        digits += tok;
      }
      repeatCount = 1;
      continue;
    }
    const mapped = SPOKEN_DIGIT_WORDS[tok];
    if (mapped) {
      digits += mapped.repeat(repeatCount);
      repeatCount = 1;
    } else {
      repeatCount = 1;
    }
  }

  // Fallback to plain digit strip if word parser missed attached digits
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
  const t = raw.trim().toLowerCase();
  return /^(?:skip|none|no|nothing|not\s+sure|don'?t\s+know|no\s+landmark|next|pass|nahi|nahin|nahi\s+pata|chhodo|aage\s+badho|koi\s+nahi|नहीं|नहीं\s+पता|छोड़ो|आगे\s+बढ़ो|स्किप|नाही|माहित\s+नाही|पुढे\s+जा)[!.?,\s]*$/i.test(
    t,
  );
}

export function detectRepeat(raw: string): boolean {
  const t = raw.trim().toLowerCase();
  if (t.split(/\s+/).length > 6) return false;
  return /^(?:please\s+)?(?:repeat(?:\s+(?:that|it|the\s+question|please))?|say\s+(?:that\s+)?again|pardon(?:\s+me)?|again\s+please|what\s+did\s+you\s+say|dobara(?:\s+bolo)?|phir\s+se\s+bolo|दोबारा(?:\s+बोलो)?|फिर\s+से\s+बोलो|पुन्हा\s+सांगा|परत\s+सांगा)[!.?,\s]*$/i.test(
    t,
  );
}

/** Detect check-in greetings ("hello", "हॅलो", "are you there?") so they never pollute complaint fields. */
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
  return /^(?:please\s+)?(?:start\s+over|restart(?:\s+(?:call|form))?|reset(?:\s+form)?|shuru\s+se(?:\s+shuru\s+karo)?|naye\s+sire\s+se|शुरू\s+से(?:\s+शुरू\s+करो)?|नए\s+सिरे\s+से|पुन्हा\s+सुरू\s+करा)[!.?,\s]*$/i.test(
    t,
  );
}

export function detectConfirmNo(raw: string): boolean {
  return /\b(?:no|don'?t|do\s+not|not\s+yet|wait|change|edit|wrong|nahi|nahin|mat|galat)\b|(?:नहीं|मत|गलत|बदलो|नाही|चूक|बदला)/i.test(
    raw,
  );
}

export function detectConfirmYes(raw: string): boolean {
  if (detectConfirmNo(raw)) return false;
  return /\b(?:yes|yeah|yep|yup|confirm|confirmed|submit|submit\s+it|file\s+it|go\s+ahead|correct|right|ok|okay|sure|haan|ha|han|ji\s+haan|theek\s+hai|sahi\s+hai|darj\s+karo|bhej\s+do|kar\s+do|ho|hoy)\b|(?:हाँ|हां|जी\s*हाँ|ठीक\s+है|सही\s+है|दर्ज\s+करो|सबमिट\s+करो|पुष्टि|हो|होय|बरोबर|नोंदवा|सबमिट\s+करा)/i.test(
    raw,
  );
}

export function detectEditField(raw: string): InterviewStepId | null {
  const low = raw.toLowerCase();
  if (/(?:email|ईमेल|मेल)/i.test(low)) return "guest_email";
  if (/(?:mobile|phone|number|मोबाइल|फ़ोन|फोन|नंबर)/i.test(low)) return "guest_mobile";
  if (/(?:landmark|निशानी|खूण|लँडमार्क|जवळ)/i.test(low)) return "landmark";
  if (/(?:duration|days?|since|kitne\s+din|दिन|दिवस|कधीपासून)/i.test(low)) return "duration";
  if (/(?:impact|risk|effect|danger|प्रभाव|नुकसान|धोका|खतरा)/i.test(low)) return "impact";
  if (/(?:location|area|ward|taluka|address|पता|इलाका|वार्ड|तालुका|प्रभाग|ठिकाण|भागात)/i.test(low))
    return "location";
  if (/(?:issue|problem|complaint|title|समस्या|शिकायत|तक्रार)/i.test(low)) return "issue";
  return null;
}

export interface VoiceCopyPack {
  liveTitle: string;
  liveIdleSub: string;
  startCallBtn: string;
  endCallBtn: string;
  pauseBtn: string;
  resumeBtn: string;
  interruptBtn: string;
  doneSpeakingBtn: string;
  restartBtn: string;
  newComplaintBtn: string;
  speakingState: string;
  listeningState: string;
  processingState: string;
  submittingState: string;
  pausedState: string;
  doneState: string;
  hearingLiveLabel: string;
  waitingVoiceHint: string;
  fallbackBanner: string;
  summaryHeading: string;
  editableHint: string;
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
  skippedLabel: string;
  questions: Record<InterviewStepId, string>;
  invalidEmail: (heard: string) => string;
  invalidMobile: (heard: string) => string;
  confirmReadout: (f: InterviewFields, isLoggedIn: boolean) => string;
  submittingSpoken: string;
  cancelledSpoken: string;
  editPrompt: string;
  editJumpSpoken: (label: string) => string;
  submittedBanner: string;
  submittedSpoken: (ref: string) => string;
  submitFailedSpoken: string;
  heardNothing: string;
  autoCapturedPrefix: (items: string[]) => string;
  editTipBadge: string;
  commandHint: string;
  viewTimelineBtn: string;
  confirmNowBtn: string;
  listeningAck: string;
  detailsBtnLabel: string;
  reviewCardHeading: string;
  reviewCardSub: string;
  contactCardHeading: string;
  contactCardSub: string;
  contactSaveBtn: string;
  contactSavedLabel: string;
  typeContactState: string;
  stepProgressLabel: (idx: number, total: number, label: string) => string;
}

export const VOICE_COPY: Record<VoiceLang, VoiceCopyPack> = {
  en: {
    liveTitle: "Live Voice Grievance Call",
    liveIdleSub:
      "Hands-free step-by-step call — JanMitra asks each question aloud, listens live, fills every detail, and submits only after you confirm.",
    startCallBtn: "Start Live Voice Call",
    endCallBtn: "End Call",
    pauseBtn: "Pause",
    resumeBtn: "Resume",
    interruptBtn: "Interrupt & Speak",
    doneSpeakingBtn: "Done Speaking",
    restartBtn: "Restart",
    newComplaintBtn: "File Another by Voice",
    speakingState: "JanMitra AI is speaking…",
    listeningState: "Listening… speak now",
    processingState: "Saving your answer…",
    submittingState: "Submitting your grievance…",
    pausedState: "Call paused — tap Resume to continue",
    doneState: "Grievance submitted by voice!",
    hearingLiveLabel: "Hearing live:",
    waitingVoiceHint: "Speak clearly — stops automatically after a short pause.",
    fallbackBanner:
      "Live browser speech recognition isn't available here. Using recorded voice + backend transcription — tap Stop when you finish speaking.",
    summaryHeading: "Live Grievance Details (auto-filled by voice)",
    editableHint: "You can also click any box below to fix spelling by keyboard.",
    stepLabels: {
      issue: "Problem",
      location: "Area / Taluka",
      landmark: "Landmark",
      duration: "Duration",
      impact: "Impact",
      guest_email: "Email",
      guest_mobile: "Mobile",
      confirm: "Confirm",
    },
    fieldLabels: {
      issue: "Problem / Issue",
      category: "Category (AI)",
      urgency: "Urgency",
      location: "Area / Ward / Taluka",
      landmark: "Nearby Landmark",
      duration: "Since When",
      impact: "Impact / Risk",
      email: "Email (for receipt)",
      mobile: "10-digit Mobile",
    },
    skippedLabel: "Skipped",
    questions: {
      issue:
        "Hi! Let's file your complaint step by step. First, what is your problem?",
      location: "Got it. Which taluka, ward, colony, or area is this problem in?",
      landmark:
        "Is there any nearby landmark like a school, temple, bus stand, or chowk? You can also say skip.",
      duration: "Since how many days or hours has this problem been happening?",
      impact:
        "How is this affecting people, or is there any safety risk? Say skip if you want.",
      guest_email:
        "Please type your email address and 10-digit mobile number in the box below so your receipt is sent accurately without spelling mistakes.",
      guest_mobile:
        "Please type your 10-digit Indian mobile number in the box below so we save it accurately.",
      confirm: "Please review your details and say yes submit to file.",
    },
    invalidEmail: (heard) =>
      `${heard ? `"${heard}"` : "That"} does not look like a valid email address. Please type your email carefully in the box below.`,
    invalidMobile: (heard) =>
      `${heard ? `"${heard}"` : "That"} is not a valid 10-digit Indian mobile number. Please type all 10 digits in the box below.`,
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "not specified";
      const lm = f.landmark ? ` near ${f.landmark}` : "";
      const dur = f.duration || "not specified";
      const contact = isLoggedIn
        ? ""
        : ` Receipt email ${f.guest_email}, mobile ${f.guest_mobile.split("").join(" ")}.`;
      return `Great, I have all your details! Summary: ${f.title || f.issue}, category ${f.category_name || "general"}, at ${loc}${lm}, happening for ${dur}.${contact} Do you confirm that this information is accurate, directly about this civic issue, and you understand false filing has consequences? Say yes, submit to register your grievance, or say change followed by the field name.`;
    },
    submittingSpoken: "Thank you for confirming. Submitting your grievance now.",
    cancelledSpoken: "Okay, I stopped without submitting. Your answers are still safe above.",
    editPrompt:
      "Sure! Which detail would you like to change? Say email, mobile, location, landmark, duration, or problem.",
    editJumpSpoken: (label) => `Okay, let us update your ${label}.`,
    submittedBanner: "Grievance Registered by Voice!",
    submittedSpoken: (ref) =>
      `Done! Your complaint is officially registered. Your unique Grievance ID is ${ref}. Thank you for using JanMitra.`,
    submitFailedSpoken:
      "Sorry, submission could not complete right now. Your details are saved above — please say yes to retry or tap Submit.",
    heardNothing: "I could not hear anything clearly. Please speak again.",
    autoCapturedPrefix: (items) => `Great, I also noted your ${items.join(" and ")}.`,
    editTipBadge: "Say 'skip', 'repeat', or 'cancel' anytime",
    commandHint: "Voice commands: say skip • repeat • change email • cancel",
    viewTimelineBtn: "Open Full Timeline →",
    confirmNowBtn: "Yes, Confirm & Submit Now",
    listeningAck: "Yes, I am listening!",
    detailsBtnLabel: "Details",
    reviewCardHeading: "Review & Submit Your Grievance",
    reviewCardSub: "All details gathered from our call — edit any box if needed, or say 'Yes, submit'.",
    contactCardHeading: "Type Your Email & Mobile Number",
    contactCardSub: "Typing avoids spelling mistakes so your official receipt reaches you accurately.",
    contactSaveBtn: "Save & Continue →",
    contactSavedLabel: "Contact details saved",
    typeContactState: "Please type your email & mobile below",
    stepProgressLabel: (idx, total, label) => `Step ${idx}/${total} · ${label}`,
  },
  hi: {
    liveTitle: "लाइव वॉइस शिकायत कॉल",
    liveIdleSub:
      "हाथ लगाए बिना एक-एक सवाल का जवाब बोलें — जनमित्र हर सवाल आवाज़ में पूछेगा, आपकी हर बात फॉर्म में भरेगा और 'हाँ, सबमिट करो' कहते ही शिकायत दर्ज कर देगा।",
    startCallBtn: "लाइव वॉइस कॉल शुरू करें",
    endCallBtn: "कॉल समाप्त करें",
    pauseBtn: "रोकें",
    resumeBtn: "जारी रखें",
    interruptBtn: "बीच में बोलें",
    doneSpeakingBtn: "बोलना पूरा हुआ",
    restartBtn: "नए सिरे से",
    newComplaintBtn: "नई शिकायत बोलकर दर्ज करें",
    speakingState: "जनमित्र AI बोल रहा है…",
    listeningState: "सुन रहा हूँ… अब बोलिए",
    processingState: "आपका जवाब सेव हो रहा है…",
    submittingState: "आपकी शिकायत दर्ज की जा रही है…",
    pausedState: "कॉल रुकी हुई है — जारी रखने के लिए दबाएँ",
    doneState: "वॉइस से शिकायत दर्ज हो गई!",
    hearingLiveLabel: "लाइव सुनाई दे रहा है:",
    waitingVoiceHint: "साफ़ बोलिए — थोड़ा रुकते ही अपने आप आगे बढ़ जाएगा।",
    fallbackBanner:
      "इस ब्राउज़र में लाइव स्पीच पहचान उपलब्ध नहीं है। रिकॉर्डिंग + ट्रांसक्रिप्शन मोड चालू है — बोलने के बाद रोकें दबाएँ।",
    summaryHeading: "लाइव शिकायत विवरण (आवाज़ से अपने आप भरा गया)",
    editableHint: "स्पेलिंग सुधारने के लिए आप किसी भी बॉक्स पर क्लिक करके लिख सकते हैं।",
    stepLabels: {
      issue: "समस्या",
      location: "इलाका / तालुका",
      landmark: "निशानी",
      duration: "कितने दिन",
      impact: "प्रभाव",
      guest_email: "ईमेल",
      guest_mobile: "मोबाइल",
      confirm: "पुष्टि",
    },
    fieldLabels: {
      issue: "मुख्य समस्या",
      category: "श्रेणी (AI)",
      urgency: "तात्कालिकता",
      location: "इलाका / वार्ड / तालुका",
      landmark: "पास की निशानी",
      duration: "कब से है",
      impact: "प्रभाव / खतरा",
      email: "ईमेल (रसीद के लिए)",
      mobile: "10 अंकों का मोबाइल",
    },
    skippedLabel: "छोड़ा गया",
    questions: {
      issue:
        "नमस्ते! हम एक-एक करके आपकी शिकायत दर्ज करेंगे। सबसे पहले बताइए, आपकी क्या समस्या है?",
      location: "समझ गया। यह समस्या किस तालुका, वार्ड, कॉलोनी या इलाके में है?",
      landmark:
        "क्या पास में कोई पहचान की जगह है, जैसे स्कूल, मंदिर, बस स्टैंड या चौक? न हो तो 'स्किप' बोलें।",
      duration: "यह समस्या कितने दिनों या घंटों से चल रही है?",
      impact:
        "इससे लोगों को क्या परेशानी हो रही है या कोई खतरा है? न बताना हो तो 'स्किप' बोलें।",
      guest_email:
        "रसीद सही से भेजने के लिए कृपया अपना ईमेल और 10 अंकों का मोबाइल नंबर नीचे बॉक्स में टाइप करें।",
      guest_mobile: "कृपया अपना 10 अंकों का मोबाइल नंबर नीचे बॉक्स में टाइप करें ताकि कोई गलती न हो।",
      confirm: "कृपया सारा विवरण सुनकर 'हाँ, सबमिट करो' बोलें।",
    },
    invalidEmail: (heard) =>
      `${heard ? `"${heard}"` : "यह"} सही ईमेल नहीं लग रहा। कृपया नीचे बॉक्स में अपना ईमेल सही से टाइप करें।`,
    invalidMobile: (heard) =>
      `${heard ? `"${heard}"` : "यह"} सही 10 अंकों का मोबाइल नंबर नहीं है। कृपया सभी 10 अंक नीचे बॉक्स में टाइप करें।`,
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "उल्लेखित नहीं";
      const lm = f.landmark ? `, ${f.landmark} के पास` : "";
      const dur = f.duration || "उल्लेखित नहीं";
      const contact = isLoggedIn
        ? ""
        : ` ईमेल ${f.guest_email}, मोबाइल ${f.guest_mobile.split("").join(" ")}।`;
      return `बहुत अच्छा, पूरी जानकारी मिल गई! सारांश: ${f.title || f.issue}, श्रेणी ${f.category_name || "सामान्य"}, स्थान ${loc}${lm}, समय ${dur}।${contact} क्या आप पुष्टि करते हैं कि यह जानकारी सही है, इसी समस्या से जुड़ी है और गलत शिकायत के परिणाम आप समझते हैं? दर्ज करने के लिए 'हाँ, सबमिट करो' बोलें, या बदलने के लिए 'ईमेल बदलो' जैसा बोलें।`;
    },
    submittingSpoken: "पुष्टि के लिए धन्यवाद। आपकी शिकायत अभी दर्ज की जा रही है।",
    cancelledSpoken: "ठीक है, मैंने सबमिट नहीं किया। आपकी जानकारी ऊपर सुरक्षित है।",
    editPrompt:
      "बिल्कुल! कौन सी जानकारी बदलनी है? बोलें ईमेल, मोबाइल, स्थान, निशानी, दिन या समस्या।",
    editJumpSpoken: (label) => `ठीक है, अब ${label} दोबारा बताइए।`,
    submittedBanner: "आवाज़ से शिकायत सफलतापूर्वक दर्ज!",
    submittedSpoken: (ref) =>
      `हो गया! आपकी शिकायत दर्ज हो गई है। आपकी यूनिक शिकायत आईडी है ${ref}। जनमित्र का उपयोग करने के लिए धन्यवाद।`,
    submitFailedSpoken:
      "माफ़ कीजिए, अभी सबमिट नहीं हो पाया। जानकारी ऊपर सुरक्षित है — दोबारा कोशिश के लिए 'हाँ' बोलें या बटन दबाएँ।",
    heardNothing: "मुझे आवाज़ साफ़ नहीं सुनाई दी। कृपया दोबारा बोलिए।",
    autoCapturedPrefix: (items) => `बढ़िया, मैंने ${items.join(" और ")} भी नोट कर लिया है।`,
    editTipBadge: "कभी भी 'स्किप', 'दोबारा' या 'बंद करो' बोलें",
    commandHint: "वॉइस कमांड: स्किप • दोबारा • ईमेल बदलो • बंद करो",
    viewTimelineBtn: "पूरी टाइमलाइन खोलें →",
    confirmNowBtn: "हाँ, पुष्टि करें और दर्ज करें",
    listeningAck: "जी हाँ, मैं सुन रहा हूँ!",
    detailsBtnLabel: "विवरण",
    reviewCardHeading: "शिकायत विवरण जाँचें और दर्ज करें",
    reviewCardSub: "कॉल से मिली सारी जानकारी यहाँ है — ज़रूरत हो तो बदलें, या 'हाँ, सबमिट करो' बोलें।",
    contactCardHeading: "अपना ईमेल और मोबाइल नंबर टाइप करें",
    contactCardSub: "टाइप करने से स्पेलिंग की गलती नहीं होती और आपकी रसीद सही जगह पहुँचती है।",
    contactSaveBtn: "सेव करें और आगे बढ़ें →",
    contactSavedLabel: "संपर्क जानकारी सेव हुई",
    typeContactState: "कृपया नीचे ईमेल और मोबाइल टाइप करें",
    stepProgressLabel: (idx, total, label) => `चरण ${idx}/${total} · ${label}`,
  },
  mr: {
    liveTitle: "लाइव्ह व्हॉइस तक्रार कॉल",
    liveIdleSub:
      "हात न लावता एक-एक प्रश्नाचे उत्तर बोला — जनमित्र प्रत्येक प्रश्न आवाजात विचारेल, तुमचा फॉर्म भरेल आणि 'हो, नोंदवा' म्हणताच तक्रार नोंदवेल.",
    startCallBtn: "लाइव्ह व्हॉइस कॉल सुरू करा",
    endCallBtn: "कॉल बंद करा",
    pauseBtn: "थांबवा",
    resumeBtn: "पुढे चालू ठेवा",
    interruptBtn: "मध्ये बोला",
    doneSpeakingBtn: "बोलून झाले",
    restartBtn: "पुन्हा सुरू करा",
    newComplaintBtn: "नवीन तक्रार बोलून नोंदवा",
    speakingState: "जनमित्र AI बोलत आहे…",
    listeningState: "ऐकत आहे… आता बोला",
    processingState: "तुमचे उत्तर जतन होत आहे…",
    submittingState: "तुमची तक्रार नोंदवली जात आहे…",
    pausedState: "कॉल थांबली आहे — पुढे जाण्यासाठी दाबा",
    doneState: "व्हॉइसद्वारे तक्रार नोंदवली गेली!",
    hearingLiveLabel: "लाइव्ह ऐकू येत आहे:",
    waitingVoiceHint: "स्पष्ट बोला — थोडे थांबताच पुढे जाईल.",
    fallbackBanner:
      "या ब्राउझरमध्ये लाइव्ह स्पीच ओळख उपलब्ध नाही. रेकॉर्डिंग मोड सुरू आहे — बोलून झाल्यावर थांबवा दाबा.",
    summaryHeading: "लाइव्ह तक्रार तपशील (आवाजाने भरलेला)",
    editableHint: "स्पेलिंग दुरुस्त करण्यासाठी कोणत्याही बॉक्समध्ये क्लिक करून लिहा.",
    stepLabels: {
      issue: "समस्या",
      location: "भाग / तालुका",
      landmark: "खूण",
      duration: "कधीपासून",
      impact: "परिणाम",
      guest_email: "ईमेल",
      guest_mobile: "मोबाइल",
      confirm: "खात्री",
    },
    fieldLabels: {
      issue: "मुख्य समस्या",
      category: "प्रकार (AI)",
      urgency: "तातडी",
      location: "भाग / प्रभाग / तालुका",
      landmark: "जवळची खूण",
      duration: "किती दिवसांपासून",
      impact: "परिणाम / धोका",
      email: "ईमेल (पावतीसाठी)",
      mobile: "10 अंकी मोबाइल",
    },
    skippedLabel: "वगळले",
    questions: {
      issue:
        "नमस्कार! आपण एक-एक करून तुमची तक्रार नोंदवूया. पहिले सांगा, तुमची तक्रार काय आहे?",
      location: "समजले. ही समस्या कोणत्या तालुक्यात, प्रभागात किंवा भागात आहे?",
      landmark:
        "जवळ एखादी ओळखीची जागा आहे का, जसे शाळा, मंदिर, बस स्टँड किंवा चौक? नसेल तर 'स्किप' बोला.",
      duration: "ही समस्या किती दिवसांपासून किंवा तासांपासून सुरू आहे?",
      impact:
        "यामुळे लोकांना कोणता त्रास होतोय किंवा काही धोका आहे का? नसेल तर 'स्किप' बोला.",
      guest_email:
        "पावती अचूक मिळण्यासाठी कृपया तुमचा ईमेल आणि 10 अंकी मोबाइल नंबर खाली बॉक्समध्ये टाइप करा.",
      guest_mobile: "कृपया तुमचा 10 अंकी मोबाइल नंबर खाली बॉक्समध्ये टाइप करा म्हणजे कोणतीही चूक होणार नाही.",
      confirm: "कृपया सर्व तपशील ऐकून 'हो, नोंदवा' बोला.",
    },
    invalidEmail: (heard) =>
      `${heard ? `"${heard}"` : "हा"} योग्य ईमेल नाही. कृपया खाली बॉक्समध्ये ईमेल अचूक टाइप करा.`,
    invalidMobile: (heard) =>
      `${heard ? `"${heard}"` : "हा"} योग्य 10 अंकी मोबाइल नंबर नाही. कृपया सर्व 10 अंक खाली टाइप करा.`,
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "उल्लेख नाही";
      const lm = f.landmark ? `, ${f.landmark} जवळ` : "";
      const dur = f.duration || "उल्लेख नाही";
      const contact = isLoggedIn
        ? ""
        : ` ईमेल ${f.guest_email}, मोबाइल ${f.guest_mobile.split("").join(" ")}.`;
      return `छान, सर्व माहिती मिळाली! सारांश: ${f.title || f.issue}, प्रकार ${f.category_name || "सामान्य"}, ठिकाण ${loc}${lm}, कालावधी ${dur}.${contact} ही माहिती अचूक आहे, या समस्येशी संबंधित आहे आणि खोटी तक्रार केल्याचे परिणाम तुम्हाला माहीत आहेत का? नोंदवण्यासाठी 'हो, नोंदवा' बोला किंवा बदलण्यासाठी 'ईमेल बदला' असे बोला.`;
    },
    submittingSpoken: "खात्री केल्याबद्दल धन्यवाद. तुमची तक्रार आता नोंदवली जात आहे.",
    cancelledSpoken: "ठीक आहे, मी तक्रार नोंदवली नाही. तुमची माहिती वर सुरक्षित आहे.",
    editPrompt:
      "नक्की! कोणती माहिती बदलायची आहे? ईमेल, मोबाइल, ठिकाण, खूण, कालावधी किंवा समस्या बोला.",
    editJumpSpoken: (label) => `ठीक आहे, आता ${label} पुन्हा सांगा.`,
    submittedBanner: "आवाजाद्वारे तक्रार यशस्वीरित्या नोंदवली!",
    submittedSpoken: (ref) =>
      `झाले! तुमची तक्रार नोंदवली गेली आहे. तुमचा युनिक तक्रार आयडी आहे ${ref}. जनमित्र वापरल्याबद्दल धन्यवाद.`,
    submitFailedSpoken:
      "क्षमस्व, सध्या नोंदणी पूर्ण झाली नाही. माहिती वर सुरक्षित आहे — पुन्हा प्रयत्न करण्यासाठी 'हो' बोला.",
    heardNothing: "मला स्पष्ट ऐकू आले नाही. कृपया पुन्हा बोला.",
    autoCapturedPrefix: (items) => `छान, मी ${items.join(" आणि ")} सुद्धा नोंदवून घेतले आहे.`,
    editTipBadge: "कधीही 'स्किप', 'पुन्हा सांगा' किंवा 'थांबा' बोला",
    commandHint: "व्हॉइस कमांड: स्किप • पुन्हा सांगा • ईमेल बदला • थांबा",
    viewTimelineBtn: "संपूर्ण टाइमलाइन पहा →",
    confirmNowBtn: "हो, खात्री करा व नोंदवा",
    listeningAck: "होय, मी ऐकत आहे!",
    detailsBtnLabel: "तपशील",
    reviewCardHeading: "तक्रार तपशील तपासा आणि नोंदवा",
    reviewCardSub: "कॉलवरून मिळालेली सर्व माहिती खाली आहे — गरज असल्यास दुरुस्त करा किंवा 'हो, नोंदवा' बोला.",
    contactCardHeading: "तुमचा ईमेल व मोबाइल नंबर टाइप करा",
    contactCardSub: "टाइप केल्यामुळे स्पेलिंगची चूक होत नाही आणि तुमची पावती अचूक पोहोचते.",
    contactSaveBtn: "जतन करा आणि पुढे जा →",
    contactSavedLabel: "संपर्क माहिती जतन झाली",
    typeContactState: "कृपया खाली ईमेल आणि मोबाइल टाइप करा",
    stepProgressLabel: (idx, total, label) => `टप्पा ${idx}/${total} · ${label}`,
  },
  hinglish: {
    liveTitle: "Live Voice Grievance Call",
    liveIdleSub:
      "Bina haath lagaye ek-ek sawaal ka jawaab bolo — JanMitra har sawaal aawaz mein poochega, saari detail live bharega, aur 'Haan, submit karo' kehte hi complaint darj kar dega.",
    startCallBtn: "Live Voice Call Shuru Karo",
    endCallBtn: "Call Band Karo",
    pauseBtn: "Pause",
    resumeBtn: "Resume",
    interruptBtn: "Beech Mein Bolo",
    doneSpeakingBtn: "Bol Chuka / Done",
    restartBtn: "Phir Se Shuru",
    newComplaintBtn: "Nayi Complaint Bolo",
    speakingState: "JanMitra AI bol raha hai…",
    listeningState: "Sun raha hoon… ab bolo",
    processingState: "Aapka jawaab save ho raha hai…",
    submittingState: "Aapki complaint submit ho rahi hai…",
    pausedState: "Call pause hai — aage badhne ke liye Resume dabao",
    doneState: "Voice se complaint submit ho gayi!",
    hearingLiveLabel: "Live sunai de raha hai:",
    waitingVoiceHint: "Saaf bolo — rukte hi apne aap next question aa jayega.",
    fallbackBanner:
      "Is browser mein live speech recognition nahi hai. Recording + transcription mode chalu hai — bolne ke baad Stop dabao.",
    summaryHeading: "Live Complaint Details (aawaz se auto-fill)",
    editableHint: "Spelling fix karni ho to kisi bhi box mein click karke type kar sakte ho.",
    stepLabels: {
      issue: "Problem",
      location: "Area / Taluka",
      landmark: "Landmark",
      duration: "Kitne Din",
      impact: "Impact",
      guest_email: "Email",
      guest_mobile: "Mobile",
      confirm: "Confirm",
    },
    fieldLabels: {
      issue: "Main Problem",
      category: "Category (AI)",
      urgency: "Urgency",
      location: "Area / Ward / Taluka",
      landmark: "Paas Ki Jagah",
      duration: "Kab Se Hai",
      impact: "Impact / Risk",
      email: "Email (receipt ke liye)",
      mobile: "10-digit Mobile",
    },
    skippedLabel: "Skipped",
    questions: {
      issue:
        "Namaste! Main JanMitra hoon. Hum ek-ek karke aapki complaint file karenge. Pehle batao, aapka kya problem hai?",
      location: "Samajh gaya! Yeh problem kis taluka, ward, colony ya area mein hai?",
      landmark:
        "Paas mein koi landmark hai jaise school, mandir, bus stand ya chowk? Na ho to 'skip' bolo.",
      duration: "Yeh problem kitne din ya kitne ghante se ho raha hai?",
      impact:
        "Isse logon ko kya dikkat aa rahi hai ya koi safety risk hai? Chahein to 'skip' bolo.",
      guest_email:
        "Receipt sahi se bhejne ke liye apna email aur 10-digit mobile number niche box mein type kar dijiye.",
      guest_mobile: "Apna 10-digit Indian mobile number niche box mein type kar dijiye taaki koi galti na ho.",
      confirm: "Saari detail check karke 'Haan, submit karo' bolo.",
    },
    invalidEmail: (heard) =>
      `${heard ? `"${heard}"` : "Yeh"} valid email nahi lag raha. Apna email niche box mein sahi se type karo.`,
    invalidMobile: (heard) =>
      `${heard ? `"${heard}"` : "Yeh"} valid 10-digit Indian mobile number nahi hai. Saare 10 digits niche type karo.`,
    confirmReadout: (f, isLoggedIn) => {
      const loc = [f.address, f.taluka_name].filter(Boolean).join(", ") || "not specified";
      const lm = f.landmark ? `, ${f.landmark} ke paas` : "";
      const dur = f.duration || "not specified";
      const contact = isLoggedIn
        ? ""
        : ` Email ${f.guest_email}, mobile ${f.guest_mobile.split("").join(" ")}.`;
      return `Badhiya, saari detail mil gayi! Summary: ${f.title || f.issue}, category ${f.category_name || "general"}, jagah ${loc}${lm}, time ${dur}.${contact} Kya aap confirm karte ho ki yeh detail bilkul sahi hai, isi problem se judi hai, aur galat complaint ka legal risk aapko pata hai? Submit karne ke liye 'Haan, submit karo' bolo, ya edit karne ke liye 'change email' jaisa bolo.`;
    },
    submittingSpoken: "Confirm karne ke liye thanks. Aapki complaint abhi submit ho rahi hai.",
    cancelledSpoken: "Theek hai, maine submit nahi kiya. Aapki details upar safe hain.",
    editPrompt:
      "Zaroor! Kaunsi detail change karni hai? Bolo email, mobile, location, landmark, duration ya problem.",
    editJumpSpoken: (label) => `Theek hai, ab apna ${label} phir se batao.`,
    submittedBanner: "Voice Se Complaint Register Ho Gayi!",
    submittedSpoken: (ref) =>
      `Ho gaya! Aapki complaint register ho gayi hai. Aapka Grievance ID hai ${ref}. JanMitra use karne ke liye thank you!`,
    submitFailedSpoken:
      "Sorry, abhi submit nahi ho paya. Saari detail upar safe hai — retry karne ke liye 'haan' bolo ya button dabao.",
    heardNothing: "Mujhe kuch saaf sunai nahi diya. Ek baar phir se bolo.",
    autoCapturedPrefix: (items) => `Badhiya, maine ${items.join(" aur ")} bhi note kar liya hai.`,
    editTipBadge: "Kabhi bhi 'skip', 'repeat' ya 'cancel' bolo",
    commandHint: "Voice commands: skip • repeat • change email • cancel",
    viewTimelineBtn: "Puri Timeline Dekho →",
    confirmNowBtn: "Haan, Confirm & Submit Karo",
    listeningAck: "Haan ji, main sun raha hoon!",
    detailsBtnLabel: "Details",
    reviewCardHeading: "Complaint Details Check Karke Submit Karo",
    reviewCardSub: "Call se mili saari detail yahan hai — zaroorat ho to edit karo ya 'Haan, submit karo' bolo.",
    contactCardHeading: "Apna Email & Mobile Number Type Karo",
    contactCardSub: "Type karne se spelling ki galti nahi hoti aur receipt sahi pahunchti hai.",
    contactSaveBtn: "Save & Continue →",
    contactSavedLabel: "Contact details save ho gayi",
    typeContactState: "Please niche email & mobile type karo",
    stepProgressLabel: (idx, total, label) => `Step ${idx}/${total} · ${label}`,
  },
};
