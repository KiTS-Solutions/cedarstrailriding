import { brand, contact, logoSrc, social } from "./siteSettings";
import type { FaqItem } from "./faq";
import { useTranslations, type Locale } from "../i18n";
import { describe, pricing, trails, type Trail } from "./trails";
import { OG_IMAGE } from "./pageMeta";

const SITE_URL = "https://cedarstrailriding.com";
const BUSINESS_ID = `${SITE_URL}/#business`;

// Google's recommended LocalBusiness `priceRange`, from the owner's published per-person trail
// prices (never typed here). Opening hours stay out until the owner supplies them.
const ridePrices = trails.flatMap((trail) => (trail.priceUsd === null ? [] : [trail.priceUsd]));
const priceRange = ridePrices.length ? `$${Math.min(...ridePrices)}–$${Math.max(...ridePrices)}` : undefined;

export function localBusinessSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": BUSINESS_ID,
    name: brand.name,
    description: brand.positioning,
    url: SITE_URL,
    image: [`${SITE_URL}${OG_IMAGE.src}`, `${SITE_URL}${logoSrc}`],
    logo: `${SITE_URL}${logoSrc}`,
    ...(priceRange && { priceRange }),
    telephone: contact.phones,
    email: contact.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Samqaniyeh, Beiteddine",
      addressRegion: "Shouf District",
      addressCountry: "LB",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: contact.coordinates.lat,
      longitude: contact.coordinates.lng,
    },
    sameAs: [social.instagram_main && brand.instagram, brand.facebook].filter(Boolean),
  };
}

export function touristTripSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: brand.tagline,
    description: brand.mission,
    provider: { "@id": BUSINESS_ID },
    touristType: ["Families", "Couples", "Solo travelers", "Beginners", "Adventure seekers"],
    // Published per-person prices (owner's list, brief/05_site_facts.json). On-request items are omitted.
    offers: trails.flatMap((trail) =>
      trail.priceUsd === null
        ? []
        : [
            {
              "@type": "Offer",
              name: trail.name,
              price: trail.priceUsd,
              priceCurrency: pricing.currency,
              ...(trail.durationMinutes !== null && { description: `${trail.durationMinutes} min, per person` }),
            },
          ],
    ),
  };
}

/** One ride's page. The offer is there only when the owner has given a price. */
export function rideSchema(trail: Trail, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: trail.name,
    description: describe(trail, useTranslations(locale)),
    provider: { "@id": BUSINESS_ID },
    ...(trail.priceUsd !== null && {
      offers: { "@type": "Offer", price: trail.priceUsd, priceCurrency: pricing.currency },
    }),
  };
}

export function faqPageSchema(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function breadcrumbSchema(crumbs: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: `${SITE_URL}${crumb.url}`,
    })),
  };
}
