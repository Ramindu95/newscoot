import type { Block } from "./data";
import { markdownToBlocks } from "./markdown-blocks";

// Terms of Use, written as markdown-style text and converted to article blocks.
// Supported: "## heading", "- list item", blank-line separated paragraphs, "---" (skipped).
// Inline: **bold** and [text](/path).

const TERMS_MARKDOWN = `
**Effective Date: 19 December 2026**

**Last Updated: 19 December 2026**

## 1. Introduction

Welcome to Newscoot.

These Terms of Use ("Terms") govern your access to and use of the Newscoot website, including its articles, news, publications, features, services and related content (collectively referred to as the "Website").

By accessing or using the Website, you acknowledge that you have read, understood and agree to be bound by these Terms.

If you do not agree with these Terms, please discontinue using the Website.

## 2. About Newscoot

Newscoot is a digital publishing platform providing news, articles, insights, educational content and commentary across various subjects, including:

- General news
- Business and finance
- Technology
- Cryptocurrency
- Sports
- Fashion and lifestyle
- Blogs and educational content

Our objective is to provide informative, accessible and relevant content to readers.

## 3. Eligibility

You must be legally capable of accepting these Terms under the laws applicable to you.

If you are a minor, you should use the Website under the supervision and permission of a parent or legal guardian.

You agree not to use the Website for any unlawful or unauthorized purpose.

## 4. Use of the Website

You may access and use the Website for personal, informational and non-commercial purposes, subject to these Terms.

You agree not to:

- Use the Website for illegal, fraudulent or harmful activities.
- Interfere with the normal operation of the Website.
- Attempt to gain unauthorized access to accounts, systems or data.
- Distribute malicious software, viruses or harmful code.
- Scrape, copy or systematically extract content without authorization.
- Misrepresent your identity or impersonate another person.
- Use Website content in a manner that infringes intellectual property rights.
- Engage in activities that may damage the Website or its reputation.

## 5. Intellectual Property Rights

Unless otherwise stated, the original content published on Newscoot, including articles, text, graphics, logos, designs and Website features, is owned by Newscoot or its respective licensors and is protected by applicable intellectual property laws.

You may share links to Newscoot articles and quote reasonable short excerpts with appropriate attribution and a link to the original article.

You may not reproduce, republish, distribute, modify, sell or commercially exploit our content without prior written permission, except where permitted by applicable law.

Third-party trademarks, images and other materials remain the property of their respective owners.

## 6. User Accounts

Certain features of the Website may require you to create an account.

You are responsible for:

- Providing accurate and up-to-date information.
- Maintaining the confidentiality of your login credentials.
- All activities conducted through your account.
- Promptly notifying us of any suspected unauthorized access.

We reserve the right to restrict, suspend or terminate accounts that violate these Terms or engage in harmful or unlawful activities.

## 7. Comments and User-Generated Content

Newscoot may allow users to submit comments, feedback and other content.

You remain responsible for the content you submit.

You must not submit content that is:

- Unlawful, defamatory or misleading.
- Abusive, threatening or harassing.
- Discriminatory or hateful.
- Sexually explicit or inappropriate.
- Infringing on intellectual property rights.
- Spam, promotional material or unauthorized advertising.
- Intended to disclose another person's private information.

By submitting content, you grant Newscoot a non-exclusive, royalty-free, worldwide licence to display, reproduce and moderate that content in connection with operating the Website.

We reserve the right to remove or restrict content that violates these Terms.

## 8. Accuracy of Information

Newscoot aims to provide accurate, relevant and timely information.

However, information published on the Website may contain errors, omissions or outdated information.

Newscoot does not guarantee that all content is complete, accurate, current or suitable for every purpose.

Readers are encouraged to independently verify important information before relying on it.

We may correct, update or remove published content when necessary.

## 9. Financial and Investment Disclaimer

Content relating to finance, business, cryptocurrency, trading, investments and economic developments is provided for general informational and educational purposes only.

Nothing published on Newscoot constitutes:

- Financial advice.
- Investment advice.
- Trading recommendations.
- Tax advice.
- Legal advice.
- Professional financial services.

Cryptocurrency and financial investments involve risk, including the possible loss of capital.

Readers are responsible for their own financial decisions and should seek advice from a qualified professional where appropriate.

Newscoot does not guarantee any investment outcome or financial return.

## 10. AI-Assisted Content

Newscoot may use artificial intelligence tools to assist with research, content preparation, editing, translation and other publishing activities.

AI-assisted content may contain inaccuracies or limitations.

Newscoot aims to apply appropriate editorial review and verification processes before publication.

Where relevant, the use of AI may be disclosed in accordance with our [Editorial Policy](/editorial-policy).

## 11. Third-Party Links

The Website may contain links to external websites, services and resources operated by third parties.

These links are provided for convenience, reference or additional information.

Newscoot does not control and is not responsible for:

- The content of third-party websites.
- Their privacy practices.
- Their products or services.
- Their availability or accuracy.
- Any loss resulting from their use.

You should review the terms and privacy policies of third-party websites before using them.

## 12. Advertising and Sponsored Content

Newscoot may display advertisements, sponsored articles, affiliate links and promotional content.

Advertisements may be delivered through third-party advertising networks, including Google AdSense.

Sponsored content and paid partnerships will be identified where applicable.

The presence of an advertisement does not necessarily constitute an endorsement or recommendation by Newscoot.

Any transaction between a user and an advertiser is solely between those parties.

Newscoot is not responsible for third-party products, services, offers or claims.

## 13. Affiliate Marketing

Newscoot may participate in affiliate marketing programmes.

We may receive a commission when readers purchase products or services through certain links published on the Website.

Where applicable, affiliate relationships will be disclosed.

Affiliate participation does not guarantee that a product or service is suitable for your needs.

## 14. Editorial Independence

Newscoot aims to maintain editorial independence and responsible publishing practices.

Editorial content should be distinguished from advertising, sponsored material and commercial partnerships.

Further information about our publishing standards is available in our [Editorial Policy](/editorial-policy).

## 15. Website Availability

We aim to keep the Website accessible and operational.

However, we do not guarantee uninterrupted, secure or error-free access.

The Website may occasionally be unavailable due to:

- Maintenance.
- Technical issues.
- Hosting or infrastructure failures.
- Software updates.
- Circumstances beyond our reasonable control.

We reserve the right to modify, suspend or discontinue Website features at any time.

## 16. Privacy and Personal Information

Your use of the Website is also governed by our [Privacy Policy](/privacy).

The Privacy Policy explains how we collect, use, store and protect personal information.

By using the Website, you acknowledge that your personal information may be processed as described in that policy.

## 17. Disclaimer of Warranties

To the extent permitted by applicable law, the Website and its content are provided on an "as is" and "as available" basis.

Newscoot makes no express or implied warranties regarding:

- Content accuracy or completeness.
- Website availability.
- Fitness for a particular purpose.
- Uninterrupted operation.
- The reliability of third-party services.

Nothing in these Terms excludes any warranty or legal right that cannot lawfully be excluded.

## 18. Limitation of Liability

To the extent permitted by applicable law, Newscoot and its operators, contributors and service providers shall not be liable for any indirect, incidental, consequential or special losses arising from:

- Your use of or inability to use the Website.
- Reliance on published content.
- Errors or omissions in articles.
- Financial or investment decisions.
- Third-party websites or services.
- Unauthorized access or technical interruptions.

Nothing in these Terms limits liability where such limitation is prohibited by law.

## 19. Indemnification

To the extent permitted by applicable law, you agree to indemnify Newscoot and its operators against reasonable claims, losses or expenses arising from your unlawful use of the Website, violation of these Terms or infringement of another party's rights.

## 20. Copyright Infringement

Newscoot respects intellectual property rights.

If you believe that content published on the Website infringes your copyright or other intellectual property rights, please contact us through our [Contact page](/contact).

Your request should include:

- Your name and contact information.
- Identification of the original copyrighted material.
- The URL of the allegedly infringing content.
- An explanation of the infringement.
- Evidence of ownership or authorization, where applicable.

We will review legitimate requests and take appropriate action.

## 21. Account Suspension and Termination

We reserve the right to suspend or terminate access to the Website or individual accounts where reasonably necessary to:

- Address violations of these Terms.
- Prevent unlawful activities.
- Protect users and the Website.
- Comply with legal obligations.
- Prevent fraud, abuse or security risks.

Where appropriate, users may contact us to request a review of such decisions.

## 22. Changes to These Terms

Newscoot may update these Terms periodically to reflect changes in its services, operations or legal obligations.

The updated version will be published on this page with a revised "Last Updated" date.

Where required by law, we will provide additional notice or obtain consent.

Your continued use of the Website following the effective date of updated Terms constitutes acceptance to the extent permitted by applicable law.

## 23. Severability

If any provision of these Terms is found to be invalid or unenforceable, the remaining provisions will continue in effect.

## 24. Governing Law and Jurisdiction

These Terms shall be governed by and interpreted in accordance with the laws of Sri Lanka, subject to any mandatory legal protections applicable in your country of residence.

Any disputes arising from these Terms or the use of the Website shall be subject to the jurisdiction of the competent courts of Sri Lanka, unless applicable law requires otherwise.

## 25. Contact Information

If you have any questions, concerns or requests regarding these Terms of Use, please contact us through the [Contact page](/contact) on the Newscoot Website.

We welcome feedback regarding our policies, published content and Website operations.

---

© 2026 Newscoot. All rights reserved.
`;

export const TERMS_BODY: Block[] = markdownToBlocks(TERMS_MARKDOWN);
