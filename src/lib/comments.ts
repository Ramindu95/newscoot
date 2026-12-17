export const ANONYMOUS_NAME = "Anonymous";

export function commentAuthorName(input: string | undefined) {
  const name = (input ?? "").trim().replace(/\s+/g, " ");
  return name.slice(0, 80) || ANONYMOUS_NAME;
}

export function commentBodyError(body: string) {
  const text = body.trim();
  if (!text) return "Write a comment before posting.";
  if (text.length > 2000) return "Comments can be up to 2,000 characters.";
  return null;
}

export type CommentRecord = {
  id: string;
  parentId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
  avatarUrl: string | null;
  anonymous: boolean;
  canEdit: boolean;
  canDelete: boolean;
  edited: boolean;
};

export type CommentThread = CommentRecord & { replies: CommentRecord[] };

export function threadComments(records: CommentRecord[]): CommentThread[] {
  const replies = new Map<string, CommentRecord[]>();
  const roots: CommentThread[] = [];
  for (const record of records) {
    if (!record.parentId) continue;
    const list = replies.get(record.parentId) ?? [];
    list.push(record);
    replies.set(record.parentId, list);
  }
  for (const record of records) {
    if (record.parentId) continue;
    roots.push({ ...record, replies: replies.get(record.id) ?? [] });
  }
  return roots;
}

const guestTokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isGuestToken(value: string) {
  return guestTokenPattern.test(value);
}

export function commentPermissions(input: {
  userId: string | null;
  guestKey: string | null;
  viewerId: string | null;
  viewerGuestKey: string | null;
  admin: boolean;
}) {
  const ownsAccount = input.viewerId !== null && input.userId !== null && input.viewerId === input.userId;
  const ownsGuest = input.guestKey !== null && input.viewerGuestKey !== null && input.guestKey === input.viewerGuestKey;
  const owns = ownsAccount || ownsGuest;
  return { canEdit: owns, canDelete: owns || input.admin };
}
