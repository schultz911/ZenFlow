import { createHash } from 'node:crypto';
import type { Request } from 'express';

const SAFE_CLICKUP_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function sanitizeClickupId(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const trimmed = id.trim();
  return SAFE_CLICKUP_ID_RE.test(trimmed) ? encodeURIComponent(trimmed) : null;
}

export function isValidWebhookEndpoint(raw: string, req: Request): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (process.env.NODE_ENV !== 'production' && parsed.protocol === 'http:' && (isLocalHost || parsed.host === req.get('host'))) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface ClickUpTransportResponse {
  ok: boolean;
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json(): Promise<any>;
  text(): Promise<string>;
}

export type ClickUpTransport = (url: string, init?: RequestInit) => Promise<ClickUpTransportResponse>;

export const ZENFLOW_TO_CLICKUP_STATUS: Record<string, string> = {
  pipeline: 'open',
  retainer: 'in progress',
  todo: 'to do',
  in_progress: 'in progress',
  in_review: 'internal review',
  done: 'client review',
  archived: 'complete',
};

export const COGNITIVE_LOAD_ESTIMATES_MS: Record<string, number> = {
  low: 12 * 3600 * 1000,
  medium: 24 * 3600 * 1000,
  high: 36 * 3600 * 1000,
};

export const CLICKUP_API = 'https://api.clickup.com/api/v2';
export const CLICKUP_CACHE_TTL_MS = 120 * 1000;

export function hashClickupDescription(text: unknown): string {
  if (typeof text !== 'string') return '';
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';
  return createHash('sha256').update(normalized).digest('hex');
}

export function buildParentClickupMarkdown(brief?: string, brandGuidelines?: string): string {
  const sections: string[] = [];
  if (brief && brief.trim()) {
    sections.push(`**Brief**\n${brief.trim()}`);
  }
  if (brandGuidelines && brandGuidelines.trim()) {
    sections.push(`**Brand Guidelines**\n${brandGuidelines.trim()}`);
  }
  return sections.join('\n\n');
}
