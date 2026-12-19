import type { Block } from "./data";
import { ABOUT_BODY } from "./about-text";
import { EDITORIAL_BODY } from "./editorial-text";
import { SITE } from "./site";
import { PRIVACY_BODY } from "./privacy-text";
import { TERMS_BODY } from "./terms-text";

// Starter text for the pages ad networks look for. Review and edit all of it,
// and have the Privacy policy and Terms checked by a legal professional.

export const STATIC_PAGES: Record<string, { title: string; description: string; body: Block[] }> = {
  about: {
    title: "About Newscoot",
    description: `About ${SITE.name}: our mission, what we cover, our editorial values, and how to get in touch.`,
    body: ABOUT_BODY,
  },
  "editorial-policy": {
    title: "Editorial Policy",
    description: `How ${SITE.name} researches, verifies, writes, discloses and corrects its content.`,
    body: EDITORIAL_BODY,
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
    title: "Privacy Policy",
    description: `Privacy Policy for ${SITE.name}: what we collect, how we use it, cookies, advertising, and your rights.`,
    body: PRIVACY_BODY,
  },
  terms: {
    title: "Terms of Use",
    description: `Terms of Use for ${SITE.name}: how you may use the site, comments, accounts, advertising, and our disclaimers.`,
    body: TERMS_BODY,
  },
};
