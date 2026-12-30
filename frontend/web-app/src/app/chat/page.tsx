"use client";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { CitizenChatPortal } from "@/components/intake/CitizenChatPortal";
import { useAppUi } from "@/components/providers/AppUiProvider";

const CHAT_PAGE_COPY = {
  en: {
    eyebrow: "Talking AI Assistant · Voice & Multilingual",
    title: "Talk to JanMitra AI — Submit or Track",
    subtitle:
      "Speak or type naturally in English, Hindi, Marathi, or Hinglish. JanMitra talks back aloud, asks simple follow-up questions, prepares your complaint, or checks live Grievance ID status.",
  },
  hi: {
    eyebrow: "बोलने वाला AI सहायक · आवाज़ व बहुभाषी",
    title: "जनमित्र AI से बात करें — शिकायत दर्ज या ट्रैक करें",
    subtitle:
      "अंग्रेज़ी, हिंदी, मराठी या Hinglish में बोलकर या लिखकर बात करें। जनमित्र आवाज़ में जवाब देगा, ज़रूरी सवाल पूछेगा, आपकी शिकायत तैयार करेगा या शिकायत आईडी की स्थिति बताएगा।",
  },
  mr: {
    eyebrow: "बोलणारा AI सहाय्यक · आवाज व बहुभाषिक",
    title: "जनमित्र AI शी बोला — तक्रार नोंदवा किंवा ट्रॅक करा",
    subtitle:
      "इंग्रजी, हिंदी, मराठी किंवा Hinglish मध्ये बोलून किंवा लिहून संवाद साधा. जनमित्र आवाजात उत्तर देईल, आवश्यक प्रश्न विचारेल, तुमची तक्रार तयार करेल किंवा तक्रार आयडीची स्थिती सांगेल.",
  },
} as const;

export default function CitizenChatPage() {
  const { locale } = useAppUi();
  const c = CHAT_PAGE_COPY[locale];

  return (
    <PublicPageShell
      wide
      eyebrow={c.eyebrow}
      title={c.title}
      subtitle={c.subtitle}
    >
      <CitizenChatPortal />
    </PublicPageShell>
  );
}
