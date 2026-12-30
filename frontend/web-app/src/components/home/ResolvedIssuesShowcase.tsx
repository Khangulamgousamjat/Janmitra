"use client";

import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Droplets, Hammer, Lamp, Sparkles } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";

interface ShowcaseCardCopy {
  id: string;
  image: string;
  alt: string;
  tag: string;
  dept: string;
  title: string;
  summary: string;
  reportQuery: string;
  icon: "water" | "road" | "light" | "clean";
}

const SHOWCASE_COPY: Record<
  "en" | "hi" | "mr",
  {
    eyebrow: string;
    heading: string;
    note: string;
    reportCta: string;
    cards: ShowcaseCardCopy[];
  }
> = {
  en: {
    eyebrow: "Public Service in Action",
    heading: "Real civic issues routed, tracked, and resolved across departments",
    note: "Real Indian civic photography · Wikimedia Commons (CC BY 3.0 / CC BY-SA 4.0)",
    reportCta: "Report similar issue",
    cards: [
      {
        id: "water",
        image: "/assets/civic/water-repair.jpg",
        alt: "Municipal water supply engineers repairing a street drinking water pipeline valve in India",
        tag: "Water Supply",
        dept: "Water Supply & Sanitation",
        title: "Pipeline Leaks & Supply Restoration",
        summary: "Field engineers respond to pressure drops, burst mains, and broken valves with tracked deadlines.",
        reportQuery: "Water pipeline leakage in my area",
        icon: "water",
      },
      {
        id: "roads",
        image: "/assets/civic/road-repair.jpg",
        alt: "Indian road maintenance crew repairing and compacting a fresh asphalt pothole patch",
        tag: "Roads & Works",
        dept: "Public Works & Road Inspection",
        title: "Pothole Patching & Road Safety",
        summary: "Damaged stretches are inspected, patched, and leveled with before-and-after verification.",
        reportQuery: "Road pothole repair needed",
        icon: "road",
      },
      {
        id: "lights",
        image: "/assets/civic/streetlight-repair.jpg",
        alt: "Indian municipal electrical technician repairing a glowing LED streetlight from a boom lift at dusk",
        tag: "Street Lighting",
        dept: "Street Lighting & Electricity",
        title: "Dark Lanes & LED Lamp Repair",
        summary: "Electrical teams fix faulty poles and dim junctions quickly so evenings stay safe for citizens.",
        reportQuery: "Streetlight not working near main road",
        icon: "light",
      },
      {
        id: "clean",
        image: "/assets/civic/sanitation-cleanliness.jpg",
        alt: "Indian municipal sanitation workers organizing clean segregated waste bins on a sunlit street",
        tag: "Cleanliness",
        dept: "Municipal Sanitation",
        title: "Clean Streets & Waste Collection",
        summary: "Routine sweeping and segregated dry/wet collection keep neighbourhoods clean and healthy.",
        reportQuery: "Garbage collection and street cleaning needed",
        icon: "clean",
      },
    ],
  },
  hi: {
    eyebrow: "ज़मीनी स्तर पर लोक सेवा",
    heading: "विभागों के समन्वय से नागरिक समस्याओं का समयबद्ध समाधान",
    note: "वास्तविक भारतीय नागरिक सेवा फ़ोटोग्राफ़ी · Wikimedia Commons (CC BY 3.0 / CC BY-SA 4.0)",
    reportCta: "ऐसी शिकायत दर्ज करें",
    cards: [
      {
        id: "water",
        image: "/assets/civic/water-repair.jpg",
        alt: "भारत में सड़क पर पेयजल पाइपलाइन की मरम्मत करते नगर जल आपूर्ति अभियंता",
        tag: "जल आपूर्ति",
        dept: "जल आपूर्ति विभाग",
        title: "पाइपलाइन लीकेज व जलापूर्ति सुधार",
        summary: "रिसाव, कम दबाव और टूटे वाल्व की शिकायतों पर समय-सीमा में त्वरित फील्ड कार्रवाई।",
        reportQuery: "हमारे इलाके में पानी की पाइपलाइन लीक है",
        icon: "water",
      },
      {
        id: "roads",
        image: "/assets/civic/road-repair.jpg",
        alt: "भारत में सड़क पर गड्ढे की डामर से मरम्मत करता लोक निर्माण दल",
        tag: "सड़क व निर्माण",
        dept: "लोक निर्माण व सड़क निरीक्षण",
        title: "गड्ढा भराई व सड़क सुरक्षा",
        summary: "क्षतिग्रस्त सड़कों का निरीक्षण, भराई और पहले-व-बाद की फ़ोटो पुष्टि के साथ निवारण।",
        reportQuery: "सड़क पर गड्ढों की मरम्मत आवश्यक है",
        icon: "road",
      },
      {
        id: "lights",
        image: "/assets/civic/streetlight-repair.jpg",
        alt: "शाम के समय भारत में एलईडी स्ट्रीटलाइट ठीक करता नगर विद्युत तकनीशियन",
        tag: "स्ट्रीट लाइट",
        dept: "स्ट्रीट लाइटिंग व विद्युत",
        title: "अंधेरी गलियाँ व एलईडी लाइट मरम्मत",
        summary: "बंद खंभों और खराब लाइटों की तेज़ मरम्मत ताकि शाम के समय सड़कें सुरक्षित रहें।",
        reportQuery: "मुख्य सड़क की स्ट्रीट लाइट बंद है",
        icon: "light",
      },
      {
        id: "clean",
        image: "/assets/civic/sanitation-cleanliness.jpg",
        alt: "सुबह साफ-सुथरी भारतीय सड़क पर कचरा प्रबंधन करते स्वच्छता कर्मी",
        tag: "स्वच्छता",
        dept: "नगर स्वच्छता विभाग",
        title: "साफ़ सड़कें व कचरा संग्रहण",
        summary: "नियमित सफाई और गीला-सूखा कचरा पृथक्करण से मोहल्ले स्वच्छ और स्वस्थ बने रहते हैं।",
        reportQuery: "कचरा संग्रहण और सफाई आवश्यक है",
        icon: "clean",
      },
    ],
  },
  mr: {
    eyebrow: "प्रत्यक्ष लोकसेवा कार्यात",
    heading: "विविध विभागांच्या समन्वयाने नागरी समस्यांचे वेळेवर निवारण",
    note: "वास्तविक भारतीय नागरी सेवा छायाचित्रे · Wikimedia Commons (CC BY 3.0 / CC BY-SA 4.0)",
    reportCta: "अशी तक्रार नोंदवा",
    cards: [
      {
        id: "water",
        image: "/assets/civic/water-repair.jpg",
        alt: "महाराष्ट्रातील रस्त्यावर पिण्याच्या पाण्याची पाइपलाइन दुरुस्त करणारे अभियंते",
        tag: "पाणीपुरवठा",
        dept: "पाणीपुरवठा विभाग",
        title: "पाइपलाइन गळती व पाणीपुरवठा दुरुस्ती",
        summary: "गळती, कमी दाब व तुटलेल्या व्हॉल्व्हच्या तक्रारींवर ठराविक वेळेत प्रत्यक्ष दुरुस्ती.",
        reportQuery: "आमच्या भागात पाण्याची पाइपलाइन गळत आहे",
        icon: "water",
      },
      {
        id: "roads",
        image: "/assets/civic/road-repair.jpg",
        alt: "महाराष्ट्रात रस्त्यावरील खड्ड्यांची डांबराने दुरुस्ती करणारी कामगार टीम",
        tag: "रस्ते व बांधकाम",
        dept: "सार्वजनिक बांधकाम व रस्ता तपासणी",
        title: "खड्डे भरणे व रस्ता सुरक्षा",
        summary: "खराब रस्त्यांची पाहणी, डांबरीकरण आणि दुरुस्तीपूर्वी व नंतरच्या पुराव्यासह निवारण.",
        reportQuery: "रस्त्यावरील खड्ड्यांची दुरुस्ती करावी",
        icon: "road",
      },
      {
        id: "lights",
        image: "/assets/civic/streetlight-repair.jpg",
        alt: "संध्याकाळी भारतात एलईडी स्ट्रीटलाईट दुरुस्त करणारा महापालिकेचा तंत्रज्ञ",
        tag: "स्ट्रीटलाईट",
        dept: "स्ट्रीटलाईट व विद्युत विभाग",
        title: "अंधारे रस्ते व एलईडी दिवा दुरुस्ती",
        summary: "बंद खांब व खराब दिव्यांची तातडीने दुरुस्ती करून परिसर संध्याकाळी सुरक्षित ठेवला जातो.",
        reportQuery: "मुख्य रस्त्यावरील स्ट्रीटलाईट बंद आहे",
        icon: "light",
      },
      {
        id: "clean",
        image: "/assets/civic/sanitation-cleanliness.jpg",
        alt: "सकाळी स्वच्छ भारतीय रस्त्यावर कचरा संकलन करणारे स्वच्छता कर्मचारी",
        tag: "स्वच्छता",
        dept: "नगर स्वच्छता विभाग",
        title: "स्वच्छ रस्ते व कचरा संकलन",
        summary: "नियमित साफसफाई व ओला-सुका कचरा वर्गीकरणामुळे परिसर स्वच्छ व निरोगी राहतो.",
        reportQuery: "कचरा संकलन व स्वच्छता आवश्यक आहे",
        icon: "clean",
      },
    ],
  },
};

