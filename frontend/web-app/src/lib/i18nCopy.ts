import type { LocaleCode, PolicyKey } from "@janmitra/shared";

export const COMMON_COPY: Record<
  LocaleCode,
  {
    backToHome: string;
    lastUpdated: string;
    appliesBoth: string;
    policyNavLabels: Record<PolicyKey, string>;
  }
> = {
  en: {
    backToHome: "Back to Home",
    lastUpdated: "Last Updated",
    appliesBoth: "Applies to JanMitra Web Portal & Mobile App",
    policyNavLabels: {
      privacy: "Privacy",
      terms: "Terms",
      security: "Security",
      cookies: "Cookies",
      rti: "RTI",
      accessibility: "Accessibility",
      help: "Help",
    },
  },
  hi: {
    backToHome: "मुख्य पृष्ठ पर वापस",
    lastUpdated: "अंतिम अद्यतन",
    appliesBoth: "जनमित्र वेब पोर्टल और मोबाइल ऐप दोनों पर लागू",
    policyNavLabels: {
      privacy: "गोपनीयता",
      terms: "नियम",
      security: "सुरक्षा",
      cookies: "कुकीज़",
      rti: "आरटीआई",
      accessibility: "सुगम्यता",
      help: "सहायता",
    },
  },
  mr: {
    backToHome: "मुख्य पृष्ठावर परत",
    lastUpdated: "शेवटचे अद्यतन",
    appliesBoth: "जनमित्र वेब पोर्टल आणि मोबाइल अ‍ॅप दोन्हीवर लागू",
    policyNavLabels: {
      privacy: "गोपनीयता",
      terms: "अटी",
      security: "सुरक्षा",
      cookies: "कुकीज",
      rti: "माहितीचा अधिकार",
      accessibility: "सुगम्यता",
      help: "मदत",
    },
  },
};

export const TRACK_COPY: Record<
  LocaleCode,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    idLabel: string;
    placeholder: string;
    cta: string;
    invalidId: string;
    notFound: string;
    department: string;
    category: string;
    slaDate: string;
    timeline: string;
  }
> = {
  en: {
    eyebrow: "Public Tracking",
    title: "Track Your Grievance by ID",
    subtitle:
      "Enter your unique Grievance ID to check public-safe progress and official SLA deadline. No login, no OTP, and no mobile-number lookup.",
    idLabel: "Grievance ID",
    placeholder: "e.g. GRV-2026-A1B2C3D4",
    cta: "Track Status",
    invalidId: "Enter a valid Grievance ID (e.g. GRV-2026-A1B2C3D4).",
    notFound: "No grievance found for that Grievance ID.",
    department: "Department",
    category: "Category",
    slaDate: "Official SLA Date",
    timeline: "Public Status Timeline",
  },
  hi: {
    eyebrow: "सार्वजनिक ट्रैकिंग",
    title: "अपनी शिकायत की स्थिति ID से देखें",
    subtitle:
      "अपनी यूनिक Grievance ID दर्ज करके सार्वजनिक स्थिति और SLA समयसीमा देखें। बिना लॉगिन, बिना OTP और बिना मोबाइल नंबर के।",
    idLabel: "शिकायत आईडी",
    placeholder: "जैसे GRV-2026-A1B2C3D4",
    cta: "स्थिति देखें",
    invalidId: "कृपया सही Grievance ID दर्ज करें (जैसे GRV-2026-A1B2C3D4)।",
    notFound: "इस Grievance ID के लिए कोई शिकायत नहीं मिली।",
    department: "विभाग",
    category: "श्रेणी",
    slaDate: "आधिकारिक SLA तिथि",
    timeline: "सार्वजनिक स्थिति समयरेखा",
  },
  mr: {
    eyebrow: "सार्वजनिक ट्रॅकिंग",
    title: "तुमच्या तक्रारीची स्थिती ID ने तपासा",
    subtitle:
      "तुमचा युनिक Grievance ID टाकून सार्वजनिक प्रगती आणि SLA तारीख पहा. लॉगिन नाही, OTP नाही आणि मोबाइल नंबरची गरज नाही.",
    idLabel: "तक्रार आयडी",
    placeholder: "उदा. GRV-2026-A1B2C3D4",
    cta: "स्थिती तपासा",
    invalidId: "कृपया वैध Grievance ID टाका (उदा. GRV-2026-A1B2C3D4).",
    notFound: "या Grievance ID साठी कोणतीही तक्रार सापडली नाही.",
    department: "विभाग",
    category: "प्रवर्ग",
    slaDate: "अधिकृत SLA तारीख",
    timeline: "सार्वजनिक स्थिती टाइमलाइन",
  },
};

