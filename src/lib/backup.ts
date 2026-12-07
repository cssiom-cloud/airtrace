import { clearSavedSettings, db } from '../db/database';
import type { CaseTrackRecord, IncidentRecord, PhotoRecord } from '../types/incident';
import { blobToDataUrl, dataUrlToBlob } from './media';

interface SerializedPhoto extends Omit<PhotoRecord, 'blob'> {
  dataUrl: string;
}

interface AirtraceBackupFile {
  app: 'AIRTRACE';
  version: 1;
  exportedAt: string;
  incidents: IncidentRecord[];
  photos: SerializedPhoto[];
  cases: CaseTrackRecord[];
}

export async function exportLocalBackup(): Promise<void> {
  const [incidents, photos, cases] = await Promise.all([
    db.incidents.toArray(),
    db.photos.toArray(),
    db.cases.toArray(),
  ]);

  const serializedPhotos: SerializedPhoto[] = [];
  for (const p of photos) {
    const dataUrl = await blobToDataUrl(p.blob);
    serializedPhotos.push({
      id: p.id,
      incidentId: p.incidentId,
      mimeType: p.mimeType,
      width: p.width,
      height: p.height,
      sizeBytes: p.sizeBytes,
      sha256: p.sha256,
      exifStripped: p.exifStripped,
      createdAt: p.createdAt,
      dataUrl,
    });
  }

  const payload: AirtraceBackupFile = {
    app: 'AIRTRACE',
    version: 1,
    exportedAt: new Date().toISOString(),
    incidents,
    photos: serializedPhotos,
    cases,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `airtrace-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function importLocalBackup(file: File): Promise<{
  incidents: number;
  photos: number;
  cases: number;
}> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<AirtraceBackupFile>;
  if (parsed.app !== 'AIRTRACE' || !Array.isArray(parsed.incidents)) {
    throw new Error('INVALID_BACKUP_FILE');
  }

  const restoredPhotos: PhotoRecord[] = [];
  for (const p of parsed.photos || []) {
    if (!p.dataUrl) continue;
    const blob = await dataUrlToBlob(p.dataUrl);
    restoredPhotos.push({
      id: p.id,
      incidentId: p.incidentId,
      blob,
      mimeType: p.mimeType || blob.type || 'image/jpeg',
      width: p.width || 0,
      height: p.height || 0,
      sizeBytes: blob.size,
      sha256: p.sha256 || '',
      exifStripped: Boolean(p.exifStripped),
      createdAt: p.createdAt || new Date().toISOString(),
    });
  }

  const incidents = parsed.incidents.filter((i) => !i.isDemo);
  const cases = Array.isArray(parsed.cases) ? parsed.cases : [];

  await db.transaction('rw', db.incidents, db.photos, db.cases, async () => {
    if (incidents.length > 0) await db.incidents.bulkPut(incidents);
    if (restoredPhotos.length > 0) await db.photos.bulkPut(restoredPhotos);
    if (cases.length > 0) await db.cases.bulkPut(cases);
  });

  return {
    incidents: incidents.length,
    photos: restoredPhotos.length,
    cases: cases.length,
  };
}

export async function clearAllLocalData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.incidents, db.photos, db.cases, db.airCache, db.communityPoints],
    async () => {
      await db.incidents.clear();
      await db.photos.clear();
      await db.cases.clear();
      await db.airCache.clear();
      await db.communityPoints.clear();
    }
  );
  clearSavedSettings();
  try {
    localStorage.removeItem('airtrace_last_alert_v1');
  } catch {
    // ignore
  }
}
