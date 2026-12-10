import { getAccessToken } from './auth';
import { safeJsonParse } from './crypto';

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

function authHeaders(): HeadersInit {
  const token = getAccessToken();
  if (!token) throw new Error('Google 로그인이 필요합니다.');
  return { Authorization: `Bearer ${token}` };
}

export async function listAppDataFiles(): Promise<DriveFileMeta[]> {
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    fields: 'files(id,name,modifiedTime,size)',
    pageSize: '100',
  });
  const res = await fetch(`${DRIVE_API}?${params.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Drive 파일 목록 조회 실패 (${res.status})`);
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files || [];
}

export async function readDriveJson<T>(fileId: string): Promise<T> {
  const res = await fetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?alt=media`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Drive 파일 읽기 실패 (${res.status})`);
  const text = await res.text();
  return safeJsonParse<T>(text);
}

export class ConflictError extends Error {
  remoteModifiedTime: string;
  constructor(remoteModifiedTime: string) {
    super('다른 기기에서 먼저 수정된 기록이 있습니다.');
    this.name = 'ConflictError';
    this.remoteModifiedTime = remoteModifiedTime;
  }
}

export async function upsertDriveJson(
  fileName: string,
  payload: unknown,
  knownFileId?: string,
  lastKnownModifiedTime?: string,
  forceOverwrite = false
): Promise<DriveFileMeta> {
  const token = getAccessToken();
  if (!token) throw new Error('Google 로그인이 필요합니다.');

  let targetId = knownFileId;
  if (!targetId) {
    const files = await listAppDataFiles();
    const found = files.find((f) => f.name === fileName);
    if (found) targetId = found.id;
  }

  // 동시 수정 충돌 감지 (modifiedTime 비교)
  if (targetId && lastKnownModifiedTime && !forceOverwrite) {
    const metaRes = await fetch(
      `${DRIVE_API}/${encodeURIComponent(targetId)}?fields=id,modifiedTime`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (metaRes.ok) {
      const meta = (await metaRes.json()) as { modifiedTime: string };
      if (meta.modifiedTime && meta.modifiedTime !== lastKnownModifiedTime) {
        throw new ConflictError(meta.modifiedTime);
      }
    }
  }

  const metadata = targetId
    ? { name: fileName }
    : { name: fileName, parents: ['appDataFolder'] };

  const boundary = `-------planner_${Date.now()}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload)}\r\n` +
    `--${boundary}--`;

  const url = targetId
    ? `${DRIVE_UPLOAD}/${encodeURIComponent(targetId)}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `${DRIVE_UPLOAD}?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const res = await fetch(url, {
    method: targetId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) throw new Error(`Drive 저장 실패 (${res.status})`);
  return (await res.json()) as DriveFileMeta;
}