export const UPLOADER_COPY: Record<
  LocaleCode,
  {
    heading: string;
    images: string;
    videos: string;
    pdfs: string;
    dropTitle: string;
    dropDesc: string;
    chooseFiles: string;
    uploading: string;
    badgeClean: string;
    badgePending: string;
    badgeRejected: string;
  }
> = {
  en: {
    heading: "Evidence Attachments (Optional)",
    images: "Images",
    videos: "Videos",
    pdfs: "PDFs",
    dropTitle: "Attach photos, MP4 videos, or PDFs — no login required",
    dropDesc: "Allowed: JPG/PNG (max 10) · MP4 (max 3) · PDF (max 3). Server-side malware scanned.",
    chooseFiles: "Choose Files",
    uploading: "Uploading & Scanning…",
    badgeClean: "VERIFIED CLEAN",
    badgePending: "UPLOADED · PENDING SCAN",
    badgeRejected: "QUARANTINED",
  },
  hi: {
    heading: "साक्ष्य फ़ाइलें (वैकल्पिक)",
    images: "फ़ोटो",
    videos: "वीडियो",
    pdfs: "PDF",
    dropTitle: "फ़ोटो, MP4 वीडियो या PDF जोड़ें — बिना लॉगिन के",
    dropDesc: "अनुमत: JPG/PNG (अधिकतम 10) · MP4 (अधिकतम 3) · PDF (अधिकतम 3)। सर्वर सुरक्षा जांच।",
    chooseFiles: "फ़ाइलें चुनें",
    uploading: "अपलोड व जांच हो रही है…",
    badgeClean: "जांच में सुरक्षित",
    badgePending: "अपलोड · जांच लंबित",
    badgeRejected: "अस्वीकृत / अलग रखा गया",
  },
  mr: {
    heading: "पुरावे संलग्न करा (ऐच्छिक)",
    images: "फोटो",
    videos: "व्हिडिओ",
    pdfs: "PDF",
    dropTitle: "फोटो, MP4 व्हिडिओ किंवा PDF जोडा — लॉगिन आवश्यक नाही",
    dropDesc: "परवानगी: JPG/PNG (कमाल 10) · MP4 (कमाल 3) · PDF (कमाल 3). सर्व्हर सुरक्षा तपासणी.",
    chooseFiles: "फायली निवडा",
    uploading: "अपलोड आणि तपासणी सुरू आहे…",
    badgeClean: "तपासणीत सुरक्षित",
    badgePending: "अपलोड · तपासणी बाकी",
    badgeRejected: "क्वारंटाइन केले",
  },
};

export const INTAKE_COPY: Record<
  LocaleCode,
  {
    eyebrowGuest: string;
    eyebrowCitizen: string;
    titleFiling: string;
    titleReceipt: string;
    subtitle: string;
    steps: [string, string, string, string, string];
    noSlaYet: string;
    step1Title: string;
    step1Badge: string;
    step1Desc: string;
    mobileLabel: string;
    emailLabel: string;
    haveAccount: string;
    toStep2: string;
    step2Title: string;
    issueTitleLabel: string;
    issueTitlePlaceholder: string;
    descLabel: string;
    descPlaceholder: string;
    categoryLabel: string;
    talukaLabel: string;
    addressPlaceholder: string;
    landmarkPlaceholder: string;
    back: string;
    reviewDraft: string;
    step3Title: string;
    aiAdvisoryLabel: string;
    applySuggestion: string;
    editableSummary: string;
    optionalFollowUp: string;
    editDetails: string;
    toStep4: string;
    step4Title: string;
    step4Desc: string;
    decl1: string;
    decl2: string;
    decl3: string;
    submitOfficial: string;
    confirmed: string;
    slaTarget: string;
    department: string;
    category: string;
    status: string;
    evidenceAttached: string;
    printReceipt: string;
    returnHome: string;
  }
