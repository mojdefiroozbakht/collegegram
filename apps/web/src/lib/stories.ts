import { API_URL, ApiError, api, tokenStorage } from './apiClient';
import { DEFAULT_CROP, cleanText, drawSlide, loadImage } from './createPost';

export const STORY_CAPTION_MAX = 500;
export const STORY_DURATION_MS = 5000;
export const STORY_OUT_W = 1080;
export const STORY_OUT_H = 1920;
export const STORY_PREVIEW_W = 540;
export const STORY_PREVIEW_H = 960;

export type TrayUser = {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  storyCount: number;
  hasUnseen: boolean;
  hasCloseFriends: boolean;
};
export type TrayResponse = { me: { storyCount: number }; users: TrayUser[] };

export type StoryItem = {
  id: number;
  createdAt: string;
  imageUrl: string;
  caption: string | null;
  closeFriendsOnly: boolean;
  seen: boolean;
  viewCount: number | null;
};
export type UserStories = {
  author: { username: string; displayName: string | null; avatarUrl: string | null };
  isMine: boolean;
  stories: StoryItem[];
};

export const fetchTray = () => api<TrayResponse>('/stories/tray');

export const fetchUserStories = (username: string) =>
  api<UserStories>(`/stories/users/${encodeURIComponent(username)}`);

export const markStoryViewed = (id: number) => api<null>(`/stories/${id}/view`, { method: 'POST' });

export async function exportStoryImage(url: string, pan: { panX: number; panY: number }): Promise<Blob> {
  const img = await loadImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = STORY_OUT_W;
  canvas.height = STORY_OUT_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-unsupported');
  ctx.imageSmoothingQuality = 'high';
  drawSlide(ctx, img, STORY_OUT_W, STORY_OUT_H, { ...DEFAULT_CROP, panX: pan.panX, panY: pan.panY });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('export-failed'))), 'image/jpeg', 0.9);
  });
}

export function publishStory(
  input: { blob: Blob; caption: string; closeFriendsOnly: boolean },
  onProgress: (fraction: number) => void,
): Promise<{ id: number }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('media', input.blob, 'story.jpg');
    const caption = cleanText(input.caption).trim();
    if (caption) form.append('caption', caption);
    form.append('closeFriendsOnly', String(input.closeFriendsOnly));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/stories`);
    const token = tokenStorage.get();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = 120_000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onerror = () => reject(new ApiError(0, 'NETWORK_ERROR', ''));
    xhr.ontimeout = () => reject(new ApiError(0, 'NETWORK_ERROR', ''));
    xhr.onload = () => {
      let json: unknown = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        // Invalid or unavailable stored data.
      }
      const body = (json ?? {}) as {
        story?: { id?: unknown };
        error?: { code?: string; message?: string; fields?: Record<string, string> };
      };
      if (xhr.status >= 200 && xhr.status < 300 && typeof body.story?.id === 'number') {
        resolve({ id: body.story.id });
        return;
      }
      if (xhr.status === 401) tokenStorage.clear();
      reject(new ApiError(xhr.status, body.error?.code ?? 'UNKNOWN', body.error?.message ?? '', body.error?.fields));
    };

    xhr.send(form);
  });
}

const draftKey = (userId: number) => `cg_story_draft:${userId}`;

export function loadStoryDraft(userId: number): { caption: string; closeFriendsOnly: boolean } | null {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return null;
    const d = data as Record<string, unknown>;
    return {
      caption: typeof d.caption === 'string' ? cleanText(d.caption).slice(0, STORY_CAPTION_MAX) : '',
      closeFriendsOnly: d.closeFriendsOnly === true,
    };
  } catch {
    return null;
  }
}

export function saveStoryDraft(userId: number, draft: { caption: string; closeFriendsOnly: boolean }): void {
  try {
    if (!draft.caption && !draft.closeFriendsOnly) localStorage.removeItem(draftKey(userId));
    else localStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    // Ignore storage errors; saving a draft is optional.
  }
}

export function clearStoryDraft(userId: number): void {
  try {
    localStorage.removeItem(draftKey(userId));
  } catch {
    // Ignore storage errors.
  }
}