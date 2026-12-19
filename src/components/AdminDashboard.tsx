"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  FiActivity, FiArrowUpRight, FiCheck, FiChevronDown, FiClock, FiEdit3,
  FiBold, FiEye, FiFileText, FiImage, FiItalic, FiLayers, FiLink, FiMail, FiPlus, FiUsers, FiSearch, FiSettings, FiTag, FiTrendingUp, FiTrash2,
  FiUnderline, FiX,
} from "react-icons/fi";
import ArticleBlocks, { Toc } from "@/components/ArticleBlocks";
import ThemeToggle from "@/components/ThemeToggle";
import { discoveryChecks } from "@/lib/discoverability";
import type { Block } from "@/lib/data";
import { isHomeSlot, type HomeSlot } from "@/lib/home";
import { bodyImageSlots, formatMediaMarker, parseStoryBody, updateBodyImageSlot, type BodyImageSlot } from "@/lib/story-body";
import {
  LONG_FORM_DEK_PLACEHOLDER,
  LONG_FORM_STORY_TEMPLATE,
  LONG_FORM_TITLE_PLACEHOLDER,
  LONG_FORM_TOPIC_PLACEHOLDER,
} from "@/lib/story-template";
import { safeHref } from "@/lib/inline-format";
import { canonicalTags } from "@/lib/taxonomy";

const BODY_SNIPPETS = {
  heading: "*17. [Extra heading]*\n[Content]\n\n",
  list: "- First point\n- Second point\n- Third point\n\n",
  table: "Topic\tOption A\tOption B\nRow 1\t…\t…\nRow 2\t…\t…\n\n",
  faq: "*Q: [Another question]?*\n*A: [Answer]*\n\n",
  media: "*Image N — Publicly Usable:*\n[Description + CC0 source]\n[[media:ID|Alt text|Caption|Credit]]\n\n",
  starter: LONG_FORM_STORY_TEMPLATE,
} as const;

type Status = "Published" | "In review" | "Draft";
type AdminSection = { slug: string; name: string };
type AdminStory = {
  id: string;
  slug?: string;
  title: string;
  dek?: string;
  body?: string;
  section: string;
  author: string;
  updatedAt: string;
  views: number;
  status: Status;
  developing?: boolean;
  imageId?: number | null;
  tags?: string[];
  photoData?: string;
  photoName?: string;
  photoAlt?: string;
  photoCaption?: string;
  photoCredit?: string;
  seoTitle?: string;
  seoDescription?: string;
  homeSlot?: HomeSlot;
  aiAssisted?: boolean;
  sources?: SourceDraft[];
  liveUpdates?: LiveDraft[];
};
type SourceDraft = { title: string; publisher: string; url: string };
type LiveDraft = { at: string; text: string };
type View = "Overview" | "Stories" | "Review queue" | "Sections" | "Tags" | "Media" | "Authors" | "Messages" | "Settings";
type TagRecord = { slug: string; name: string; storyCount: number };
type ContactMessage = { id: string; email: string; subject: string; message: string; is_read: boolean; created_at: string };
type AuthorRecord = { slug: string; name: string; bio: string; role: string; expertise: string; story_count: number };
type AuthState = "checking" | "signed-out" | "signed-in" | "reader" | "error";
type MediaEntry = { id: string; filename: string; mime_type: string; alt_text: string; credit: string; caption: string; used_by_stories: number };
type AdminUser = { id: string; email: string; name: string; role: "admin" | "editor" };
type ApiStory = {
  slug: string; title: string; dek: string; body: Block[]; section_slug: string | null;
  section_name: string | null; author_slug: string | null; author_name: string | null;
  published_at: string | null; updated_at: string; read_time: string; status: "draft" | "in_review" | "published";
  developing: boolean; tags: string[]; views: number | string; image_id: number | string | null;
  image_name: string | null; image_alt: string | null; image_credit: string | null;
  image_caption: string | null; ai_assisted: boolean; sources: SourceDraft[];
  live_updates: LiveDraft[] | null; seo_title: string | null; seo_description: string | null; home_slot: string | null;
};
function blocksToText(body: Block[]) {
  return body.map((block) => {
    if (block.type === "h2") return `## ${block.text}`;
    if (block.type === "list") return block.items.map((item) => `- ${item}`).join("\n");
    if (block.type === "quote") return `> ${block.text}${block.cite ? ` | ${block.cite}` : ""}`;
    if (block.type === "image") {
      return formatMediaMarker({ mediaId: block.mediaId, alt: block.alt ?? "", caption: block.caption ?? "", credit: block.credit ?? "" });
    }
    if (block.type === "table") {
      const header = `| ${block.headers.join(" | ")} |`;
      const divider = `| ${block.headers.map(() => "---").join(" | ")} |`;
      const rows = block.rows.map((row) => `| ${row.join(" | ")} |`);
      return [block.caption ? `*${block.caption}*` : "", header, divider, ...rows].filter(Boolean).join("\n");
    }
    if (block.type === "faq") {
      return block.items.map((item) => `*Q: ${item.question}*\n*A: ${item.answer}*`).join("\n\n");
    }
    return block.text;
  }).join("\n\n");
}

