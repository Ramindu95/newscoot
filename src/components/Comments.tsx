"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { FiChevronDown } from "react-icons/fi";
import { authorInitials, formatDate, formatTime } from "@/lib/data";
import { isGuestToken, type CommentThread } from "@/lib/comments";

type Viewer = { id: string; name: string; hasAvatar: boolean };
const guestStorageKey = "dailykeeper_comment_guest";
let memoryGuestToken = "";

function guestToken() {
  try {
    const existing = localStorage.getItem(guestStorageKey);
    if (existing && isGuestToken(existing)) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(guestStorageKey, created);
    return created;
  } catch {
    if (!memoryGuestToken) memoryGuestToken = crypto.randomUUID();
    return memoryGuestToken;
  }
}

function guestHeaders() {
  return { "x-comment-guest": guestToken() };
}

function Portrait({ name, src, anonymous }: { name: string; src: string | null; anonymous: boolean }) {
  if (src) return <img className="comment-avatar" src={src} alt="" width={40} height={40} />;
  return <span className={`comment-avatar ${anonymous ? "is-guest" : ""}`} aria-hidden="true">{anonymous ? "?" : authorInitials(name) || "?"}</span>;
}

function CommentForm({
  storySlug,
  parentId,
  viewer,
  onDone,
  onCancel,
}: {
  storySlug: string;
  parentId?: string;
  viewer: Viewer | null;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [anonymous, setAnonymous] = useState(!viewer);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const identityRef = useRef<HTMLDivElement>(null);
  const postingAsGuest = !viewer || anonymous;

  useEffect(() => {
    if (!identityOpen) return;
    function close(event: MouseEvent) {
      if (!identityRef.current?.contains(event.target as Node)) setIdentityOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setIdentityOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [identityOpen]);

  async function post(text: string) {
    const comment = text.trim();
    if (!comment || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...guestHeaders() },
        body: JSON.stringify({
          storySlug,
          parentId: parentId ?? null,
          body: comment,
          anonymous: postingAsGuest,
          authorName: postingAsGuest ? name : undefined,
          guestToken: postingAsGuest ? guestToken() : undefined,
          company: "",
        }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Unable to post the comment.");
        return;
      }
      setBody("");
      setName("");
      onDone();
    } catch {
      setError("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void post(body);
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      <div className="comment-composer">
        {viewer && (
          <div className="comment-as" ref={identityRef}>
            <button type="button" aria-haspopup="listbox" aria-expanded={identityOpen} onClick={() => setIdentityOpen((open) => !open)}>
              {anonymous ? <span className="comment-as-avatar" aria-hidden="true">A</span> : <Portrait name={viewer.name} src={viewer.hasAvatar ? `/api/avatars/${viewer.id}` : null} anonymous={false} />}
              <span>{anonymous ? "Anonymous" : viewer.name}</span>
              <FiChevronDown aria-hidden="true" />
            </button>
            {identityOpen && (
              <ul className="comment-as-menu" role="listbox" aria-label="Comment as">
                <li>
                  <button type="button" role="option" aria-selected={!anonymous} onClick={() => { setAnonymous(false); setIdentityOpen(false); }}>
                    <Portrait name={viewer.name} src={viewer.hasAvatar ? `/api/avatars/${viewer.id}` : null} anonymous={false} />
                    <span>{viewer.name}</span>
                  </button>
                </li>
                <li>
                  <button type="button" role="option" aria-selected={anonymous} onClick={() => { setAnonymous(true); setIdentityOpen(false); }}>
                    <span className="comment-as-avatar" aria-hidden="true">A</span>
                    <span>Anonymous</span>
                  </button>
                </li>
              </ul>
            )}
          </div>
        )}
        {postingAsGuest && (
          <label className="comment-name">
            <span className="visually-hidden">Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Name, or leave blank for Anonymous" autoComplete="nickname" />
          </label>
        )}
        <label className="comment-body">
          <span className="visually-hidden">{parentId ? "Reply" : "Comment"}</span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || busy) return;
              const text = event.currentTarget.value;
              if (!text.trim()) return;
              event.preventDefault();
              void post(text);
            }}
            required
            maxLength={2000}
            rows={parentId ? 3 : 4}
            placeholder={parentId ? "Write a reply" : "Join the discussion"}
          />
        </label>
      </div>
      <input className="comment-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" name="company" defaultValue="" />
      {error && <p className="comment-error" role="alert">{error}</p>}
      <div className="comment-actions">
        <button type="submit" disabled={busy}>{busy ? "Posting…" : parentId ? "Post reply" : "Post comment"}</button>
        {onCancel && <button type="button" className="comment-cancel" onClick={onCancel}>Cancel</button>}
        {!viewer && !parentId && <Link href={`/login?next=/article/${storySlug}`}>Sign in to use your name and picture</Link>}
      </div>
    </form>
  );
}

export default function Comments({ storySlug }: { storySlug: string }) {
  const [threads, setThreads] = useState<CommentThread[] | null>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const [commentsResponse, sessionResponse] = await Promise.all([
      fetch(`/api/comments?story=${encodeURIComponent(storySlug)}`, { cache: "no-store", headers: guestHeaders() }),
      fetch("/api/session", { credentials: "same-origin", cache: "no-store" }),
    ]);
    if (!commentsResponse.ok) throw new Error("Unable to load comments.");
    const comments = await commentsResponse.json() as { comments: CommentThread[] };
    const session = sessionResponse.ok ? await sessionResponse.json() as { user: Viewer } : null;
    setThreads(comments.comments);
    setViewer(session?.user ?? null);
  }

  useEffect(() => {
    let active = true;
    load().catch(() => {
      if (active) setError("Comments could not be loaded.");
    });
    return () => { active = false; };
  }, [storySlug]);

  async function save(id: string, body: string) {
    const response = await fetch(`/api/comments/${id}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...guestHeaders() },
      body: JSON.stringify({ body }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      setError(payload.error ?? "Unable to edit the comment.");
      return false;
    }
    await load();
    return true;
  }

  async function remove(id: string) {
    const response = await fetch(`/api/comments/${id}`, { method: "DELETE", credentials: "same-origin", headers: guestHeaders() });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      setError(payload.error ?? "Unable to remove the comment.");
      return;
    }
    await load();
  }

  const count = threads?.reduce((sum, thread) => sum + 1 + thread.replies.length, 0) ?? 0;

  return (
    <section className="comments" aria-labelledby="comments-title">
      <h2 id="comments-title">Comments {threads ? <span>{count}</span> : null}</h2>
      {error && <p className="comment-error" role="alert">{error}</p>}
      {threads === null ? <p className="muted">Loading comments…</p> : threads.length === 0 ? <p className="muted">Be the first to comment.</p> : (
        <ol className="comment-list">
          {threads.map((comment) => (
            <li key={comment.id}>
              <CommentItem comment={comment} onReply={() => setReplyTo(comment.id)} onDelete={() => remove(comment.id)} onSave={(body) => save(comment.id, body)} />
              {comment.replies.length > 0 && (
                <ol className="comment-replies">
                  {comment.replies.map((reply) => (
                    <li key={reply.id}>
                      <CommentItem comment={reply} onDelete={() => remove(reply.id)} onSave={(body) => save(reply.id, body)} />
                    </li>
                  ))}
                </ol>
              )}
              {replyTo === comment.id && (
                <CommentForm
                  storySlug={storySlug}
                  parentId={comment.id}
                  viewer={viewer}
                  onCancel={() => setReplyTo(null)}
                  onDone={() => {
                    setReplyTo(null);
                    load().catch(() => setError("Comments could not be loaded."));
                  }}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      {threads !== null && replyTo === null && (
        <CommentForm
          key={viewer?.id ?? "guest"}
          storySlug={storySlug}
          viewer={viewer}
          onDone={() => { load().catch(() => setError("Comments could not be loaded.")); }}
        />
      )}
    </section>
  );
}

function CommentItem({ comment, onReply, onDelete, onSave }: {
  comment: CommentThread | CommentThread["replies"][number];
  onReply?: () => void;
  onDelete: () => void;
  onSave: (body: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [busy, setBusy] = useState(false);

  return (
    <article className="comment">
      <Portrait name={comment.authorName} src={comment.avatarUrl} anonymous={comment.anonymous} />
      <div>
        <header>
          <strong>{comment.authorName}</strong>
          <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)} · {formatTime(comment.createdAt)} UTC</time>
          {comment.edited && <span className="comment-edited">Edited</span>}
        </header>
        {editing ? (
          <form
            className="comment-edit"
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              const saved = await onSave(draft);
              setBusy(false);
              if (saved) setEditing(false);
            }}
          >
            <textarea aria-label="Edit comment" value={draft} maxLength={2000} required onChange={(event) => setDraft(event.target.value)} />
            <div className="comment-edit-actions">
              <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
              <button type="button" disabled={busy} onClick={() => { setDraft(comment.body); setEditing(false); }}>Cancel</button>
            </div>
          </form>
        ) : <p>{comment.body}</p>}
        {!editing && (
          <div className="comment-item-actions">
            {onReply && <button type="button" onClick={onReply}>Reply</button>}
            {comment.canEdit && <button type="button" onClick={() => { setDraft(comment.body); setEditing(true); }}>Edit</button>}
            {comment.canDelete && <button type="button" onClick={onDelete}>Remove</button>}
          </div>
        )}
      </div>
    </article>
  );
}
