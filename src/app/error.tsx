"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="listing error-page">
      <p className="error-kicker">Something went wrong</p>
      <h1 className="page-title">We couldn’t load this page.</h1>
      <p className="muted">Try again, or head back to the latest stories.</p>
      <div className="error-actions">
        <button type="button" onClick={reset}>Try again</button>
        <a href="/">Go to homepage</a>
      </div>
    </main>
  );
}
