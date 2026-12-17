"use client";

import { useState } from "react";
import { FiCheck, FiCopy } from "react-icons/fi";
import { SiFacebook, SiTelegram, SiWhatsapp, SiX } from "react-icons/si";
import FavoriteButton from "@/components/FavoriteButton";

export default function ShareButtons({ url, title, storySlug }: { url: string; title: string; storySlug: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { name: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}`, icon: SiWhatsapp, className: "share-whatsapp" },
    { name: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}`, icon: SiX, className: "share-x" },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, icon: SiFacebook, className: "share-facebook" },
    { name: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}`, icon: SiTelegram, className: "share-telegram" },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="share-anchor">
      <div className="share" role="group" aria-label="Share and save this article">
        <FavoriteButton storySlug={storySlug} />
        {links.map(({ name, href, icon: Icon, className }) => (
          <a key={name} className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${name}`} title={name}>
            <Icon aria-hidden="true" />
          </a>
        ))}
        <button type="button" className="share-copy" onClick={copy} aria-label={copied ? "Link copied" : "Copy link"} title={copied ? "Link copied" : "Copy link"}>
          {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
