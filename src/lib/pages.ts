import type { Block } from "./data";
import { SITE } from "./site";

// Starter text for the pages ad networks look for. Review and edit all of it,
// and have the Privacy policy and Terms checked by a legal professional.

export const STATIC_PAGES: Record<string, { title: string; description: string; body: Block[] }> = {
  about: {
    title: "About",
    description: `About ${SITE.name}.`,
    body: [
      { type: "p", text: `${SITE.name} publishes clear, fast coverage of news, sport, business and crypto for a global English-speaking audience.` },
      { type: "h2", text: "What we cover" },
      { type: "list", items: ["News and developing stories", "Sport results and previews", "Business and personal finance", "Crypto and digital assets", "Practical guides and blog posts"] },
      { type: "h2", text: "Who we are" },
      { type: "p", text: "Add a short paragraph here about who runs the site, why it exists, and how readers can reach you." },
    ],
  },
  "editorial-policy": {
    title: "Editorial policy",
    description: `How ${SITE.name} researches, writes and corrects its stories.`,
    body: [
      { type: "h2", text: "Accuracy and sourcing" },
      { type: "p", text: "We link to the sources behind important claims and prefer original sources such as official statements, company filings and primary reporting." },
      { type: "h2", text: "Use of AI tools" },
      { type: "p", text: "Some articles are drafted with the help of AI tools. Every article is reviewed, fact-checked against its sources and edited by a person before it is published. Articles prepared this way say so on the page." },
      { type: "h2", text: "Images" },
      { type: "p", text: "We use images we have the right to use, and we credit them where required." },
      { type: "h2", text: "Corrections" },
      { type: "p", text: `If you spot an error, email ${SITE.contactEmail}. We correct mistakes promptly and note significant changes on the article.` },
      { type: "h2", text: "Financial content" },
      { type: "p", text: "Business and crypto articles are for information only and are not financial advice. Do your own research before making financial decisions." },
    ],
  },
  contact: {
    title: "Contact",
    description: `Contact ${SITE.name}.`,
    body: [
      { type: "p", text: `For tips, corrections, advertising or any other enquiry, email ${SITE.contactEmail}.` },
      { type: "p", text: "We aim to reply within a few working days." },
    ],
  },
  privacy: {
    title: "Privacy policy",
    description: `How ${SITE.name} handles your data.`,
    body: [
      { type: "p", text: "This is a starter template. Have it reviewed before launch." },
      { type: "h2", text: "What we collect" },
      { type: "p", text: "You can read stories without an account. If you create one, we store your name, email address, a password hash, and a profile picture if you add one. If you comment while signed in, the comment shows that name and picture. Stories you save are stored with your account and listed on your profile. Anonymous comments store the name you type, or “Anonymous” if you leave it blank, the comment itself, and a hash of a key kept in this browser so you can edit or remove that comment from the same browser. If you subscribe to the newsletter, we store that email address until you confirm it and until you unsubscribe. We count views on each story. We do not run a separate analytics product." },
      { type: "h2", text: "What your browser stores" },
      { type: "p", text: "Your theme choice, cookie preference, and a key for anonymous comments you write are saved in this browser. A signed-in account also gets a session cookie. Admin and editor accounts use that same sign-in to open the editorial dashboard. Advertising cookies are not set. You can change a saved choice by clearing this site’s browser storage." },
      { type: "h2", text: "Your rights" },
      { type: "p", text: `You can ask us to access, correct or delete your personal data by emailing ${SITE.contactEmail}.` },
    ],
  },
  terms: {
    title: "Terms of use",
    description: `Terms of use for ${SITE.name}.`,
    body: [
      { type: "p", text: "This is a starter template. Have it reviewed before launch." },
      { type: "h2", text: "Comments" },
      { type: "p", text: "You can comment on a story with your account or without one. Do not post unlawful, abusive, or misleading comments. We may remove comments." },
      { type: "h2", text: "Use of the site" },
      { type: "p", text: "Content on this site is provided for general information. You may share links and short excerpts with attribution, but you may not republish full articles without permission." },
      { type: "h2", text: "No financial advice" },
      { type: "p", text: "Nothing on this site is financial, investment or legal advice." },
      { type: "h2", text: "Changes" },
      { type: "p", text: "We may update these terms from time to time. Continued use of the site means you accept the updated terms." },
    ],
  },
};
