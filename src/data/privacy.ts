// Structure of the privacy policy page. The wording lives in src/i18n/locales/*.json under
// `privacy.*` (EN master; AR/FR are drafts, see src/i18n/REVIEW_NOTES.md); this file only decides
// the order of sections and what kind of block each one holds. Facts that are not prose (the
// email address, the postal address) come from siteSettings via the {email} / {address}
// placeholders that RichText.astro expands, never from the strings themselves.

/** A bold lead-in plus its explanation, e.g. "Booking request form" + what we do with it. */
export interface PrivacyTerm {
  term: string;
  desc: string;
}

export type PrivacyBlock =
  | { kind: "p"; key: string }
  | { kind: "list"; keys: string[] }
  | { kind: "terms"; items: PrivacyTerm[] };

export interface PrivacySection {
  id: string;
  heading: string;
  blocks: PrivacyBlock[];
}

const p = (key: string): PrivacyBlock => ({ kind: "p", key });
const list = (...keys: string[]): PrivacyBlock => ({ kind: "list", keys });
const terms = (section: string, ...names: string[]): PrivacyBlock => ({
  kind: "terms",
  items: names.map((name) => ({ term: `privacy.${section}.${name}.t`, desc: `privacy.${section}.${name}.d` })),
});

export const privacySections: PrivacySection[] = [
  {
    id: "who",
    heading: "privacy.who.h",
    blocks: [p("privacy.who.p1"), p("privacy.who.p2")],
  },
  {
    id: "collect",
    heading: "privacy.collect.h",
    blocks: [
      p("privacy.collect.p1"),
      terms("collect", "form", "messages", "analytics", "spam", "logs", "choice"),
    ],
  },
  {
    id: "grounds",
    heading: "privacy.grounds.h",
    blocks: [p("privacy.grounds.p1")],
  },
  {
    id: "cookies",
    heading: "privacy.cookies.h",
    blocks: [p("privacy.cookies.p1"), p("privacy.cookies.p2"), p("privacy.cookies.p3")],
  },
  {
    id: "sharing",
    heading: "privacy.sharing.h",
    blocks: [p("privacy.sharing.p1"), terms("sharing", "web3forms", "email", "google", "meta", "cloudflare", "host"), p("privacy.sharing.p2")],
  },
  {
    id: "transfers",
    heading: "privacy.transfers.h",
    blocks: [p("privacy.transfers.p1")],
  },
  {
    id: "retention",
    heading: "privacy.retention.h",
    blocks: [p("privacy.retention.p1"), p("privacy.retention.p2")],
  },
  {
    id: "rights",
    heading: "privacy.rights.h",
    blocks: [
      p("privacy.rights.p1"),
      list("privacy.rights.li1", "privacy.rights.li2", "privacy.rights.li3", "privacy.rights.li4", "privacy.rights.li5", "privacy.rights.li6"),
      p("privacy.rights.p2"),
      p("privacy.rights.p3"),
      p("privacy.rights.p4"),
    ],
  },
  {
    id: "children",
    heading: "privacy.children.h",
    blocks: [p("privacy.children.p1")],
  },
  {
    id: "changes",
    heading: "privacy.changes.h",
    blocks: [p("privacy.changes.p1")],
  },
];
