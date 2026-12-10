import { safeJsonParse } from './crypto';
import { ConflictError, DriveFileMeta } from './driveSync';

export async function listCloudFiles(): Promise<DriveFileMeta[]> {
  const res = await fetch('/api/sync', { credentials: 'same-origin' });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `클라우드 목록 조회 실패 (${res.status})`);
  }
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files || [];
}

export async function readCloudJson<T>(key: string): Promise<T> {
  const res = await fetch(`/api/sync?key=${encodeURIComponent(key)}`, {
    credentials: 'same-origin',
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `클라우드 파일 읽기 실패 (${res.status})`);
  }
  const text = await res.text();
  return safeJsonParse<T>(text);
}

export async function upsertCloudJson(
  key: string,
  payload: unknown,
  lastKnownModifiedTime?: string,
  forceOverwrite = false
): Promise<DriveFileMeta> {
  const res = await fetch('/api/sync', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key,
      payload,
      lastKnownModifiedTime,
      forceOverwrite,
    }),
  });

  if (res.status === 409) {
    const data = (await res.json().catch(() => ({}))) as { remoteModifiedTime?: string };
    throw new ConflictError(data.remoteModifiedTime || new Date().toISOString());
  }

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `클라우드 저장 실패 (${res.status})`);
  }

  return (await res.json()) as DriveFileMeta;
}
