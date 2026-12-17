"use client";

import { useEffect, useState } from "react";

// Stores the visitor's choice under "cookie-consent" ("all" or "essential").
// Load ad and analytics scripts only when it equals "all" (for visitors who need to consent).
export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem("cookie-consent")) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  function choose(value: "all" | "essential") {
    try {
      localStorage.setItem("cookie-consent", value);
    } catch {}
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="cookie" role="dialog" aria-label="Cookie preferences">
      <p>
        We use cookies to keep the site working and, with your permission, to measure traffic and show ads. See our{" "}
        <a href="/privacy">privacy policy</a>.
      </p>
      <div className="cookie-actions">
        <button type="button" onClick={() => choose("essential")}>Essential only</button>
        <button type="button" className="primary" onClick={() => choose("all")}>Accept all</button>
      </div>
    </div>
  );
}
