import type { Block } from "./data";
import { markdownToBlocks } from "./markdown-blocks";

// Editorial Policy, written as markdown-style text and converted to article blocks
// (see markdown-blocks.ts for the supported syntax).

const EDITORIAL_MARKDOWN = `
**Effective Date: 19 December 2026**  
**Last Updated: 19 December 2026**

## 1. Introduction

At Newscoot, we are committed to providing accurate, informative, transparent and responsible digital content.

This Editorial Policy outlines the principles, standards and practices that guide our content creation, research, verification, publication and correction processes.

Our objective is to build a trusted digital publication that delivers meaningful information across news, business, technology, finance, cryptocurrency, sports, fashion and lifestyle.

## 2. Our Editorial Principles

Newscoot is guided by the following editorial principles:

- **Accuracy:** We aim to publish factually correct and verified information.
- **Fairness:** We strive to present relevant perspectives fairly and responsibly.
- **Transparency:** We disclose material sources, commercial relationships and the use of AI where appropriate.
- **Independence:** Editorial decisions are made independently of advertisers and commercial partners.
- **Accountability:** We take responsibility for our published content and address legitimate concerns.
- **Respect:** We respect individual privacy, intellectual property and diverse perspectives.
- **Relevance:** We prioritise content that provides meaningful value to our readers.

## 3. Editorial Independence

Newscoot aims to maintain editorial independence in its content selection, research, writing and publication decisions.

Our editorial content is not determined by advertisers, sponsors or affiliate partners.

Commercial relationships do not guarantee favourable coverage, product recommendations or editorial endorsements.

We distinguish independent editorial content from paid promotional material.

## 4. Accuracy and Fact-Checking

We make reasonable efforts to ensure that information published on Newscoot is accurate, relevant and supported by reliable sources.

Our editorial process may include:

- Reviewing original and primary sources.
- Cross-checking factual claims.
- Verifying names, dates, figures and quotations.
- Reviewing official announcements and public records.
- Comparing information from multiple credible sources.
- Checking the context and relevance of information.
- Reviewing content before publication.

Despite our efforts, errors or omissions may occasionally occur. We encourage readers to report potential inaccuracies.

## 5. Sources and Attribution

Newscoot aims to use credible and relevant sources when preparing articles.

These may include:

- Official government publications.
- Regulatory authorities.
- Company announcements and official statements.
- Research papers and academic publications.
- Industry reports.
- Recognised news organisations.
- Official statistics and public databases.
- Subject-matter experts.

Where appropriate, we provide links and references to original sources so readers can independently verify the information.

We do not knowingly fabricate quotations, statistics, sources or factual claims.

## 6. Original Content and Plagiarism

Newscoot is committed to producing original and valuable editorial content.

We do not support plagiarism, unauthorised reproduction or the misrepresentation of another person's work as our own.

When referencing external material, we aim to:

- Acknowledge the original source.
- Provide appropriate attribution.
- Link to original publications where relevant.
- Respect copyright and intellectual property rights.
- Add meaningful context, explanation or analysis.

We respect the rights of content creators and copyright holders.

## 7. Artificial Intelligence Usage

Newscoot may use artificial intelligence (AI) tools to support editorial and publishing activities.

AI may assist with:

- Research and information organisation.
- Article drafting.
- Grammar and language improvement.
- Content summarisation.
- Translation.
- Headline suggestions.
- Content formatting.
- Editorial workflow automation.

AI-generated information may contain inaccuracies, outdated information or unintended bias.

AI tools are therefore not treated as authoritative sources of factual information.

We aim to review and verify AI-assisted content before publication. Editorial responsibility remains with Newscoot.

Where AI involvement is significant or relevant to understanding the content, we aim to provide appropriate disclosure.

## 8. Editorial Review Process

Our intended editorial process includes the following stages:

1. **Topic Selection:** Identifying relevant and useful subjects.
2. **Research:** Gathering information from credible sources.
3. **Content Preparation:** Drafting the article using appropriate editorial tools.
4. **Verification:** Reviewing factual claims, references and supporting information.
5. **Editorial Review:** Checking clarity, accuracy, relevance and presentation.
6. **Publication:** Publishing approved content.
7. **Post-Publication Review:** Monitoring feedback and updating information where necessary.

We continuously work to improve our editorial processes and content quality.

## 9. News and Developing Stories

Newscoot may publish articles covering breaking news and developing events.

Information available during the early stages of an event may be incomplete or subject to change.

Where appropriate, we may update articles as new verified information becomes available.

We aim to distinguish confirmed facts from unverified reports, allegations and speculation.

Publication and update timestamps may be displayed to help readers understand when information was published or revised.

## 10. Opinion and Commentary

Newscoot may publish opinion pieces, analysis, editorials and commentary.

Such content may reflect the perspectives of the respective authors or contributors.

Opinions should be clearly distinguished from factual reporting.

The publication of an opinion does not necessarily mean that Newscoot endorses every view expressed.

We encourage respectful discussion and constructive disagreement.

## 11. Business, Finance and Cryptocurrency Content

Articles relating to business, finance, cryptocurrency, trading, investments and economic developments are provided for general informational and educational purposes.

Such content should not be interpreted as:

- Financial advice.
- Investment advice.
- Trading recommendations.
- Tax advice.
- Legal advice.
- Personal financial planning.

Financial markets and cryptocurrency prices can be highly volatile.

Readers should independently evaluate information and consult qualified professionals before making significant financial decisions.

Newscoot does not guarantee investment outcomes, market performance or financial returns.

## 12. Advertising and Sponsored Content

Newscoot may generate revenue through:

- Display advertisements.
- Google AdSense and other advertising networks.
- Sponsored articles.
- Affiliate marketing.
- Commercial partnerships.
- Promotional campaigns.

Advertising and sponsored content will be identified where applicable.

Advertisers and commercial partners do not automatically receive control over independent editorial decisions.

The presence of an advertisement does not necessarily constitute an endorsement by Newscoot.

## 13. Affiliate Marketing Disclosure

Newscoot may include affiliate links within articles, reviews and recommendations.

When readers purchase products or services through certain affiliate links, Newscoot may receive a commission.

Affiliate relationships will be disclosed where applicable.

We aim to ensure that commercial relationships do not compromise the integrity of our editorial content.

## 14. Images, Graphics and Multimedia

Newscoot respects the intellectual property rights of photographers, artists, publishers and other content creators.

Images and multimedia used on the Website may include:

- Original Newscoot graphics.
- Licensed photographs.
- Royalty-free images.
- Public domain materials.
- Authorised third-party content.
- AI-generated illustrations.

We aim to provide appropriate attribution and image credits where required.

AI-generated illustrations should not be presented as authentic photographic evidence of real events.

Where necessary, illustrative or AI-generated imagery will be clearly identified.

## 15. Corrections and Updates

Accuracy is a fundamental part of our editorial responsibility.

If an error is identified, we will review the matter and make appropriate corrections.

Depending on the nature of the error, we may:

- Correct inaccurate information.
- Update outdated content.
- Add clarification or additional context.
- Amend headlines.
- Publish a correction notice.
- Remove content where necessary.

Significant corrections may be accompanied by an explanatory note.

Readers can report errors by emailing **[info@newscoot.com](mailto:info@newscoot.com)**.

## 16. Conflicts of Interest

Newscoot aims to identify and appropriately manage conflicts of interest that could influence editorial judgment.

Where relevant, material relationships involving authors, contributors, sponsors or commercial partners may be disclosed.

Editorial content should not be influenced by undisclosed personal, financial or commercial interests.

## 17. Privacy and Responsible Reporting

Newscoot respects individual privacy and dignity.

We aim to exercise care when publishing information relating to:

- Private individuals.
- Children and minors.
- Victims of crime.
- Sensitive personal circumstances.
- Health and medical information.
- Legal proceedings.

We avoid unnecessary disclosure of private or sensitive personal information.

Public interest, accuracy and potential harm are considered when reviewing sensitive content.

## 18. Diversity and Fair Representation

Newscoot is committed to respectful and responsible coverage.

We aim to avoid discriminatory, hateful, abusive or unnecessarily harmful content.

We respect individuals regardless of their background, nationality, religion, ethnicity, gender, disability or other personal characteristics.

Our editorial approach encourages constructive discussion and fair representation.

## 19. User Comments and Community Contributions

Newscoot may allow readers to submit comments, feedback and other contributions.

User-generated content represents the views of the respective contributors and does not necessarily reflect the views of Newscoot.

We may moderate or remove content that is:

- Abusive or threatening.
- Hateful or discriminatory.
- Defamatory or unlawful.
- Misleading or deceptive.
- Spam or unauthorised advertising.
- Infringing on intellectual property rights.
- Violating another person's privacy.

Moderation decisions may be made to maintain a respectful and constructive community.

## 20. External Links

Newscoot may link to external websites, publications, products and services for reference or additional information.

External links do not necessarily constitute an endorsement.

Newscoot does not control the content, privacy practices or availability of third-party websites.

Readers should independently evaluate external information and services.

## 21. Content Removal Requests

If you believe that content published on Newscoot:

- Contains inaccurate information.
- Infringes your copyright.
- Violates your privacy.
- Misrepresents a person or organisation.
- Violates applicable laws or rights.

You may submit a request for review.

Please include:

- Your name.
- Your contact email.
- The relevant article URL.
- A description of your concern.
- Supporting information or evidence, where applicable.

We will review legitimate requests and take appropriate action.

## 22. Editorial Complaints and Feedback

We welcome constructive feedback from readers, authors, organisations and other stakeholders.

Editorial complaints may relate to accuracy, fairness, attribution, copyright, conflicts of interest or compliance with this policy.

We aim to review complaints fairly and respond within a reasonable period.

Submitting a complaint does not automatically guarantee the removal or modification of content.

## 23. Content Disclaimer

All content published on Newscoot is provided for general informational and educational purposes.

While we make reasonable efforts to maintain accuracy, we do not guarantee that all published information is complete, current or free from errors.

Readers are encouraged to verify important information independently.

Newscoot's [Terms of Use](/terms) provide additional information regarding website usage and limitations of liability.

## 24. Policy Updates

This Editorial Policy may be updated periodically to reflect changes in:

- Editorial standards.
- Publishing practices.
- Technology and AI usage.
- Website features.
- Legal requirements.
- Industry best practices.

The latest version will be published on this page with a revised last updated date.

## 25. Contact Us

For editorial enquiries, corrections, copyright concerns, content removal requests, feedback or partnership opportunities, please contact us.

**Publication:** Newscoot

**Email:** [info@newscoot.com](mailto:info@newscoot.com)

We welcome communication from our readers and are committed to improving the quality, accuracy and integrity of our publication.

---

**Newscoot – Stay Informed. Stay Ahead.**

© 2026 Newscoot. All rights reserved.
`;

export const EDITORIAL_BODY: Block[] = markdownToBlocks(EDITORIAL_MARKDOWN);
