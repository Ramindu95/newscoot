import type { Block } from "./data";
import { markdownToBlocks } from "./markdown-blocks";

// About page, written as markdown-style text and converted to article blocks
// (see markdown-blocks.ts for the supported syntax).

const ABOUT_MARKDOWN = `
## Stay Informed. Stay Ahead.

Welcome to Newscoot, a digital publication dedicated to bringing readers informative news, insightful articles and meaningful perspectives on the topics shaping our world.

From the latest developments in technology and business to emerging trends in cryptocurrency, sports, fashion and lifestyle, Newscoot aims to make information accessible, engaging and easy to understand.

We believe that staying informed should be simple, reliable and accessible to everyone.

## Our Mission

Our mission is to provide readers with relevant, informative and accessible content that helps them understand the world around them.

We aim to go beyond headlines by providing context, explaining complex topics and highlighting why developments matter.

## Our Vision

To become a trusted digital publication that readers can visit regularly for news, knowledge, insights and practical information.

We aspire to build a global readership by maintaining responsible publishing practices, editorial transparency and a commitment to continuous improvement.

## What We Cover

Newscoot publishes content across a diverse range of categories.

### News

Coverage of current events, significant developments and stories that matter to readers.

### Business

Business trends, entrepreneurship, companies, economic developments and industry insights.

### Technology

Technology innovations, artificial intelligence, software, digital transformation and emerging technologies.

### Cryptocurrency

Cryptocurrency developments, blockchain technology, market trends and educational information about digital assets.

### Sports

Sports news, major competitions, team developments and stories from the sporting world.

### Fashion and Lifestyle

Fashion trends, lifestyle developments, culture and everyday inspiration.

### Blogs and Guides

Practical guides, educational articles, explainers and perspectives designed to help readers learn something new.

## Our Editorial Values

At Newscoot, we believe in the following principles:

- **Accuracy:** We aim to verify information and use reliable sources.
- **Transparency:** We clearly distinguish editorial content, opinions, advertisements and sponsored material.
- **Accessibility:** We strive to present information in clear and understandable language.
- **Independence:** We aim to maintain editorial independence in our publishing decisions.
- **Accountability:** We welcome feedback and take appropriate steps to correct errors.
- **Responsible Publishing:** We respect intellectual property rights and encourage responsible content creation.

## Our Approach to Content

Newscoot combines research, editorial judgment and technology to produce informative content.

We may use artificial intelligence tools to assist with research, drafting, editing and content preparation. Our goal is to ensure that published material is useful, accurate and responsibly presented.

We encourage readers to consult original sources and independently verify important information, particularly when making financial, legal or other significant decisions.

For more information about our publishing standards, please visit our [Editorial Policy](/editorial-policy).

## Accuracy and Corrections

We recognise that accuracy is essential to building reader trust.

Although we aim to publish accurate and up-to-date information, errors may occasionally occur.

If you identify an error, outdated information or a concern regarding any published article, we encourage you to contact us.

We will review the matter and make appropriate corrections or updates where necessary.

## Advertising and Partnerships

Newscoot may work with advertising networks, sponsors and affiliate partners to support the operation and development of the publication.

Advertisements and sponsored content will be identified where applicable.

Commercial relationships do not automatically influence our editorial decisions or constitute an endorsement of the advertised products or services.

## Our Commitment to Readers

We are committed to improving the Newscoot experience through:

- Relevant and informative content.
- Responsible editorial practices.
- Transparent sourcing.
- Continuous website improvements.
- Respect for reader privacy.
- Open communication and constructive feedback.

We believe that reader trust is earned through consistency, transparency and accountability.

## Get in Touch

We welcome feedback, article suggestions, correction requests, business enquiries and partnership opportunities.

For general enquiries or to contact the Newscoot team, please email:

**Email:** [info@newscoot.com](mailto:info@newscoot.com)

We look forward to hearing from you.

---

**Newscoot – Stay Informed. Stay Ahead.**
`;

export const ABOUT_BODY: Block[] = markdownToBlocks(ABOUT_MARKDOWN);