> = {
  en: {
    eyebrowGuest: "Submit Without Login (Guest)",
    eyebrowCitizen: "File a Grievance",
    titleFiling: "File Your Public Grievance",
    titleReceipt: "Official Submission Receipt",
    subtitle:
      "Attach up to 10 photos, 3 MP4 videos, and 3 PDFs with zero login blockage. Review every detail before confirming.",
    steps: ["Contact", "Issue & Proof", "Review", "Declare", "Receipt"],
    noSlaYet: "No Grievance ID or SLA timer has started yet.",
    step1Title: "Step 1 — Contact for Your Receipt",
    step1Badge: "No login · No OTP required",
    step1Desc:
      "Enter your mobile number and email address to receive your Grievance ID receipt. Full media evidence uploads (10 photos, 3 videos, 3 PDFs) are enabled in the next step with zero login blockage.",
    mobileLabel: "Mobile Number (10 digits)",
    emailLabel: "Email Address (for receipt)",
    haveAccount: "Have an account? Sign in instead",
    toStep2: "Continue to Issue & Evidence",
    step2Title: "Step 2 — Issue, Location & Evidence",
    issueTitleLabel: "Issue Title",
    issueTitlePlaceholder: "e.g. No drinking water supply for 3 days",
    descLabel: "Detailed Description",
    descPlaceholder: "Describe what happened, where, and since when…",
    categoryLabel: "Category",
    talukaLabel: "Taluka (Maharashtra · Nanded)",
    addressPlaceholder: "Street / Ward / Locality",
    landmarkPlaceholder: "Nearby landmark",
    back: "Back",
    reviewDraft: "Review Draft",
    step3Title: "Step 3 — Review Your Summary",
    aiAdvisoryLabel: "AI Recommended Category (Advisory Only)",
    applySuggestion: "Apply Suggestion",
    editableSummary: "Editable Complaint Summary",
    optionalFollowUp: "Optional details that help staff respond faster:",
    editDetails: "Edit Details",
    toStep4: "Continue to Declarations",
    step4Title: "Step 4 — Confirm 3 Mandatory Declarations",
    step4Desc:
      "All three boxes start unchecked. Final submission creates your official Grievance ID and starts the SLA timer.",
    decl1: "I confirm that the facts stated in this grievance are accurate to the best of my knowledge.",
    decl2: "I confirm that any attached evidence relates directly to this grievance and is authentic.",
    decl3: "I understand the consequences of submitting a false or misleading complaint.",
    submitOfficial: "Submit Grievance Officially",
    confirmed: "Confirmed & Logged",
    slaTarget: "SLA Target",
    department: "Department",
    category: "Category",
    status: "Status",
    evidenceAttached: "Evidence Attached",
    printReceipt: "Print / Save PDF Receipt",
    returnHome: "Return Home",
  },
  hi: {
    eyebrowGuest: "बिना लॉगिन शिकायत दर्ज करें (Guest)",
    eyebrowCitizen: "शिकायत दर्ज करें",
    titleFiling: "अपनी जन शिकायत दर्ज करें",
    titleReceipt: "आधिकारिक शिकायत रसीद",
    subtitle:
      "बिना लॉगिन बाधा के अधिकतम 10 फ़ोटो, 3 MP4 वीडियो और 3 PDF जोड़ें। पुष्टि से पहले सभी विवरण जाँच लें।",
    steps: ["संपर्क", "समस्या व साक्ष्य", "समीक्षा", "घोषणा", "रसीद"],
    noSlaYet: "अभी कोई Grievance ID या SLA समय शुरू नहीं हुआ है।",
    step1Title: "चरण 1 — रसीद के लिए संपर्क विवरण",
    step1Badge: "कोई लॉगिन नहीं · कोई OTP नहीं",
    step1Desc:
      "अपनी Grievance ID रसीद पाने के लिए मोबाइल नंबर और ईमेल दर्ज करें। अगले चरण में बिना किसी लॉगिन बाधा के 10 फ़ोटो, 3 वीडियो और 3 PDF अपलोड कर सकते हैं।",
    mobileLabel: "मोबाइल नंबर (10 अंक)",
    emailLabel: "ईमेल पता (रसीद के लिए)",
    haveAccount: "पहले से खाता है? साइन इन करें",
    toStep2: "समस्या और साक्ष्य पर जाएँ",
    step2Title: "चरण 2 — समस्या, स्थान और साक्ष्य",
    issueTitleLabel: "शिकायत का शीर्षक",
    issueTitlePlaceholder: "जैसे 3 दिनों से पीने के पानी की आपूर्ति नहीं है",
    descLabel: "विस्तृत विवरण",
    descPlaceholder: "क्या हुआ, कहाँ हुआ और कब से समस्या है…",
    categoryLabel: "श्रेणी",
    talukaLabel: "तालुका (महाराष्ट्र · नांदेड़)",
    addressPlaceholder: "गली / वार्ड / मोहल्ला",
    landmarkPlaceholder: "नज़दीकी पहचान चिह्न",
    back: "पीछे",
    reviewDraft: "ड्राफ्ट की समीक्षा करें",
    step3Title: "चरण 3 — अपने सारांश की समीक्षा करें",
    aiAdvisoryLabel: "AI अनुशंसित श्रेणी (केवल सलाह)",
    applySuggestion: "सुझाव लागू करें",
    editableSummary: "संपादन योग्य शिकायत सारांश",
    optionalFollowUp: "वैकल्पिक विवरण जो तेज़ कार्रवाई में मदद करेंगे:",
    editDetails: "विवरण बदलें",
    toStep4: "घोषणाओं पर जाएँ",
    step4Title: "चरण 4 — 3 अनिवार्य घोषणाओं की पुष्टि करें",
    step4Desc:
      "तीनों बॉक्स पहले से अनटिक हैं। अंतिम सबमिशन पर आपकी आधिकारिक Grievance ID बनेगी और SLA समय शुरू होगा।",
    decl1: "मैं पुष्टि करता/करती हूँ कि इस शिकायत में दिए गए तथ्य मेरी जानकारी के अनुसार सही हैं।",
    decl2: "मैं पुष्टि करता/करती हूँ कि जोड़े गए सभी साक्ष्य इस शिकायत से सीधे संबंधित और प्रामाणिक हैं।",
    decl3: "मैं गलत या भ्रामक शिकायत दर्ज करने के परिणामों को समझता/समझती हूँ।",
    submitOfficial: "शिकायत आधिकारिक रूप से दर्ज करें",
    confirmed: "पुष्टि व दर्ज",
    slaTarget: "SLA लक्ष्य तिथि",
    department: "विभाग",
    category: "श्रेणी",
    status: "स्थिति",
    evidenceAttached: "संलग्न साक्ष्य",
    printReceipt: "प्रिंट / PDF रसीद सेव करें",
    returnHome: "मुख्य पृष्ठ पर जाएँ",
  },
  mr: {
    eyebrowGuest: "लॉगिनशिवाय तक्रार नोंदवा (Guest)",
    eyebrowCitizen: "तक्रार नोंदवा",
    titleFiling: "तुमची सार्वजनिक तक्रार नोंदवा",
    titleReceipt: "अधिकृत तक्रार पावती",
    subtitle:
      "कोणत्याही लॉगिन अडथळ्याशिवाय कमाल 10 फोटो, 3 MP4 व्हिडिओ आणि 3 PDF जोडा. अंतिम सबमिशनपूर्वी सर्व माहिती तपासा.",
    steps: ["संपर्क", "समस्या व पुरावे", "पुनरावलोकन", "घोषणा", "पावती"],
    noSlaYet: "अद्याप कोणताही Grievance ID किंवा SLA कालावधी सुरू झालेला नाही.",
    step1Title: "टप्पा 1 — पावतीसाठी संपर्क माहिती",
    step1Badge: "लॉगिन नाही · OTP नाही",
    step1Desc:
      "तुमची Grievance ID पावती मिळवण्यासाठी मोबाइल नंबर आणि ईमेल टाका. पुढील टप्प्यात लॉगिनशिवाय 10 फोटो, 3 व्हिडिओ आणि 3 PDF अपलोड करता येतील.",
    mobileLabel: "मोबाइल नंबर (10 अंकी)",
    emailLabel: "ईमेल पत्ता (पावतीसाठी)",
    haveAccount: "खाते आहे का? साइन इन करा",
    toStep2: "समस्या आणि पुराव्यांकडे जा",
    step2Title: "टप्पा 2 — समस्या, ठिकाण आणि पुरावे",
    issueTitleLabel: "तक्रारीचे शीर्षक",
    issueTitlePlaceholder: "उदा. 3 दिवसांपासून पिण्याच्या पाण्याचा पुरवठा बंद आहे",
    descLabel: "सविस्तर माहिती",
    descPlaceholder: "काय घडले, कुठे घडले आणि कधीपासून समस्या आहे…",
    categoryLabel: "प्रवर्ग",
    talukaLabel: "तालुका (महाराष्ट्र · नांदेड)",
    addressPlaceholder: "रस्ता / प्रभाग / परिसर",
    landmarkPlaceholder: "जवळची खूण",
    back: "मागे",
    reviewDraft: "मसुद्याचे पुनरावलोकन",
    step3Title: "टप्पा 3 — सारांश तपासा",
    aiAdvisoryLabel: "AI सुचवलेला प्रवर्ग (केवळ सल्ला)",
    applySuggestion: "सूचना लागू करा",
    editableSummary: "संपादनयोग्य तक्रार सारांश",
    optionalFollowUp: "अधिकाधिक लवकर कार्यवाहीसाठी ऐच्छिक माहिती:",
    editDetails: "माहिती बदला",
    toStep4: "घोषणांकडे जा",
    step4Title: "टप्पा 4 — 3 अनिवार्य घोषणांची खात्री करा",
    step4Desc:
      "तीनही बॉक्स सुरुवातीला रिकामे आहेत. अंतिम सबमिशननंतर तुमचा अधिकृत Grievance ID तयार होईल आणि SLA सुरू होईल.",
    decl1: "मी खात्री देतो/देते की या तक्रारीतील माहिती माझ्या माहितीनुसार सत्य आहे.",
    decl2: "मी खात्री देतो/देते की जोडलेले सर्व पुरावे या तक्रारीशी थेट संबंधित व अस्सल आहेत.",
    decl3: "खोटी किंवा दिशाभूल करणारी तक्रार नोंदवण्याचे परिणाम मला समजतात.",
    submitOfficial: "तक्रार अधिकृतपणे नोंदवा",
    confirmed: "नोंदणी पूर्ण",
    slaTarget: "SLA अंतिम तारीख",
    department: "विभाग",
    category: "प्रवर्ग",
    status: "स्थिती",
    evidenceAttached: "जोडलेले पुरावे",
    printReceipt: "प्रिंट / PDF पावती सेव्ह करा",
    returnHome: "मुख्य पृष्ठावर जा",
  },
};