function fromApiStory(story: ApiStory): AdminStory {
  const bodyText = blocksToText(story.body ?? []);
  return {
    id: story.slug,
    slug: story.slug,
    title: story.title,
    dek: story.dek,
    body: bodyText,
    section: story.section_name ?? "Unassigned",
    author: story.author_name ?? story.author_slug ?? "Editorial Desk",
    updatedAt: story.updated_at,
    views: Number(story.views),
    status: story.status === "in_review" ? "In review" : story.status === "published" ? "Published" : "Draft",
    developing: story.developing,
    imageId: story.image_id == null ? null : Number(story.image_id),
    photoData: story.image_id ? `/api/admin/media/${story.image_id}` : undefined,
    photoName: story.image_name ?? undefined,
    photoAlt: story.image_alt ?? undefined,
    photoCredit: story.image_credit ?? undefined,
    photoCaption: story.image_caption ?? undefined,
    seoTitle: story.seo_title ?? undefined,
    seoDescription: story.seo_description ?? undefined,
    homeSlot: isHomeSlot(story.home_slot) ? story.home_slot : "auto",
    aiAssisted: story.ai_assisted,
    tags: story.tags ?? [],
    sources: story.sources ?? [],
    liveUpdates: story.live_updates ?? [],
  };
}

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, credentials: "same-origin", cache: "no-store" });
  const payload = await response.json().catch(() => ({} as { error?: string }));
  if (!response.ok) {
    throw new Error(
      typeof payload.error === "string" && payload.error
        ? payload.error
        : `Request failed (${response.status}). Try again in a moment.`,
    );
  }
  return payload as T;
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function sectionSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function StatusLabel({ status }: { status: Status }) {
  return <span className={`admin-status status-${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span>;
}

/** Wraps (or unwraps) the selected text in inline formatting markers, line by line. */
function wrapSelection(
  textarea: HTMLTextAreaElement | null,
  value: string,
  setValue: (next: string) => void,
  before: string,
  after: string,
  placeholder: string,
) {
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = value.slice(start, end);

  let next: string;
  let selectFrom: number;
  let selectTo: number;
  if (selected && value.slice(start - before.length, start) === before && value.slice(end, end + after.length) === after) {
    next = value.slice(0, start - before.length) + selected + value.slice(end + after.length);
    selectFrom = start - before.length;
    selectTo = selectFrom + selected.length;
  } else {
    const body = selected || placeholder;
    // Markers cannot span blank lines (that splits paragraphs), so wrap each line on its own.
    const wrapped = body.split("\n").map((line) => {
      const match = line.match(/^(\s*)(.*?)(\s*)$/);
      return match && match[2] ? `${match[1]}${before}${match[2]}${after}${match[3]}` : line;
    }).join("\n");
    next = value.slice(0, start) + wrapped + value.slice(end);
    selectFrom = start + (selected.includes("\n") ? 0 : before.length);
    selectTo = start + wrapped.length - (selected.includes("\n") ? 0 : after.length);
  }
  setValue(next);
  requestAnimationFrame(() => {
    textarea.focus();
    textarea.setSelectionRange(selectFrom, selectTo);
  });
}

function insertAtCursor(
  textarea: HTMLTextAreaElement | null,
  value: string,
  snippet: string,
  setValue: (next: string) => void,
) {
  if (!textarea) {
    setValue(`${value}${value.endsWith("\n") || !value ? "" : "\n\n"}${snippet}`);
    return;
  }
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
  setValue(next);
  requestAnimationFrame(() => {
    textarea.focus();
    const cursor = start + snippet.length;
    textarea.setSelectionRange(cursor, cursor);
  });
}

function AdsSwitch({ enabled, busy, disabled, onToggle }: { enabled: boolean; busy: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`admin-ads-switch${enabled ? " is-on" : ""}`}
      role="switch"
      aria-checked={enabled}
      aria-label={enabled ? "Hide advertisement banners" : "Show advertisement banners"}
      disabled={disabled || busy}
      onClick={onToggle}
    >
      <span />
    </button>
  );
}

export default function AdminDashboard() {
  const [records, setRecords] = useState<AdminStory[]>([]);
  const [sections, setSections] = useState<AdminSection[]>([]);
  const [mediaRecords, setMediaRecords] = useState<MediaEntry[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [authorRecords, setAuthorRecords] = useState<AuthorRecord[]>([]);
  const [authorDraft, setAuthorDraft] = useState<AuthorRecord | null>(null);
  const [authorBusy, setAuthorBusy] = useState(false);
  const [openMessageId, setOpenMessageId] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeView, setActiveView] = useState<View>("Overview");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminStory | null>(null);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSectionSlug, setEditingSectionSlug] = useState<string | null>(null);
  const [pendingSectionDelete, setPendingSectionDelete] = useState<AdminSection | null>(null);
  const [sectionName, setSectionName] = useState("");
  const [title, setTitle] = useState("");
  const [dek, setDek] = useState("");
  const [articleBody, setArticleBody] = useState("");
  const deferredBody = useDeferredValue(articleBody);
  const deferredTitle = useDeferredValue(title);
  const deferredDek = useDeferredValue(dek);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [section, setSection] = useState("news");
  const [author, setAuthor] = useState("Editorial Desk");
  const [tagList, setTagList] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [catalog, setCatalog] = useState<TagRecord[]>([]);
  const [tagRename, setTagRename] = useState<TagRecord | null>(null);
  const [tagRenameName, setTagRenameName] = useState("");
  const [pendingTagDelete, setPendingTagDelete] = useState<TagRecord | null>(null);
  const [photoData, setPhotoData] = useState("");
  const [imageId, setImageId] = useState<number | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [photoAlt, setPhotoAlt] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoCredit, setPhotoCredit] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [homeSlot, setHomeSlot] = useState<HomeSlot>("auto");
  const [developing, setDeveloping] = useState(false);
  const [aiAssisted, setAiAssisted] = useState(false);
  const [sources, setSources] = useState<SourceDraft[]>([{ title: "", publisher: "", url: "" }]);
  const [liveUpdates, setLiveUpdates] = useState<LiveDraft[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const [mediaName, setMediaName] = useState("");
  const [credit, setCredit] = useState("");
  const [mediaAlt, setMediaAlt] = useState("");
  const [mediaCaption, setMediaCaption] = useState("");
  const [selectedMediaFile, setSelectedMediaFile] = useState<File | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [slotUrls, setSlotUrls] = useState<Record<number, string>>({});
  const [slotBusy, setSlotBusy] = useState<number | null>(null);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [adsBusy, setAdsBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const response = await fetch("/api/admin/session", { credentials: "same-origin", cache: "no-store" });
        if (response.status === 401) {
          if (active) setAuthState("signed-out");
          return;
        }
        if (response.status === 403) {
          if (active) setAuthState("reader");
          return;
        }
        if (!response.ok) throw new Error("Could not check the admin session.");
        const payload = await response.json() as { user: AdminUser };
        const [storyPayload, sectionPayload, tagPayload, settingsPayload] = await Promise.all([
          adminRequest<{ stories: ApiStory[] }>("/api/admin/stories"),
          adminRequest<{ sections: (AdminSection & { story_count: number })[] }>("/api/admin/sections"),
          adminRequest<{ tags: TagRecord[] }>("/api/admin/tags"),
          adminRequest<{ adsEnabled: boolean }>("/api/admin/settings"),
        ]);
        if (!active) return;
        setAdminUser(payload.user);
        setRecords(storyPayload.stories.map(fromApiStory));
        setSections(sectionPayload.sections.map(({ slug, name, story_count }) => ({ slug, name, storyCount: story_count })));
        setCatalog(tagPayload.tags);
        setAdsEnabled(settingsPayload.adsEnabled);
        setAuthState("signed-in");
      } catch {
        if (active) setAuthState("error");
      }
    }
    void checkSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  async function loadAdminData() {
    const [storyPayload, sectionPayload, tagPayload] = await Promise.all([
      adminRequest<{ stories: ApiStory[] }>("/api/admin/stories"),
      adminRequest<{ sections: (AdminSection & { story_count: number })[] }>("/api/admin/sections"),
      adminRequest<{ tags: TagRecord[] }>("/api/admin/tags"),
    ]);
    setRecords(storyPayload.stories.map(fromApiStory));
    setSections(sectionPayload.sections.map(({ slug, name, story_count }) => ({ slug, name, storyCount: story_count })));
    setCatalog(tagPayload.tags);
    // Non-fatal: the unread badge simply stays empty if messages cannot load.
    loadMessages().catch(() => undefined);
  }

  useEffect(() => {
    if (authState === "signed-out") window.location.replace("/login?next=/admin");
  }, [authState]);

  async function signOut() {
    try {
      await adminRequest<{ ok: boolean }>("/api/session", { method: "DELETE" });
    } finally {
      window.location.href = "/";
    }
  }

  async function loadMedia() {
    const payload = await adminRequest<{ media: MediaEntry[] }>("/api/admin/media");
    setMediaRecords(payload.media);
  }

  async function uploadMedia() {
    if (!selectedMediaFile) return;
    setMediaBusy(true);
    try {
      const formData = new FormData();
      formData.set("file", selectedMediaFile);
      formData.set("altText", mediaAlt);
      formData.set("credit", credit);
      formData.set("caption", mediaCaption);
      const payload = await adminRequest<{ media: MediaEntry }>("/api/admin/media", { method: "POST", body: formData });
      setMediaRecords((current) => [payload.media, ...current]);
      setMediaName("");
      setSelectedMediaFile(null);
      setCredit("");
      setMediaAlt("");
      setMediaCaption("");
      setNotice("Image uploaded to the media library.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setMediaBusy(false);
      window.setTimeout(() => setNotice(""), 3000);
    }
  }

  async function loadAuthors() {
    const payload = await adminRequest<{ authors: AuthorRecord[] }>("/api/admin/authors");
    setAuthorRecords(payload.authors);
  }

  async function saveAuthor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authorDraft) return;
    setAuthorBusy(true);
    try {
      const payload = await adminRequest<{ author: AuthorRecord }>("/api/admin/authors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(authorDraft.slug ? { slug: authorDraft.slug } : {}),
          name: authorDraft.name.trim(),
          bio: authorDraft.bio.trim(),
          role: authorDraft.role.trim(),
          expertise: authorDraft.expertise.trim(),
        }),
      });
      setAuthorRecords((current) => {
        const rest = current.filter((entry) => entry.slug !== payload.author.slug);
        return [...rest, payload.author].sort((a, b) => a.name.localeCompare(b.name));
      });
      setAuthorDraft(null);
      setNotice("Author profile saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to save author.");
    } finally {
      setAuthorBusy(false);
      window.setTimeout(() => setNotice(""), 4000);
    }
  }

  async function loadMessages() {
    const payload = await adminRequest<{ messages: ContactMessage[] }>("/api/admin/messages");
    setMessages(payload.messages);
  }

  async function setMessageRead(item: ContactMessage, read: boolean) {
    setMessages((current) => current.map((entry) => (entry.id === item.id ? { ...entry, is_read: read } : entry)));
    try {
      await adminRequest(`/api/admin/messages/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read }),
      });
    } catch (error) {
      setMessages((current) => current.map((entry) => (entry.id === item.id ? { ...entry, is_read: item.is_read } : entry)));
      setNotice(error instanceof Error ? error.message : "Unable to update message.");
      window.setTimeout(() => setNotice(""), 3000);
    }
  }

  function toggleMessage(item: ContactMessage) {
    const opening = openMessageId !== item.id;
    setOpenMessageId(opening ? item.id : null);
    if (opening && !item.is_read) void setMessageRead(item, true);
  }

  async function deleteMessage(item: ContactMessage) {
    if (!window.confirm(`Delete the message "${item.subject}" from ${item.email}?`)) return;
    try {
      await adminRequest(`/api/admin/messages/${item.id}`, { method: "DELETE" });
      setMessages((current) => current.filter((entry) => entry.id !== item.id));
      setNotice("Message deleted.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to delete message.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function deleteMedia(item: MediaEntry) {
    const warning = item.used_by_stories ? ` This image is used by ${item.used_by_stories} story/stories and those stories will lose the image.` : "";
    if (!window.confirm(`Delete ${item.filename}?${warning}`)) return;
    try {
      await adminRequest(`/api/admin/media/${item.id}`, { method: "DELETE" });
      setMediaRecords((current) => current.filter((media) => media.id !== item.id));
      setNotice("Image deleted from the media library.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to delete image.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  function navigateTo(view: View) {
    setActiveView(view);
    if (view === "Media") {
      loadMedia().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Unable to load media."));
    }
    if (view === "Authors") {
      loadAuthors().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Unable to load authors."));
    }
    if (view === "Messages") {
      loadMessages().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Unable to load messages."));
    }
  }

  const filteredRecords = useMemo(() => {
    const source = activeView === "Review queue"
      ? records.filter((record) => record.status !== "Published")
      : records;
    const term = query.trim().toLowerCase();
    return source.filter((record) => !term || `${record.title} ${record.section} ${record.author}`.toLowerCase().includes(term));
  }, [activeView, query, records]);
  const filteredSections = useMemo(() => {
    const term = query.trim().toLowerCase();
    return sections.filter((item) => `${item.name} ${item.slug}`.toLowerCase().includes(term));
  }, [query, sections]);
  const filteredTags = useMemo(() => {
    const term = query.trim().toLowerCase();
    return catalog.filter((item) => `${item.name} ${item.slug}`.toLowerCase().includes(term));
  }, [query, catalog]);
  const tagSuggestions = catalog.filter((item) => {
    const term = tagDraft.trim().toLowerCase();
    return term && item.name.toLowerCase().includes(term) && !tagList.includes(item.name);
  }).slice(0, 6);
  const previewBody = useMemo(() => parseStoryBody(deferredBody), [deferredBody]);
  const imageSlots = useMemo(() => bodyImageSlots(articleBody), [articleBody]);
  const readyImageSlots = imageSlots.filter((slot) => slot.mediaId > 0).length;

  function formatBody(kind: "bold" | "italic" | "underline" | "highlight" | "small" | "large" | "xlarge" | "link") {
    const textarea = bodyTextareaRef.current;
    if (kind === "link") {
      const raw = window.prompt("Link address (https://…, mailto:…, or a /site/path)", "https://");
      if (raw === null) return;
      const href = safeHref(raw);
      if (!href) {
        setNotice("Use a full link that starts with https://, mailto:, or /.");
        window.setTimeout(() => setNotice(""), 4000);
        return;
      }
      wrapSelection(textarea, articleBody, setArticleBody, "[", `](${href})`, "link text");
      return;
    }
    const markers = {
      bold: ["**", "**"],
      italic: ["_", "_"],
      underline: ["++", "++"],
      highlight: ["==", "=="],
      small: ["{{small:", "}}"],
      large: ["{{large:", "}}"],
      xlarge: ["{{xlarge:", "}}"],
    } as const;
    const [before, after] = markers[kind];
    wrapSelection(textarea, articleBody, setArticleBody, before, after, "text");
  }

  function editImageSlot(index: number, patch: Partial<Pick<BodyImageSlot, "mediaId" | "alt" | "caption" | "credit">>) {
    setArticleBody((current) => {
      const slot = bodyImageSlots(current)[index];
      return slot ? updateBodyImageSlot(current, slot, patch) : current;
    });
  }

  async function storeImageForSlot(index: number, request: () => Promise<{ media: MediaEntry }>) {
    setSlotBusy(index);
    try {
      const payload = await request();
      setMediaRecords((current) => [payload.media, ...current]);
      editImageSlot(index, { mediaId: Number(payload.media.id) });
      setSlotUrls((current) => ({ ...current, [index]: "" }));
      setNotice(`${imageSlots[index]?.label ?? "Image"} added to the story.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to add that image.");
    } finally {
      setSlotBusy(null);
      window.setTimeout(() => setNotice(""), 4000);
    }
  }

  function uploadSlotFile(index: number, file: File) {
    const slot = imageSlots[index];
    const formData = new FormData();
    formData.set("file", file);
    formData.set("altText", slot?.alt.trim() || slot?.note || "");
    formData.set("credit", slot?.credit.trim() ?? "");
    formData.set("caption", slot?.caption.trim() ?? "");
    return storeImageForSlot(index, () => adminRequest<{ media: MediaEntry }>("/api/admin/media", { method: "POST", body: formData }));
  }

  function importSlotUrl(index: number) {
    const slot = imageSlots[index];
    const url = (slotUrls[index] ?? "").trim();
    if (!url) return;
    return storeImageForSlot(index, () => adminRequest<{ media: MediaEntry }>("/api/admin/media/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, altText: slot?.alt.trim() || slot?.note || "", credit: slot?.credit.trim() ?? "", caption: slot?.caption.trim() ?? "" }),
    }));
  }
  const previewSectionName = sections.find((item) => item.slug === section)?.name ?? section;
  const previewImageSrc = photoData || (imageId ? `/api/admin/media/${imageId}` : "");
  const publishedCount = records.filter((record) => record.status === "Published").length;
  const reviewCount = records.filter((record) => record.status === "In review").length;
  const draftCount = records.filter((record) => record.status === "Draft").length;
  const totalViews = records.reduce((sum, record) => sum + record.views, 0);
  const needsAttention = records.filter((record) => record.status !== "Published").slice(0, 3);
  const developingStory = records.find((record) => record.developing && record.status === "Published");

  async function updateStatus(id: string, status: Status) {
    try {
      await adminRequest(`/api/admin/stories/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: status === "In review" ? "in_review" : status.toLowerCase() }),
      });
      await loadAdminData();
      setNotice(status === "Published" ? "Story published." : status === "In review" ? "Story submitted for review." : "Story returned to drafts.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to update story status.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  function openEditor(record?: AdminStory) {
    const isNew = !record;
    setEditingId(record?.id ?? null);
    setTitle(record?.title ?? (isNew ? LONG_FORM_TITLE_PLACEHOLDER : ""));
    setDek(record?.dek ?? (isNew ? LONG_FORM_DEK_PLACEHOLDER : ""));
    setArticleBody(record?.body ?? (isNew ? LONG_FORM_STORY_TEMPLATE : ""));
    setSection(sections.find((item) => item.name === record?.section)?.slug ?? sections[0]?.slug ?? "");
    setAuthor(record?.author ?? "Editorial Desk");
    setTagList(record?.tags ?? (isNew ? [LONG_FORM_TOPIC_PLACEHOLDER] : []));
    setTagDraft("");
    setPhotoData(record?.photoData ?? "");
    setImageId(record?.imageId ?? null);
    setPhotoName(record?.photoName ?? "");
    setPhotoAlt(record?.photoAlt ?? (isNew ? "Featured image — describe the scene for accessibility" : ""));
    setPhotoCaption(record?.photoCaption ?? "");
    setPhotoCredit(record?.photoCredit ?? (isNew ? "Pixabay / Pexels / Wikimedia — verify CC0 before publish" : ""));
    setSeoTitle(record?.seoTitle ?? "");
    setSeoDescription(record?.seoDescription ?? "");
    setHomeSlot(record?.homeSlot ?? "auto");
    setDeveloping(record?.developing ?? false);
    setAiAssisted(record?.aiAssisted ?? false);
    setSources(record?.sources?.length ? record.sources : [{ title: "", publisher: "", url: "" }]);
    setLiveUpdates(record?.liveUpdates ?? []);
    setModalOpen(true);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await adminRequest(`/api/admin/stories/${encodeURIComponent(pendingDelete.id)}`, { method: "DELETE" });
      setRecords((current) => current.filter((record) => record.id !== pendingDelete.id));
      setNotice("Article deleted.");
      setPendingDelete(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to delete article.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  function openSectionEditor(item?: AdminSection) {
    setEditingSectionSlug(item?.slug ?? null);
    setSectionName(item?.name ?? "");
    setSectionModalOpen(true);
  }

  async function saveSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = sectionName.trim();
    const slug = sectionSlug(name);
    if (!name || !slug) return;
    if (sections.some((item) => item.slug === slug && item.slug !== editingSectionSlug)) {
      setNotice("A section with that name already exists.");
      return;
    }

    try {
      const currentIndex = sections.findIndex((item) => item.slug === editingSectionSlug);
      const sortOrder = currentIndex < 0 ? sections.length * 10 : currentIndex * 10;
      const body = JSON.stringify({ slug, name, sortOrder });
      await adminRequest(editingSectionSlug
        ? `/api/admin/sections/${encodeURIComponent(editingSectionSlug)}`
        : "/api/admin/sections", {
          method: editingSectionSlug ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
      await loadAdminData();
      setNotice(editingSectionSlug ? "Section updated." : "Section added.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to save section.");
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }

    setSectionModalOpen(false);
    setEditingSectionSlug(null);
    setSectionName("");
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function confirmDeleteSection() {
    if (!pendingSectionDelete) return;
    try {
      await adminRequest(`/api/admin/sections/${encodeURIComponent(pendingSectionDelete.slug)}`, { method: "DELETE" });
      await loadAdminData();
      setNotice("Section removed. Its stories are now unassigned.");
      setPendingSectionDelete(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to remove section.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  function addTagNames(names: string[]) {
    const prepared = canonicalTags([...tagList, ...names], catalog.map((item) => item.name));
    if (!prepared.ok) {
      setNotice(prepared.error);
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    setTagList(prepared.tags);
    setTagDraft("");
  }

  async function renameTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tagRename) return;
    try {
      await adminRequest(`/api/admin/tags/${encodeURIComponent(tagRename.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tagRenameName }),
      });
      await loadAdminData();
      setTagRename(null);
      setNotice("Tag renamed on every story that uses it.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to rename tag.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function confirmDeleteTag() {
    if (!pendingTagDelete) return;
    try {
      await adminRequest(`/api/admin/tags/${encodeURIComponent(pendingTagDelete.slug)}`, { method: "DELETE" });
      await loadAdminData();
      setPendingTagDelete(null);
      setNotice("Tag removed from its stories.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to remove tag.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function saveStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status: Status = submitter?.value === "Published" ? "Published" : submitter?.value === "In review" ? "In review" : "Draft";
    const preparedTags = canonicalTags([...tagList, tagDraft], catalog.map((item) => item.name));
    if (!preparedTags.ok) {
      setNotice(preparedTags.error);
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    if (status === "Published" && !section) {
      setNotice("Choose a section before publishing.");
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    try {
      let savedImageId = imageId;
      if (photoData.startsWith("data:")) {
        const imageBlob = await (await fetch(photoData)).blob();
        const imageFile = new File([imageBlob], photoName || "story-image", { type: imageBlob.type });
        const formData = new FormData();
        formData.set("file", imageFile);
        formData.set("altText", photoAlt.trim());
        formData.set("credit", photoCredit.trim());
        formData.set("caption", photoCaption.trim());
        const uploaded = await adminRequest<{ media: { id: number | string } }>("/api/admin/media", { method: "POST", body: formData });
        savedImageId = Number(uploaded.media.id);
      } else if (savedImageId && photoData) {
        await adminRequest(`/api/admin/media/${savedImageId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ altText: photoAlt.trim(), credit: photoCredit.trim(), caption: photoCaption.trim() }),
        });
      }

      const authorSlug = sectionSlug(author) || "editorial-desk";
      if (authorSlug !== "editorial-desk") {
        await adminRequest("/api/admin/authors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: authorSlug, name: author.trim() }),
        });
      }

      const parsedBody = parseStoryBody(articleBody);
      const body = parsedBody.filter((block) => block.type !== "image" || block.mediaId > 0);
      const skippedImages = parsedBody.filter((block) => block.type === "image" && block.mediaId <= 0).length;
      if (skippedImages) {
        setNotice(`Saved without ${skippedImages} empty image spot(s). Add them under Article images, then save again.`);
        window.setTimeout(() => setNotice(""), 5000);
      }

      const payload = {
        title: trimmedTitle,
        dek: dek.trim(),
        body,
        sectionSlug: section || null,
        authorSlug,
        status: status === "In review" ? "in_review" : status.toLowerCase(),
        tags: preparedTags.tags,
        imageId: savedImageId,
        imageCaption: photoCaption.trim() || null,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
        homeSlot,
        developing,
        aiAssisted,
        liveUpdates: liveUpdates.map((update) => ({ at: update.at, text: update.text.trim() })).filter((update) => update.text),
        sources: sources
          .map((source) => ({ title: source.title.trim(), publisher: source.publisher.trim(), url: source.url.trim() }))
          .filter((source) => source.title && source.publisher && source.url),
      };
      await adminRequest(editingId ? `/api/admin/stories/${encodeURIComponent(editingId)}` : "/api/admin/stories", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await loadAdminData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to save story.");
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    setTitle("");
    setDek("");
    setArticleBody("");
    setSection(sections[0]?.slug ?? "");
    setAuthor("Editorial Desk");
    setTagList([]);
    setTagDraft("");
    setPhotoData("");
    setImageId(null);
    setPhotoName("");
    setPhotoAlt("");
    setPhotoCaption("");
    setPhotoCredit("");
    setSeoTitle("");
    setSeoDescription("");
    setHomeSlot("auto");
    setDeveloping(false);
    setAiAssisted(false);
    setSources([{ title: "", publisher: "", url: "" }]);
    setLiveUpdates([]);
    setModalOpen(false);
    setEditingId(null);
    setActiveView("Stories");
    setNotice(editingId
      ? `Article updated as ${status.toLowerCase()}.`
      : status === "Published" ? "Story published." : status === "In review" ? "Story submitted to the review queue." : "Draft saved.");
    window.setTimeout(() => setNotice(""), 3000);
  }

  function attachPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Choose an image file to attach.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setNotice("Choose an image smaller than 10 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoData(reader.result);
        setImageId(null);
        setPhotoName(file.name);
      }
    };
    reader.onerror = () => setNotice("The image could not be opened.");
    reader.readAsDataURL(file);
  }

  const isAdmin = adminUser?.role === "admin";

  async function toggleAds() {
    if (!isAdmin || adsBusy) return;
    const next = !adsEnabled;
    setAdsEnabled(next);
    setAdsBusy(true);
    try {
      const payload = await adminRequest<{ adsEnabled: boolean }>("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adsEnabled: next }),
      });
      setAdsEnabled(payload.adsEnabled);
      setNotice(payload.adsEnabled ? "Advertisement banners are visible." : "Advertisement banners are hidden.");
    } catch (error) {
      setAdsEnabled(!next);
      setNotice(error instanceof Error ? error.message : "Unable to update advertisements.");
    } finally {
      setAdsBusy(false);
      window.setTimeout(() => setNotice(""), 3000);
    }
  }
  const deskDate = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const latestLiveUpdate = [...(developingStory?.liveUpdates ?? [])].sort((a, b) => b.at.localeCompare(a.at))[0];

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordBusy(true);
    try {
      await adminRequest("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to change password.");
    } finally {
      setPasswordBusy(false);
      window.setTimeout(() => setNotice(""), 3000);
    }
  }

  const navItems: { label: View; icon: typeof FiActivity; count?: number }[] = [
    { label: "Overview", icon: FiActivity },
    { label: "Stories", icon: FiFileText },
    { label: "Review queue", icon: FiCheck, count: reviewCount + draftCount },
    { label: "Sections", icon: FiLayers, count: sections.length },
    { label: "Tags", icon: FiTag, count: catalog.length },
    { label: "Media", icon: FiImage },
    { label: "Authors", icon: FiUsers },
    { label: "Messages", icon: FiMail, count: messages.filter((entry) => !entry.is_read).length || undefined },
  ];

  if (authState === "checking") {
    return <main className="admin-auth-screen"><div className="admin-auth-panel"><span className="admin-brand-mark">N</span><p>Checking editorial access…</p></div></main>;
  }

  if (authState === "error") {
    return <main className="admin-auth-screen"><div className="admin-auth-panel"><span className="admin-brand-mark">N</span><h1>Workspace unavailable</h1><p>Unable to connect to the editorial API. Check the database and try again.</p><button type="button" className="admin-primary-button" onClick={() => window.location.reload()}>Retry connection</button></div></main>;
  }

  if (authState === "signed-out") {
    return <main className="admin-auth-screen"><div className="admin-auth-panel"><span className="admin-brand-mark">N</span><p>Redirecting to sign in…</p></div></main>;
  }

  if (authState === "reader") {
    return (
      <main className="admin-auth-screen">
        <div className="admin-auth-panel">
          <Link href="/" className="admin-brand" aria-label="newscoot home"><span className="admin-brand-mark">N</span><span>news<span>coot</span></span></Link>
          <h1>Editorial access required</h1>
          <p>This account can read newscoot. The dashboard is for admin and editor accounts.</p>
          <Link href="/" className="admin-primary-button">Back to site</Link>
          <button type="button" className="admin-login-back" onClick={signOut}>Sign out</button>
        </div>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link href="/" className="admin-brand" aria-label="newscoot home">
          <span className="admin-brand-mark">N</span>
          <span>news<span>coot</span></span>
        </Link>
        <div className="admin-workspace"><span className="workspace-dot" /> EDITORIAL WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {navItems.map(({ label, icon: Icon, count }) => (
            <button key={label} type="button" className={activeView === label ? "active" : ""} onClick={() => navigateTo(label)}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
              {count ? <span className="admin-nav-count">{count}</span> : null}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-ads-toggle">
            <span>Advertisements</span>
            <AdsSwitch enabled={adsEnabled} busy={adsBusy} disabled={!isAdmin} onToggle={() => { void toggleAds(); }} />
          </div>
          <button type="button" className={`admin-nav-link ${activeView === "Settings" ? "active" : ""}`} onClick={() => setActiveView("Settings")}><FiSettings aria-hidden="true" /><span>Settings</span></button>
          <Link href="/" className="view-site-link"><FiArrowUpRight aria-hidden="true" /> View live site</Link>
          <div className="admin-user"><span className="admin-user-avatar">{adminUser?.name.slice(0, 2).toUpperCase() ?? "ED"}</span><span><strong>{adminUser?.name ?? "Editorial Desk"}</strong><small>{adminUser?.role ?? "Editor"}</small></span><button type="button" onClick={signOut} aria-label="Sign out" title="Sign out"><FiChevronDown aria-hidden="true" /></button></div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>Workspace</span><span>/</span><strong>{activeView}</strong></div>
          <label className="admin-search"><FiSearch aria-hidden="true" /><input ref={searchInputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={activeView === "Sections" ? "Search sections" : activeView === "Tags" ? "Search tags" : "Search stories"} aria-label={activeView === "Sections" ? "Search sections" : activeView === "Tags" ? "Search tags" : "Search stories"} /><kbd>⌘ K</kbd></label>
          <ThemeToggle />
          <button type="button" className="admin-avatar" aria-label="Editorial Desk account">ED</button>
        </header>

        <div className="admin-content">
          {notice && <div className="admin-toast" role="status"><FiCheck aria-hidden="true" />{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss notification"><FiX /></button></div>}

          {activeView === "Settings" ? (
            <section className="admin-section-view">
              <div className="admin-page-heading"><div><span className="admin-eyebrow">ACCOUNT</span><h1>Settings</h1><p>Signed in as {adminUser?.email}. Your role is {adminUser?.role}.</p></div></div>
              <section className="admin-panel">
                <div className="admin-ads-row">
                  <div>
                    <span className="admin-eyebrow">SITE</span>
                    <h2>Advertisement banners</h2>
                    <p>{adsEnabled ? "Banners are showing on the site." : "Banners are hidden on the site."} One click changes every banner.</p>
                  </div>
                  <AdsSwitch enabled={adsEnabled} busy={adsBusy} disabled={!isAdmin} onToggle={() => { void toggleAds(); }} />
                </div>
              </section>
              <form className="admin-panel" onSubmit={changePassword}>
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">SECURITY</span><h2>Change password</h2></div></div>
                <label className="admin-field"><span>Current password</span><input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
                <label className="admin-field"><span>New password</span><input type="password" autoComplete="new-password" required minLength={12} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
                <button type="submit" className="admin-primary-button" disabled={passwordBusy}>{passwordBusy ? "Saving…" : "Update password"}</button>
              </form>
              {!isAdmin && <p className="admin-footnote">Editors can write and publish stories. Section changes and article deletion are limited to admin accounts.</p>}
            </section>
          ) : activeView === "Authors" ? (
            <section className="admin-section-view">
              <div className="admin-page-heading"><div><span className="admin-eyebrow">PEOPLE</span><h1>Authors</h1><p>Profiles shown on every article and on each author page. A clear role, biography and expertise help readers and search engines trust the byline.</p></div><button type="button" className="admin-primary-button" onClick={() => setAuthorDraft({ slug: "", name: "", bio: "", role: "", expertise: "", story_count: 0 })}><FiPlus aria-hidden="true" />New author</button></div>
              {authorDraft && (
                <form className="admin-panel author-editor" onSubmit={saveAuthor}>
                  <div className="admin-panel-heading"><div><span className="admin-eyebrow">PROFILE</span><h2>{authorDraft.slug ? `Edit ${authorDraft.name}` : "New author"}</h2></div></div>
                  <label className="admin-field"><span>Name</span><input required maxLength={100} value={authorDraft.name} onChange={(event) => setAuthorDraft({ ...authorDraft, name: event.target.value })} placeholder="Full name as it appears in the byline" /></label>
                  <label className="admin-field"><span>Role</span><input maxLength={120} value={authorDraft.role} onChange={(event) => setAuthorDraft({ ...authorDraft, role: event.target.value })} placeholder="e.g. Senior Business Reporter" /></label>
                  <label className="admin-field"><span>Biography</span><textarea rows={5} maxLength={1000} value={authorDraft.bio} onChange={(event) => setAuthorDraft({ ...authorDraft, bio: event.target.value })} placeholder="2–4 sentences: background, experience and what they cover" /></label>
                  <label className="admin-field"><span>Expertise and reporting background</span><input maxLength={400} value={authorDraft.expertise} onChange={(event) => setAuthorDraft({ ...authorDraft, expertise: event.target.value })} placeholder="Comma separated, e.g. Markets, Cryptocurrency, Fintech" /></label>
                  <div className="message-actions">
                    <button type="submit" className="admin-primary-button" disabled={authorBusy || !authorDraft.name.trim()}>{authorBusy ? "Saving…" : "Save profile"}</button>
                    <button type="button" className="admin-secondary-button" onClick={() => setAuthorDraft(null)}>Cancel</button>
                    {authorDraft.slug && <a className="admin-secondary-button" href={`/author/${authorDraft.slug}`} target="_blank" rel="noreferrer">View public profile</a>}
                  </div>
                </form>
              )}
              <section className="admin-panel stories-panel">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">BYLINES</span><h2>All authors</h2></div><div className="admin-filter-label">{authorRecords.length} authors</div></div>
                {authorRecords.length ? <div className="message-list">{authorRecords.map((item) => (
                  <div className="message-row" key={item.slug}>
                    <button type="button" className="message-head" onClick={() => setAuthorDraft({ ...item })}>
                      <strong>{item.name}{item.role ? ` · ${item.role}` : ""}</strong>
                      <small>{item.story_count} {item.story_count === 1 ? "story" : "stories"} · {item.bio ? "Has biography" : "No biography yet"}{item.expertise ? ` · ${item.expertise}` : ""}</small>
                    </button>
                  </div>
                ))}</div> : <p className="admin-empty">No authors yet. Add one, or type a new byline when writing a story.</p>}
              </section>
            </section>
          ) : activeView === "Messages" ? (
            <section className="admin-section-view">
              <div className="admin-page-heading"><div><span className="admin-eyebrow">INBOX</span><h1>Messages</h1><p>Messages sent through the Contact page. Reply from your own email app.</p></div></div>
              <section className="admin-panel stories-panel">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">CONTACT FORM</span><h2>Received messages</h2></div><div className="admin-filter-label">{messages.filter((entry) => !entry.is_read).length} unread · {messages.length} total</div></div>
                {messages.length ? <div className="message-list">{messages.map((item) => (
                  <div className={`message-row ${item.is_read ? "" : "unread"}`} key={item.id}>
                    <button type="button" className="message-head" onClick={() => toggleMessage(item)} aria-expanded={openMessageId === item.id}>
                      <strong>{item.subject}</strong>
                      <small>{item.email} · {dateLabel(item.created_at)}</small>
                    </button>
                    {openMessageId === item.id && (
                      <div className="message-body">
                        <p>{item.message}</p>
                        <div className="message-actions">
                          <a className="admin-primary-button" href={`mailto:${item.email}?subject=${encodeURIComponent(`Re: ${item.subject}`)}`}>Reply by email</a>
                          <button type="button" className="admin-secondary-button" onClick={() => { void setMessageRead(item, false); setOpenMessageId(null); }}>Mark unread</button>
                          <button type="button" className="admin-icon-button" onClick={() => { void deleteMessage(item); }} aria-label="Delete message" title="Delete message"><FiTrash2 /></button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}</div> : <p className="admin-empty">No messages yet.</p>}
              </section>
            </section>
          ) : activeView === "Media" ? (
            <section className="admin-section-view">
              <div className="admin-page-heading"><div><span className="admin-eyebrow">LIBRARY</span><h1>Media</h1><p>Manage images and their credits for upcoming stories.</p></div></div>
              <div className="media-upload-panel">
                <FiImage aria-hidden="true" />
                <h2>{mediaName || "Upload an image"}</h2>
                <p>Images are stored in PostgreSQL and can be attached to a story.</p>
                <label className="admin-file-button">Choose image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(event) => { const file = event.target.files?.[0] ?? null; setSelectedMediaFile(file); setMediaName(file?.name ?? ""); }} /></label>
                <label className="admin-field"><span>Alt text</span><input value={mediaAlt} onChange={(event) => setMediaAlt(event.target.value)} placeholder="Describe the image" /></label>
                <label className="admin-field"><span>Image credit</span><input value={credit} onChange={(event) => setCredit(event.target.value)} placeholder="Photographer / source" /></label>
                <label className="admin-field"><span>Caption</span><input value={mediaCaption} onChange={(event) => setMediaCaption(event.target.value)} placeholder="Optional photo caption" /></label>
                <button type="button" className="admin-primary-button" onClick={uploadMedia} disabled={!selectedMediaFile || mediaBusy}>{mediaBusy ? "Uploading…" : "Upload to library"}</button>
              </div>
              <section className="admin-panel stories-panel media-library">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">DATABASE</span><h2>Stored images</h2></div><div className="admin-filter-label">{mediaRecords.length} images</div></div>
                {mediaRecords.length ? <div className="media-library-list">{mediaRecords.map((item) => (
                  <div className="media-library-row" key={item.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/admin/media/${item.id}`} alt={item.alt_text || item.filename} />
                    <div><strong>{item.filename}</strong><small>{item.credit || "No credit provided"}{item.used_by_stories ? ` · Used by ${item.used_by_stories} stories` : " · Not attached"}</small></div>
                    <button type="button" className="admin-icon-button" onClick={() => deleteMedia(item)} aria-label={`Delete ${item.filename}`} title="Delete image"><FiTrash2 /></button>
                  </div>
                ))}</div> : <p className="admin-empty">No images uploaded yet.</p>}
              </section>
            </section>
          ) : activeView === "Sections" ? (
            <section className="admin-section-view">
              <div className="admin-page-heading">
                <div><span className="admin-eyebrow">CONTENT STRUCTURE</span><h1>Sections</h1><p>Each story belongs to one section. That section is its place in the menu, such as /news.</p></div>
                {isAdmin && <button type="button" className="admin-primary-button" onClick={() => openSectionEditor()}><FiPlus aria-hidden="true" /> Add section</button>}
              </div>
              <section className="admin-panel section-manager">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">TAXONOMY</span><h2>All sections</h2></div><div className="admin-filter-label">{filteredSections.length} {filteredSections.length === 1 ? "section" : "sections"}</div></div>
                <div className="section-manager-table">
                  <div className="section-manager-row section-manager-head"><span>Section</span><span>Route key</span><span>Stories</span><span><span className="visually-hidden">Actions</span></span></div>
                  {filteredSections.map((item) => (
                    <div className="section-manager-row" key={item.slug}>
                      <strong><i aria-hidden="true" />{item.name}</strong>
                      <code>/{item.slug}</code>
                      <span>{records.filter((record) => record.section === item.name).length}</span>
                      <div className="section-manager-actions">
                        {isAdmin && <button type="button" onClick={() => openSectionEditor(item)} title={`Edit ${item.name}`} aria-label={`Edit ${item.name}`}><FiEdit3 /></button>}
                        {isAdmin && <button type="button" onClick={() => setPendingSectionDelete(item)} disabled={sections.length <= 1} title={sections.length <= 1 ? "At least one section is required" : `Delete ${item.name}`} aria-label={`Delete ${item.name}`}><FiTrash2 /></button>}
                      </div>
                    </div>
                  ))}
                  {!filteredSections.length && <p className="admin-empty">{sections.length ? "No sections match this search." : "No sections yet. Add one to organize stories."}</p>}
                </div>
              </section>
              <p className="admin-footnote">Only admins can add, rename, or delete sections. Deleting a section leaves its stories in the library until an editor chooses a new section.</p>
            </section>
          ) : activeView === "Tags" ? (
            <section className="admin-section-view">
              <div className="admin-page-heading">
                <div><span className="admin-eyebrow">TOPICS</span><h1>Tags</h1><p>Tags are extra topics. A story can have several, and the same tag can appear in any section. Readers open them at /tag/name.</p></div>
              </div>
              <section className="admin-panel section-manager">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">TAXONOMY</span><h2>All tags</h2></div><div className="admin-filter-label">{filteredTags.length} {filteredTags.length === 1 ? "tag" : "tags"}</div></div>
                <div className="section-manager-table">
                  <div className="section-manager-row section-manager-head"><span>Tag</span><span>Route key</span><span>Stories</span><span><span className="visually-hidden">Actions</span></span></div>
                  {filteredTags.map((item) => (
                    <div className="section-manager-row" key={item.slug}>
                      <strong>{item.name}</strong>
                      <code>/tag/{item.slug}</code>
                      <span>{item.storyCount}</span>
                      <div className="section-manager-actions">
                        <button type="button" onClick={() => { setTagRename(item); setTagRenameName(item.name); }} title={`Rename ${item.name}`} aria-label={`Rename ${item.name}`}><FiEdit3 /></button>
                        <button type="button" onClick={() => setPendingTagDelete(item)} title={`Remove ${item.name}`} aria-label={`Remove ${item.name}`}><FiTrash2 /></button>
                      </div>
                    </div>
                  ))}
                  {!filteredTags.length && <p className="admin-empty">{catalog.length ? "No tags match this search." : "No tags yet. Add tags while writing a story."}</p>}
                </div>
              </section>
              <p className="admin-footnote">Renaming a tag updates every story that uses it. Removing a tag does not delete those stories.</p>
            </section>
          ) : (
            <>
              <div className="admin-page-heading">
                <div>
                  <span className="admin-eyebrow">{deskDate.toUpperCase()} · UTC</span>
                  <h1>{activeView === "Overview" ? `Hello, ${adminUser?.name ?? "there"}` : activeView}</h1>
                  <p>{activeView === "Overview" ? "Your newsroom at a glance. Review the queue and keep today’s coverage moving." : activeView === "Review queue" ? "Drafts and stories waiting for an editor’s decision." : "Manage published stories and drafts across every section."}</p>
                </div>
                <button type="button" className="admin-primary-button" onClick={() => openEditor()}><FiPlus aria-hidden="true" /> New story</button>
              </div>

              <section className="admin-stats" aria-label="Editorial overview">
                <div><span>Published</span><strong>{publishedCount}</strong><small><FiTrendingUp aria-hidden="true" /> Live on site</small></div>
                <div><span>In review</span><strong>{reviewCount}</strong><small><FiClock aria-hidden="true" /> Awaiting editor</small></div>
                <div><span>Drafts</span><strong>{draftCount}</strong><small><FiEdit3 aria-hidden="true" /> In progress</small></div>
                <div><span>Total reads</span><strong>{totalViews.toLocaleString("en-GB")}</strong><small><FiActivity aria-hidden="true" /> Database-backed</small></div>
              </section>

              {activeView === "Overview" && (
                <div className="admin-overview-grid">
                  <section className="admin-panel attention-panel">
                    <div className="admin-panel-heading"><div><span className="admin-eyebrow">EDITORIAL FLOW</span><h2>Needs attention</h2></div><button type="button" onClick={() => setActiveView("Review queue")}>Open queue <FiArrowUpRight aria-hidden="true" /></button></div>
                    {needsAttention.length ? <ul className="attention-list">{needsAttention.map((record) => (
                      <li key={record.id}><span className="attention-mark"><FiFileText aria-hidden="true" /></span><div className="attention-copy"><strong>{record.title}</strong><small>{record.section} · Updated {dateLabel(record.updatedAt)}</small></div><StatusLabel status={record.status} /><button type="button" className="admin-icon-button" onClick={() => updateStatus(record.id, "Published")} aria-label={`Approve ${record.title}`} title="Approve"><FiCheck /></button></li>
                    ))}</ul> : <p className="admin-empty">The review queue is clear.</p>}
                  </section>
                  <section className="admin-panel desk-panel">
                    <div className="admin-panel-heading"><div><span className="admin-eyebrow">LIVE COVERAGE</span><h2>Developing story</h2></div><span className="live-indicator"><i /> LIVE</span></div>
                    <h3>{developingStory?.title ?? "No active developing stories"}</h3>
                    <p>{latestLiveUpdate ? `Latest update ${latestLiveUpdate.at.slice(0, 16).replace("T", " ")} UTC` : "No live updates posted yet."}</p>
                    {developingStory?.slug && <Link href={`/article/${developingStory.slug}`} target="_blank">Open story <FiArrowUpRight aria-hidden="true" /></Link>}
                  </section>
                </div>
              )}

              <section className="admin-panel stories-panel">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">CONTENT</span><h2>{activeView === "Review queue" ? "Review queue" : activeView === "Overview" ? "Recent stories" : "All stories"}</h2></div><div className="admin-filter-label">{filteredRecords.length} {filteredRecords.length === 1 ? "story" : "stories"}</div></div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>Story</th><th>Section</th><th>Status</th><th>Updated</th><th className="numeric">Reads</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                    <tbody>
                      {(activeView === "Overview" ? filteredRecords.slice(0, 6) : filteredRecords).map((record) => (
                        <tr key={record.id}>
                          <td><strong>{record.title}</strong><small>{record.author}</small></td>
                          <td>{record.section}</td>
                          <td><StatusLabel status={record.status} /></td>
                          <td>{dateLabel(record.updatedAt)}</td>
                          <td className="numeric">{record.views ? record.views.toLocaleString("en-GB") : "—"}</td>
                          <td className="admin-row-actions">
                            {record.slug && <Link href={`/article/${record.slug}`} target="_blank" aria-label={`Open ${record.title}`} title="Open story"><FiArrowUpRight /></Link>}
                            <button type="button" onClick={() => openEditor(record)} aria-label={`Edit ${record.title}`} title="Edit story"><FiEdit3 /></button>
                            {record.status !== "Published" && <button type="button" onClick={() => updateStatus(record.id, "Published")} aria-label={`Approve ${record.title}`} title="Publish"><FiCheck /></button>}
                            {isAdmin && <button type="button" onClick={() => setPendingDelete(record)} aria-label={`Delete ${record.title}`} title="Delete story"><FiTrash2 /></button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!filteredRecords.length && <p className="admin-empty">No stories match this search.</p>}
                </div>
              </section>
              <p className="admin-footnote">Editorial workspace · Changes are saved to the database.</p>
            </>
          )}
        </div>
      </main>

      {modalOpen && <div className="admin-modal-backdrop story-workspace-backdrop" role="presentation">
        <form className="admin-modal admin-story-editor admin-story-workspace" onSubmit={saveStory} role="dialog" aria-modal="true" aria-labelledby="new-story-title">
          <div className="story-workspace-heading">
            <div>
              <span className="admin-eyebrow">EDITORIAL · {editingId ? "EDIT STORY" : "NEW STORY"}</span>
              <h2 id="new-story-title">{editingId ? "Edit story" : "Write a story"}</h2>
            </div>
            <div className="story-workspace-heading-actions">
              <span className="story-preview-pill"><FiEye aria-hidden="true" /> Live preview</span>
              <button type="button" className="admin-icon-button" onClick={() => setModalOpen(false)} aria-label="Close editor"><FiX /></button>
            </div>
          </div>

          <div className="story-workspace-split">
            <div className="story-workspace-write">
              <div className="story-write-meta">
                <label className="admin-field"><span>Headline</span><input autoFocus required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Write a clear, specific headline" /><small>{title.length}/140</small></label>
                <label className="admin-field"><span>Summary</span><textarea rows={2} maxLength={240} value={dek} onChange={(event) => setDek(event.target.value)} placeholder="A concise summary for cards and search results" /><small>{dek.length}/240</small></label>
                <div className="story-write-row">
                  <label className="admin-field"><span>Section</span><select required value={section} onChange={(event) => setSection(event.target.value)}>{sections.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
                  <label className="admin-field"><span>Byline</span><input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Author name" /></label>
                </div>
              </div>

              <p className="story-template-note">
                Every new story starts with the 3000+ word template: 16 headings, mid-article images, 4 tables, and 8 FAQ pairs.
                Breadcrumb, category, TOC, ads, related stories, newsletter, reading time, and sources come from the fields around this editor — replace the placeholders, upload CC0 images, then swap each <code>[[media:ID|…]]</code> with a real media id.
              </p>
              <div className="story-template-bar" role="toolbar" aria-label="Long-form template inserts">
                <button type="button" onClick={() => setArticleBody(LONG_FORM_STORY_TEMPLATE)}>Reset full template</button>
                <button type="button" onClick={() => insertAtCursor(bodyTextareaRef.current, articleBody, BODY_SNIPPETS.heading, setArticleBody)}>Heading</button>
                <button type="button" onClick={() => insertAtCursor(bodyTextareaRef.current, articleBody, BODY_SNIPPETS.list, setArticleBody)}>List</button>
                <button type="button" onClick={() => insertAtCursor(bodyTextareaRef.current, articleBody, BODY_SNIPPETS.table, setArticleBody)}>Table</button>
                <button type="button" onClick={() => insertAtCursor(bodyTextareaRef.current, articleBody, BODY_SNIPPETS.faq, setArticleBody)}>FAQ</button>
                <button type="button" onClick={() => insertAtCursor(bodyTextareaRef.current, articleBody, BODY_SNIPPETS.media, setArticleBody)}>Media marker</button>
              </div>

              <div className="story-format-bar" role="toolbar" aria-label="Text formatting">
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => formatBody("bold")} title="Bold (⌘B)" aria-label="Bold"><FiBold /></button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => formatBody("italic")} title="Italic (⌘I)" aria-label="Italic"><FiItalic /></button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => formatBody("underline")} title="Underline (⌘U)" aria-label="Underline"><FiUnderline /></button>
                <button type="button" className="story-format-highlight" onMouseDown={(event) => event.preventDefault()} onClick={() => formatBody("highlight")} title="Highlight (⌘⇧H)" aria-label="Highlight"><mark>ab</mark></button>
                <select
                  aria-label="Text size"
                  value=""
                  onChange={(event) => {
                    const size = event.target.value as "small" | "large" | "xlarge" | "";
                    if (size) formatBody(size);
                  }}
                >
                  <option value="">Text size</option>
                  <option value="small">Small</option>
                  <option value="large">Large</option>
                  <option value="xlarge">Extra large</option>
                </select>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => formatBody("link")} title="Link (⌘K)" aria-label="Insert link"><FiLink /></button>
                <span className="story-format-hint">Select text, then format. The preview shows the result.</span>
              </div>

              <label className="admin-field story-body-field">
                <span>Article copy</span>
                <textarea
                  ref={bodyTextareaRef}
                  className="editor-body-input story-body-fullscreen"
                  value={articleBody}
                  onChange={(event) => setArticleBody(event.target.value)}
                  onKeyDown={(event) => {
                    if (!(event.metaKey || event.ctrlKey)) return;
                    const key = event.key.toLowerCase();
                    const kind = key === "b" ? "bold"
                      : key === "i" ? "italic"
                        : key === "u" ? "underline"
                          : key === "k" ? "link"
                            : key === "h" && event.shiftKey ? "highlight"
                              : null;
                    if (!kind) return;
                    event.preventDefault();
                    formatBody(kind);
                  }}
                  placeholder={LONG_FORM_STORY_TEMPLATE}
                />
                <small>Fill the placeholders. Keep *1. Heading* style for TOC. Tables = tab-separated rows. FAQ = *Q:* / *A:*. Add each Image N under Article images below.</small>
              </label>

              {imageSlots.length > 0 && (
                <section className="story-image-slots" aria-labelledby="article-images-title">
                  <div className="story-image-slots-head">
                    <strong id="article-images-title">Article images</strong>
                    <span>{readyImageSlots} of {imageSlots.length} added</span>
                  </div>
                  {imageSlots.map((slot, index) => {
                    const busy = slotBusy === index;
                    const url = slotUrls[index] ?? "";
                    return (
                      <div className={`story-image-slot${slot.mediaId > 0 ? " is-ready" : ""}`} key={`${slot.label}-${index}`}>
                        <div
                          className="story-image-slot-thumb"
                          role={slot.mediaId > 0 ? "img" : undefined}
                          aria-label={slot.mediaId > 0 ? slot.alt || slot.label : undefined}
                          style={slot.mediaId > 0 ? { backgroundImage: `url("/api/admin/media/${slot.mediaId}")` } : undefined}
                        >
                          {slot.mediaId > 0 ? null : <FiImage aria-hidden="true" />}
                        </div>
                        <div className="story-image-slot-body">
                          <div className="story-image-slot-title">
                            <strong>{slot.label}</strong>
                            <span>{busy ? "Adding…" : slot.mediaId > 0 ? `Media #${slot.mediaId}` : "Empty"}</span>
                          </div>
                          {slot.note && <small className="story-image-slot-note">{slot.note}</small>}
                          <div className="story-image-slot-fields">
                            <input aria-label={`${slot.label} alt text`} value={slot.alt} onChange={(event) => editImageSlot(index, { alt: event.target.value })} placeholder="Alt text: describe the image" />
                            <input aria-label={`${slot.label} caption`} value={slot.caption} onChange={(event) => editImageSlot(index, { caption: event.target.value })} placeholder="Caption (optional)" />
                            <input aria-label={`${slot.label} credit`} value={slot.credit} onChange={(event) => editImageSlot(index, { credit: event.target.value })} placeholder="Credit, e.g. Jane Doe / Pexels (CC0)" />
                          </div>
                          <div className="story-image-slot-actions">
                            <label className={`admin-file-button${busy ? " is-disabled" : ""}`}>
                              <FiImage aria-hidden="true" /> {slot.mediaId > 0 ? "Replace with file" : "Upload file"}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                                disabled={busy}
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = "";
                                  if (file) void uploadSlotFile(index, file);
                                }}
                              />
                            </label>
                            <input
                              type="url"
                              className="story-image-slot-url"
                              aria-label={`${slot.label} image URL`}
                              value={url}
                              disabled={busy}
                              onChange={(event) => setSlotUrls((current) => ({ ...current, [index]: event.target.value }))}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  void importSlotUrl(index);
                                }
                              }}
                              placeholder="or paste a direct image URL (https://…jpg)"
                            />
                            <button type="button" className="admin-secondary-button" disabled={busy || !url.trim()} onClick={() => void importSlotUrl(index)}>Import URL</button>
                            {slot.mediaId > 0 && (
                              <button type="button" className="admin-icon-button" onClick={() => editImageSlot(index, { mediaId: 0 })} aria-label={`Remove image from ${slot.label}`} title="Remove image"><FiX /></button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <p className="story-image-slots-note">Uploaded and imported images are saved to the media library. Use only CC0 or licensed photos, and fill in the credit.</p>
                </section>
              )}

              <details className="story-meta-drawer">
                <summary>Photo, tags, placement, SEO, and sources</summary>
                <section className="editor-photo" aria-labelledby="story-photo-title">
                  <div className="editor-section-heading"><div><strong id="story-photo-title">Featured image</strong><small>Attach a photo and include clear credit and alt text.</small></div>
                    <label className="admin-file-button"><FiImage aria-hidden="true" /> {photoName ? "Replace image" : "Attach image"}<input type="file" accept="image/*" onChange={attachPhoto} /></label>
                  </div>
                  {(photoData || imageId) && <div className="editor-photo-preview" role="img" aria-label={photoAlt || photoName || "Attached article image"} style={{ backgroundImage: `url("${photoData || `/api/admin/media/${imageId}`}")` }}><button type="button" onClick={() => { setPhotoData(""); setImageId(null); setPhotoName(""); setPhotoAlt(""); setPhotoCaption(""); setPhotoCredit(""); }} aria-label="Remove attached image"><FiX /></button></div>}
                  {photoName && <p className="editor-file-name"><FiCheck aria-hidden="true" /> {photoName}</p>}
                  <div className="editor-form-grid editor-photo-fields">
                    <label className="admin-field"><span>Alt text</span><input value={photoAlt} onChange={(event) => setPhotoAlt(event.target.value)} placeholder="Describe the image" /></label>
                    <label className="admin-field"><span>Photo credit</span><input value={photoCredit} onChange={(event) => setPhotoCredit(event.target.value)} placeholder="Photographer / source" /></label>
                    <label className="admin-field editor-field-full"><span>Caption</span><input value={photoCaption} onChange={(event) => setPhotoCaption(event.target.value)} placeholder="Optional caption displayed below the image" /></label>
                  </div>
                </section>

                <label className="admin-field">
                  <span>Homepage place</span>
                  <select value={homeSlot} onChange={(event) => setHomeSlot(event.target.value as HomeSlot)}>
                    <option value="auto">Automatic</option>
                    <option value="lead">Main post</option>
                    <option value="side">Right side</option>
                    <option value="today">Today</option>
                    <option value="latest">Latest</option>
                    <option value="most_read">Most read</option>
                  </select>
                  <small className="editor-place-note">Automatic uses the newest story as the main post, the next two on the right, then Today and Latest. Most read follows views.</small>
                </label>
                <div className="editor-checks">
                  <label><input type="checkbox" checked={developing} onChange={(event) => setDeveloping(event.target.checked)} /> Developing story</label>
                  <label><input type="checkbox" checked={aiAssisted} onChange={(event) => setAiAssisted(event.target.checked)} /> Drafted with AI assistance</label>
                </div>
                {developing && <section className="editor-source" aria-labelledby="live-title">
                  <strong id="live-title">Live updates</strong>
                  {liveUpdates.map((update, index) => (
                    <div className="source-row live-update-row" key={`${update.at}-${index}`}>
                      <label className="admin-field editor-field-full"><span>Update</span><input value={update.text} onChange={(event) => setLiveUpdates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, text: event.target.value } : item))} placeholder="What changed" /></label>
                      <button type="button" className="admin-icon-button" onClick={() => setLiveUpdates((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="Remove live update"><FiTrash2 /></button>
                    </div>
                  ))}
                  <div className="editor-row-actions"><button type="button" className="admin-secondary-button" onClick={() => setLiveUpdates((current) => [...current, { at: new Date().toISOString(), text: "" }])}><FiPlus aria-hidden="true" /> Add update</button></div>
                </section>}
                <div className="admin-field">
                  <span>Tags</span>
                  <div className="tag-editor">
                    {tagList.map((tag) => (
                      <span className="tag-chip" key={tag}>{tag}<button type="button" onClick={() => setTagList((current) => current.filter((item) => item !== tag))} aria-label={`Remove ${tag}`}>×</button></span>
                    ))}
                    <input
                      value={tagDraft}
                      onChange={(event) => setTagDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === ",") {
                          event.preventDefault();
                          if (tagDraft.trim()) addTagNames(tagDraft.split(","));
                        } else if (event.key === "Backspace" && !tagDraft) {
                          setTagList((current) => current.slice(0, -1));
                        }
                      }}
                      placeholder={tagList.length ? "Add another topic" : "Add a topic, then press Enter"}
                      aria-label="Add a tag"
                    />
                  </div>
                  {tagSuggestions.length > 0 && (
                    <div className="tag-suggestions">
                      {tagSuggestions.map((item) => (
                        <button key={item.slug} type="button" onClick={() => addTagNames([item.name])}>{item.name}</button>
                      ))}
                    </div>
                  )}
                  <small>One section places the story in the menu. Tags are optional topics readers can follow across sections.</small>
                </div>
                <section className="editor-source" aria-labelledby="discovery-title">
                  <strong id="discovery-title">Search and answers</strong>
                  <p className="editor-discovery-note">Search engines, social previews, and AI answer tools read this for the story. Leave a field blank to use the headline or the standfirst.</p>
                  <label className="admin-field"><span>Search title <small>Optional</small></span><input maxLength={110} value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} placeholder={title || "Shorter title for search results"} /><small>{(seoTitle || title).trim().length} characters. About 70 show in search.</small></label>
                  <label className="admin-field"><span>Search description</span><textarea rows={2} maxLength={160} value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} placeholder={dek || "The direct answer, in one or two sentences"} /><small>{(seoDescription || dek).trim().length}/160. Leave blank to use the standfirst.</small></label>
                  <ul className="editor-discovery-checks">
                    {discoveryChecks({
                      title,
                      seoTitle,
                      dek,
                      seoDescription,
                      tags: tagList,
                      sources,
                      hasImage: Boolean(imageId || photoData),
                      imageAlt: photoAlt,
                    }).map((check) => (
                      <li key={check.id} className={check.ok ? "is-ready" : undefined}>
                        <span>{check.ok ? "Ready" : "Add"}</span>
                        <strong>{check.label}</strong>
                        <span>{check.detail}</span>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="editor-source" aria-labelledby="source-title">
                  <strong id="source-title">Sources <span>Optional</span></strong>
                  {sources.map((source, index) => (
                    <div className="source-row" key={index}>
                      <label className="admin-field"><span>Title</span><input value={source.title} onChange={(event) => setSources((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} placeholder="Report or article title" /></label>
                      <label className="admin-field"><span>Publisher</span><input value={source.publisher} onChange={(event) => setSources((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, publisher: event.target.value } : item))} placeholder="Publication" /></label>
                      <label className="admin-field"><span>URL</span><input type="url" value={source.url} onChange={(event) => setSources((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value } : item))} placeholder="https://" /></label>
                    </div>
                  ))}
                  <div className="editor-row-actions"><button type="button" className="admin-secondary-button" onClick={() => setSources((current) => [...current, { title: "", publisher: "", url: "" }])}><FiPlus aria-hidden="true" /> Add source</button></div>
                </section>
              </details>
            </div>

            <aside className={`story-workspace-preview c-${section || "news"}`} aria-label="Live article preview">
              <div className="story-preview-chrome">
                <strong>Reader preview</strong>
                <span>{previewBody.length} blocks · updates as you type</span>
              </div>
              <div className="story-preview-scroll">
                <nav className="crumbs" aria-label="Preview breadcrumb">
                  <span>Home</span>
                  <span aria-hidden="true">/</span>
                  <span>{previewSectionName}</span>
                  {tagList[0] && (
                    <>
                      <span aria-hidden="true">/</span>
                      <span>{tagList[0]}</span>
                    </>
                  )}
                </nav>
                <p className="story-preview-kicker">{previewSectionName}</p>
                <h1>{deferredTitle.trim() || "Headline preview"}</h1>
                <p className="dek">{deferredDek.trim() || "Summary preview appears here."}</p>
                {previewImageSrc && (
                  <figure className="hero-art story-preview-hero">
                    <div className="art has-image" style={{ backgroundImage: `url("${previewImageSrc}")` }} />
                    {(photoCaption || photoCredit) && (
                      <figcaption>
                        {photoCaption}
                        {photoCaption && photoCredit ? " · " : ""}
                        {photoCredit ? `Photo: ${photoCredit}` : ""}
                      </figcaption>
                    )}
                  </figure>
                )}
                <Toc body={previewBody} />
                {previewBody.length ? (
                  <ArticleBlocks body={previewBody} mediaBase="/api/admin/media" showPlaceholders />
                ) : (
                  <p className="story-preview-empty">Paste your long-form template on the left. Headings, tables, FAQ, and media markers will preview here.</p>
                )}
              </div>
            </aside>
          </div>

          <div className="story-workspace-actions">
            <button type="button" className="admin-secondary-button" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" name="status" value="Draft" className="admin-secondary-button">Save draft</button>
            <button type="submit" name="status" value="In review" className="admin-secondary-button">Submit for review</button>
            <button type="submit" name="status" value="Published" className="admin-primary-button"><FiCheck aria-hidden="true" /> Publish</button>
          </div>
        </form>
      </div>}
      {pendingDelete && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingDelete(null); }}>
        <section className="admin-modal admin-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-story-title">
          <div className="admin-modal-heading"><div><span className="admin-eyebrow">REMOVE CONTENT</span><h2 id="delete-story-title">Delete this article?</h2></div><button type="button" className="admin-icon-button" onClick={() => setPendingDelete(null)} aria-label="Cancel deletion"><FiX /></button></div>
          <p><strong>{pendingDelete.title}</strong></p>
          <p>This permanently deletes the article from PostgreSQL and removes it from the public site.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={() => setPendingDelete(null)}>Cancel</button><button type="button" className="admin-danger-button" onClick={confirmDelete}><FiTrash2 aria-hidden="true" /> Delete article</button></div>
        </section>
      </div>}
      {sectionModalOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSectionModalOpen(false); }}>
        <form className="admin-modal admin-section-modal" onSubmit={saveSection} role="dialog" aria-modal="true" aria-labelledby="section-modal-title">
          <div className="admin-modal-heading"><div><span className="admin-eyebrow">CONTENT STRUCTURE</span><h2 id="section-modal-title">{editingSectionSlug ? "Edit section" : "Add a section"}</h2></div><button type="button" className="admin-icon-button" onClick={() => setSectionModalOpen(false)} aria-label="Close section editor"><FiX /></button></div>
          <label className="admin-field"><span>Section name</span><input autoFocus required maxLength={40} value={sectionName} onChange={(event) => setSectionName(event.target.value)} placeholder="e.g. Culture" /></label>
          <div className="section-route-preview"><span>Section route</span><code>/{sectionSlug(sectionName) || "section-name"}</code></div>
          <div className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={() => setSectionModalOpen(false)}>Cancel</button><button type="submit" className="admin-primary-button"><FiCheck aria-hidden="true" /> {editingSectionSlug ? "Save changes" : "Add section"}</button></div>
        </form>
      </div>}
      {pendingSectionDelete && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingSectionDelete(null); }}>
        <section className="admin-modal admin-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-section-title">
          <div className="admin-modal-heading"><div><span className="admin-eyebrow">CONTENT STRUCTURE</span><h2 id="delete-section-title">Remove {pendingSectionDelete.name}?</h2></div><button type="button" className="admin-icon-button" onClick={() => setPendingSectionDelete(null)} aria-label="Cancel section removal"><FiX /></button></div>
          <p>Articles in this section will be kept and marked as unassigned.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={() => setPendingSectionDelete(null)}>Cancel</button><button type="button" className="admin-danger-button" onClick={confirmDeleteSection}><FiTrash2 aria-hidden="true" /> Remove section</button></div>
        </section>
      </div>}
      {tagRename && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setTagRename(null); }}>
        <form className="admin-modal admin-section-modal" onSubmit={renameTag} role="dialog" aria-modal="true" aria-labelledby="tag-rename-title">
          <div className="admin-modal-heading"><div><span className="admin-eyebrow">TOPICS</span><h2 id="tag-rename-title">Rename {tagRename.name}</h2></div><button type="button" className="admin-icon-button" onClick={() => setTagRename(null)} aria-label="Close tag editor"><FiX /></button></div>
          <label className="admin-field"><span>Tag name</span><input autoFocus required maxLength={80} value={tagRenameName} onChange={(event) => setTagRenameName(event.target.value)} /></label>
          <p>This updates every story that uses this tag. The public page moves to the new name.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={() => setTagRename(null)}>Cancel</button><button type="submit" className="admin-primary-button"><FiCheck aria-hidden="true" /> Save tag</button></div>
        </form>
      </div>}
      {pendingTagDelete && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingTagDelete(null); }}>
        <section className="admin-modal admin-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-tag-title">
          <div className="admin-modal-heading"><div><span className="admin-eyebrow">TOPICS</span><h2 id="delete-tag-title">Remove {pendingTagDelete.name}?</h2></div><button type="button" className="admin-icon-button" onClick={() => setPendingTagDelete(null)} aria-label="Cancel tag removal"><FiX /></button></div>
          <p>The tag comes off {pendingTagDelete.storyCount} {pendingTagDelete.storyCount === 1 ? "story" : "stories"}. The stories stay published.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={() => setPendingTagDelete(null)}>Cancel</button><button type="button" className="admin-danger-button" onClick={confirmDeleteTag}><FiTrash2 aria-hidden="true" /> Remove tag</button></div>
        </section>
      </div>}
    </div>
  );
}
