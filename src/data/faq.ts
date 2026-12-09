import { withPrices } from "./trails";
import type { Locale } from "../i18n";

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

// EN master from brief/12_translation_pack.md "FAQ seeds". AR/FR live under the same
// keys (faq.1..faq.14) in src/i18n/locales/{ar,fr}.json.
export const faqItems: FaqItem[] = [
  {
    id: "faq-1",
    question: "Do I need riding experience?",
    answer:
      "No — our guides teach you the basics before every ride, and beginner trails are available.",
  },
  {
    id: "faq-2",
    question: "Can children ride?",
    answer: "Yes — with a local guide, even kids can ride. (Minimum age to confirm.)",
  },
  {
    id: "faq-3",
    question: "What should I wear?",
    answer: "Long trousers and closed shoes; we provide helmets and gear.",
  },
  {
    id: "faq-4",
    question: "Where are you located?",
    answer: "Based in Samqaniyeh, Beiteddine (Shouf District) — we operate all over Lebanon.",
  },
  {
    id: "faq-5",
    question: "What languages do you speak?",
    answer: "Arabic, English, and French.",
  },
  {
    id: "faq-6",
    question: "What if the weather is bad?",
    answer: "Rides are weather-dependent; we reschedule or refund.",
  },
  {
    id: "faq-7",
    question: "Do you pick up from Beirut?",
    answer: "Yes, on request.",
  },
  // 8–13: owner's price list and rider rules (brief/18_client_answers_2026-12-04.md). Numbers come
  // from brief/05_site_facts.json via `{tokens}`, filled in by `withPrices()` in localizedFaqItems().
  {
    id: "faq-8",
    question: "How much does a ride cost?",
    answer:
      "Shouf trails start at {fromPrice} per person. Daily rides are {dailyFirstHour} for the first hour, then {dailyExtra30} per extra 30 minutes. Lebanon By Saddle rides are {saddleFirstHour} for the first hour, then {saddleExtraHour} per extra hour. Multi-day treks and private tours are priced on request. All prices are in US dollars, per person.",
  },
  {
    id: "faq-9",
    question: "Is there a weight limit?",
    answer:
      "Yes — for our horses' welfare, riders can weigh up to {maxWeight} kg.",
  },
  {
    id: "faq-10",
    question: "Do I have to wear a helmet?",
    answer:
      "Yes, at all times. We provide helmets and gear.",
  },
  {
    id: "faq-11",
    question: "Is there anything to sign?",
    answer:
      "Yes — every rider signs a waiver before riding.",
  },
  {
    id: "faq-12",
    question: "When should I arrive?",
    answer:
      "{arriveEarly} minutes before your ride, so you get the full time in the saddle.",
  },
  {
    id: "faq-13",
    question: "How do I confirm a booking?",
    answer:
      "Send us a booking request or message us on WhatsApp. Short rides are confirmed with a deposit — we'll share the details when you book.",
  },
  {
    id: "faq-14",
    question: "How do you look after the horses?",
    answer:
      "Our horses come first: a ride stops if a horse is being pushed too far. Love and respect your horse — guides, horses and nature are your trail partners.",
  },
];

/**
 * Resolve each FAQ item through a locale's `t()` (keys `faq.<n>.q` / `faq.<n>.a`), filling price
 * and policy tokens such as `{dailyFirstHour}` from the site facts.
 */
export function localizedFaqItems(translate: (key: string) => string, locale: Locale = "en"): FaqItem[] {
  const t = withPrices(translate, locale);
  return faqItems.map((item, index) => {
    const n = index + 1;
    return { id: item.id, question: t(`faq.${n}.q`), answer: t(`faq.${n}.a`) };
  });
}