export const STAFF_LOGIN_COPY: Record<
  LocaleCode,
  {
    eyebrow: string;
    title: string;
    desc: string;
    emailLabel: string;
    passwordLabel: string;
    forgot: string;
    continueBtn: string;
    backBtn: string;
    verifyBtn: string;
    citizenPrompt: string;
    citizenLink: string;
  }
> = {
  en: {
    eyebrow: "Authorised Officials Only",
    title: "Staff / Admin Login",
    desc: "Single secure portal for District / Municipal Admin, State Admin, and Developer Main Admin. Your workspace is assigned automatically after mandatory Email OTP verification.",
    emailLabel: "Official Email",
    passwordLabel: "Password",
    forgot: "Forgot Password?",
    continueBtn: "Continue to Email OTP",
    backBtn: "Back to Credentials",
    verifyBtn: "Verify & Sign In",
    citizenPrompt: "Citizen looking to file or track a complaint?",
    citizenLink: "Citizen Login",
  },
  hi: {
    eyebrow: "केवल अधिकृत अधिकारियों के लिए",
    title: "स्टाफ / एडमिन लॉगिन",
    desc: "जिला / नगरपालिका एडमिन, राज्य एडमिन और डेवलपर मुख्य एडमिन के लिए एकल सुरक्षित पोर्टल। अनिवार्य ईमेल OTP सत्यापन के बाद आपका डैशबोर्ड स्वतः खुलता है।",
    emailLabel: "आधिकारिक ईमेल",
    passwordLabel: "पासवर्ड",
    forgot: "पासवर्ड भूल गए?",
    continueBtn: "ईमेल OTP पर आगे बढ़ें",
    backBtn: "लॉगिन विवरण पर वापस",
    verifyBtn: "सत्यापित करें और साइन इन करें",
    citizenPrompt: "शिकायत दर्ज या ट्रैक करने वाले नागरिक?",
    citizenLink: "नागरिक लॉगिन",
  },
  mr: {
    eyebrow: "केवळ अधिकृत अधिकाऱ्यांसाठी",
    title: "स्टाफ / अ‍ॅडमिन लॉगिन",
    desc: "जिल्हा / नगरपालिका अ‍ॅडमिन, राज्य अ‍ॅडमिन आणि डेव्हलपर मुख्य अ‍ॅडमिनसाठी एकच सुरक्षित पोर्टल. अनिवार्य ईमेल OTP पडताळणीनंतर तुमचा डॅशबोर्ड आपोआप उघडतो.",
    emailLabel: "अधिकृत ईमेल",
    passwordLabel: "पासवर्ड",
    forgot: "पासवर्ड विसरलात?",
    continueBtn: "ईमेल OTP कडे पुढे जा",
    backBtn: "लॉगिन माहितीकडे परत",
    verifyBtn: "पडताळणी करा व साइन इन करा",
    citizenPrompt: "तक्रार नोंदवणारे किंवा तपासणारे नागरिक?",
    citizenLink: "नागरिक लॉगिन",
  },
};
