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
    title: "Contact Us",
    description: `Contact ${SITE.name}: send us a message about stories, corrections, advertising or partnerships.`,
    body: [
      { type: "p", text: "Have a question, a correction, a story tip or a partnership idea? Send us a message using the form below, or email us directly. We read every message and aim to reply within a few working days." },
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