function CategoryIcon({ type }: { type: ShowcaseCardCopy["icon"] }) {
  if (type === "water") return <Droplets className="h-3.5 w-3.5" aria-hidden="true" />;
  if (type === "road") return <Hammer className="h-3.5 w-3.5" aria-hidden="true" />;
  if (type === "light") return <Lamp className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />;
}

/**
 * Dignified Government-Portal Civic Action Photo Strip:
 * - Authentic documentary Indian civic issue-resolution photographs
 * - Zero glassmorphism; crisp Heritage-Peacock solid cards matching JanMitra theme
 * - Lazy-loaded progressive JPEGs with fixed aspect-[16/10] (zero CLS!)
 */
export function ResolvedIssuesShowcase() {
  const { locale } = useAppUi();
  const c = SHOWCASE_COPY[locale];

  return (
    <section
      aria-label={c.eyebrow}
      className="border-b py-10"
      style={{
        backgroundColor: "var(--jm-bg-cream)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p
              lang={locale}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--jm-primary)" }}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{c.eyebrow}</span>
            </p>
            <h2
              lang={locale}
              className="font-display mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl"
            >
              {c.heading}
            </h2>
          </div>
          <span
            lang={locale}
            className="rounded-full border px-3 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border-subtle)",
              color: "var(--jm-text-muted)",
            }}
          >
            {c.note}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.cards.map((card) => (
            <article
              key={card.id}
              className="group flex flex-col overflow-hidden rounded-2xl border transition-shadow hover:shadow-md"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
                boxShadow: "var(--jm-shadow-sm)",
              }}
            >
              <div
                className="relative aspect-[16/10] w-full overflow-hidden border-b"
                style={{
                  backgroundColor: "var(--jm-bg-almond)",
                  borderColor: "var(--jm-border-subtle)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={card.image}
                  alt={card.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span
                  lang={locale}
                  className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
                  style={{ backgroundColor: "var(--jm-primary)" }}
                >
                  <CategoryIcon type={card.icon} />
                  <span>{card.tag}</span>
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p
                    lang={locale}
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--jm-text-muted)" }}
                  >
                    {card.dept}
                  </p>
                  <h3
                    lang={locale}
                    className="font-display mt-1 text-base font-bold leading-snug"
                    style={{ color: "var(--jm-text-primary)" }}
                  >
                    {card.title}
                  </h3>
                  <p
                    lang={locale}
                    className="mt-1.5 text-xs leading-relaxed"
                    style={{ color: "var(--jm-text-secondary)" }}
                  >
                    {card.summary}
                  </p>
                </div>

                <Link
                  href={`/submit/guest?q=${encodeURIComponent(card.reportQuery)}`}
                  lang={locale}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold underline-offset-4 hover:underline"
                  style={{ color: "var(--jm-primary)" }}
                >
                  <span>{c.reportCta}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>

        <p
          className="mt-4 text-center text-[11px]"
          style={{ color: "var(--jm-text-muted)" }}
        >
          Photo credits (Wikimedia Commons): Biswarup Ganguly (CC BY 3.0) · Pournnamasi sahu (CC BY-SA 4.0)
        </p>
      </div>
    </section>
  );
}
