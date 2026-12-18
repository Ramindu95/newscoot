import type { ReactNode } from "react";
import { parseInline, type InlineNode } from "@/lib/inline-format";

function render(nodes: InlineNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}${index}`;
    if (typeof node === "string") return node;
    const children = render(node.children, `${key}-`);
    switch (node.type) {
      case "bold":
        return <strong key={key}>{children}</strong>;
      case "italic":
        return <em key={key}>{children}</em>;
      case "underline":
        return <u key={key}>{children}</u>;
      case "highlight":
        return <mark key={key}>{children}</mark>;
      case "size":
        return <span key={key} className={`text-${node.size}`}>{children}</span>;
      case "link": {
        const external = /^https?:/i.test(node.href);
        return (
          <a key={key} href={node.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {children}
          </a>
        );
      }
    }
  });
}

export default function InlineText({ text }: { text: string }) {
  return <>{render(parseInline(text), "i")}</>;
}
