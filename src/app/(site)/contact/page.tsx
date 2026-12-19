import type { Metadata } from "next";
import ArticleBody from "@/components/ArticleBody";
import ContactForm from "@/components/ContactForm";
import { STATIC_PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: STATIC_PAGES["contact"].title,
  description: STATIC_PAGES["contact"].description,
  alternates: { canonical: "/contact" },
};

export default function Page() {
  const page = STATIC_PAGES["contact"];
  return (
    <main className="article">
      <h1>{page.title}</h1>
      <ArticleBody body={page.body} />
      <p className="contact-direct">
        Email: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
      </p>
      <section className="contact-card" aria-labelledby="contact-form-title">
        <h2 id="contact-form-title">Send us a message</h2>
        <ContactForm />
      </section>
    </main>
  );
}
