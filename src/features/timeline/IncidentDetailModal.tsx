import { useEffect, useState } from 'react';
import { Pencil, Trash2, Share2, ShieldCheck, Wind, MapPin } from 'lucide-react';
import type { IncidentRecord, PhotoRecord } from '../../types/incident';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CATEGORY_MAP, getSeverityColorVar, getSeverityLabelKey } from '../../lib/categories';
import {
  formatBytes,
  formatDateShort,
  formatTimeShort,
  formatWindDirection,
} from '../../lib/format';
import { formatBlurredCoords, getDonutRangeForRadius } from '../../lib/geo';
import { formatDurationMinutes } from '../../lib/analytics';
import {
  RingelmannSwatchSvg,
  formatRingelmannShort,
} from '../../components/ui/RingelmannScalePicker';
import { db } from '../../db/database';
import { shareContent } from '../../platform';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';

interface IncidentDetailModalProps {
  incident: IncidentRecord | null;
  onClose: () => void;
  onEdit: (record: IncidentRecord) => void;
  onDeleted: (id: string) => void;
  onToast: (msg: string) => void;
}

export function IncidentDetailModal({
  incident,
  onClose,
  onEdit,
  onDeleted,
  onToast,
}: IncidentDetailModalProps) {
  const { t, lang } = useI18n();
  const [photos, setPhotos] = useState<{ record: PhotoRecord; url: string }[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!incident || incident.photoIds.length === 0) {
      setPhotos([]);
      return;
    }
    let active = true;
    let urls: string[] = [];

    db.photos
      .bulkGet(incident.photoIds)
      .then((rows) => {
        if (!active) return;
        const loaded = rows
          .filter((r): r is PhotoRecord => Boolean(r))
          .map((record) => {
            const url = URL.createObjectURL(record.blob);
            urls.push(url);
            return { record, url };
          });
        setPhotos(loaded);
      })
      .catch(() => {
        if (active) setPhotos([]);
      });

    return () => {
      active = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [incident]);

  if (!incident) return null;

  const wind = incident.airSnapshot.wind
    ? formatWindDirection(incident.airSnapshot.wind.directionDeg, lang)
    : null;

  const symptomLabels = incident.symptoms.map((id) => {
    const key = `sym_${id}` as TranslationKey;
    return t(key) || id;
  });

  const handleDelete = async () => {
    await db.transaction('rw', db.incidents, db.photos, async () => {
      await db.incidents.delete(incident.id);
      if (incident.photoIds.length > 0) {
        await db.photos.bulkDelete(incident.photoIds);
      }
    });
    setConfirmDelete(false);
    onDeleted(incident.id);
    onClose();
  };

  const handleShare = async () => {
    const cat = t(CATEGORY_MAP[incident.category].labelKey);
    const durLabel = formatDurationMinutes(incident.durationMinutes, lang);
    const recLabel = incident.receptorType ? t(`receptor_${incident.receptorType}`) : null;
    const ringLabel =
      incident.ringelmannLevel !== undefined
        ? formatRingelmannShort(incident.ringelmannLevel, lang)
        : null;
    const donut = incident.geomaskMeta || getDonutRangeForRadius(incident.blurRadiusM);
    const summary =
      lang === 'th'
        ? [
            `บันทึกหลักฐาน AIRTRACE #${incident.shortCode}`,
            `ประเภท: ${cat} (ระดับ ${incident.severity}/5)`,
            ringLabel ? `ความทึบควัน: ${ringLabel}` : '',
            durLabel || recLabel
              ? `FIDOL: ${[durLabel ? `นาน ${durLabel}` : '', recLabel ? `พื้นที่ ${recLabel}` : ''].filter(Boolean).join(' · ')}`
              : '',
            `เวลา: ${formatDateShort(incident.createdAt, lang)} ${formatTimeShort(incident.createdAt, lang)}`,
            `พื้นที่คร่าวๆ: ${incident.areaLabel} (Donut Geomasking ${donut.rMinM}–${donut.rMaxM} ม.)`,
            `อาการที่พบ: ${symptomLabels.length ? symptomLabels.join(', ') : t('noSymptoms')}`,
            `รายละเอียด: ${incident.notes}`,
            `ค่าอ้างอิง Air4Thai: PM2.5 ${incident.airSnapshot.pm25 ?? '-'} µg/m³ (${incident.airSnapshot.stationNameTh})`,
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `AIRTRACE Evidence #${incident.shortCode}`,
            `Category: ${cat} (Level ${incident.severity}/5)`,
            ringLabel ? `Smoke Opacity: ${ringLabel}` : '',
            durLabel || recLabel
              ? `FIDOL: ${[durLabel ? `Duration ${durLabel}` : '', recLabel ? `Receptor ${recLabel}` : ''].filter(Boolean).join(' · ')}`
              : '',
            `Time: ${formatDateShort(incident.createdAt, lang)} ${formatTimeShort(incident.createdAt, lang)}`,
            `Area: ${incident.areaLabel} (Donut Geomasking ${donut.rMinM}–${donut.rMaxM}m)`,
            `Symptoms: ${symptomLabels.length ? symptomLabels.join(', ') : t('noSymptoms')}`,
            `Notes: ${incident.notes}`,
            `Air4Thai Ref: PM2.5 ${incident.airSnapshot.pm25 ?? '-'} µg/m³ (${incident.airSnapshot.stationNameEn})`,
          ]
            .filter(Boolean)
            .join('\n');

    await shareContent({
      title: `AIRTRACE #${incident.shortCode}`,
      text: summary,
    });
    onToast(t('reportCopiedToast'));
  };

  return (
    <>
      <Modal
        open={Boolean(incident)}
        onClose={onClose}
        title={`${t('detailTitle')} #${incident.shortCode}`}
        subtitle={`${formatDateShort(incident.createdAt, lang)} · ${formatTimeShort(
          incident.createdAt,
          lang
        )}`}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[8px] bg-accent text-on-accent hover:bg-accent-hover text-[13px] font-semibold"
            >
              <Share2 className="w-4 h-4" strokeWidth={2} />
              <span>{t('detailShareLine')}</span>
            </button>

            {!incident.isDemo && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(incident);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink"
                >
                  <Pencil className="w-4 h-4" strokeWidth={1.75} />
                  <span>{t('detailEdit')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[8px] bg-danger-bg text-danger-fg hover:opacity-90 text-[13px] font-semibold"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  <span>{t('detailDelete')}</span>
                </button>
              </div>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-muted text-ink text-[13px] font-semibold">
              <span className={`w-2 h-2 rounded-full ${CATEGORY_MAP[incident.category].barClass}`} />
              {t(CATEGORY_MAP[incident.category].labelKey)}
            </span>
            <span
              className="px-2.5 py-1 rounded-[8px] border border-subtle text-[13px] font-semibold"
              style={{ color: getSeverityColorVar(incident.severity) }}
            >
              {t(getSeverityLabelKey(incident.severity))}
            </span>
          </div>

          <div className="rounded-[12px] bg-card border border-subtle p-3.5">
            <p className="text-[14px] leading-[1.7] text-ink whitespace-pre-wrap">{incident.notes}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[10px] bg-card border border-subtle p-3 flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">{t('symptomsTitle')}</span>
              <span className="text-[14px] font-medium text-ink">
                {symptomLabels.length > 0 ? symptomLabels.join(', ') : t('noSymptoms')}
              </span>
            </div>

            <div className="rounded-[10px] bg-card border border-subtle p-3 flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
                Donut Geomasking{' '}
                {incident.geomaskMeta
                  ? `${incident.geomaskMeta.rMinM}–${incident.geomaskMeta.rMaxM}`
                  : `${getDonutRangeForRadius(incident.blurRadiusM).rMinM}–${getDonutRangeForRadius(incident.blurRadiusM).rMaxM}`}{' '}
                {t('meterUnit')}
              </span>
              <span className="text-[14px] font-medium text-ink">{incident.areaLabel}</span>
              <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
                {formatBlurredCoords(incident.blurredLat, incident.blurredLng)}
              </span>
            </div>
          </div>

          {/* FIDOL & Ringelmann Scientific Evidence Metadata (แสดงเมื่อมีการบันทึก) */}
          {(incident.durationMinutes !== undefined ||
            incident.receptorType !== undefined ||
            incident.ringelmannLevel !== undefined) && (
            <div className="rounded-[10px] bg-canvas border border-subtle p-3 flex flex-wrap items-center gap-3">
              {incident.ringelmannLevel !== undefined && (
                <div className="flex items-center gap-2">
                  <RingelmannSwatchSvg level={incident.ringelmannLevel} className="w-10 h-6" />
                  <div className="flex flex-col leading-tight">
                    <span className="text-[11px] text-ink-muted">US EPA Ringelmann</span>
                    <span className="font-mono text-[12.5px] font-bold text-ink tabular-nums">
                      {formatRingelmannShort(incident.ringelmannLevel, lang)}
                    </span>
                  </div>
                </div>
              )}
              {incident.durationMinutes !== undefined && (
                <div className="flex flex-col leading-tight">
                  <span className="text-[11px] text-ink-muted">{t('fidolDurationLabel')}</span>
                  <span className="font-mono text-[12.5px] font-semibold text-ink tabular-nums">
                    {formatDurationMinutes(incident.durationMinutes, lang)}
                  </span>
                </div>
              )}
              {incident.receptorType && (
                <div className="flex flex-col leading-tight">
                  <span className="text-[11px] text-ink-muted">{t('fidolReceptorLabel')}</span>
                  <span className="text-[12.5px] font-semibold text-on-accent-soft">
                    {t(`receptor_${incident.receptorType}`)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Official Air4Thai Snapshot */}
          <div className="rounded-[10px] bg-muted/70 border border-subtle p-3.5 flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-ink-secondary">
              {t('airTitle')} ({lang === 'th' ? incident.airSnapshot.stationNameTh : incident.airSnapshot.stationNameEn})
            </span>
            <div className="flex items-center gap-4 flex-wrap font-mono text-[13px] text-ink tabular-nums">
              <span>PM2.5: {incident.airSnapshot.pm25 ?? '–'} µg/m³</span>
              <span>PM10: {incident.airSnapshot.pm10 ?? '–'} µg/m³</span>
              {incident.airSnapshot.wind && wind && (
                <span className="font-sans text-[13px] inline-flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {wind.arrow} {wind.label} ({incident.airSnapshot.wind.speedKmh} {t('kmhUnit')})
                </span>
              )}
            </div>
          </div>

          {/* Evidence Photos + SHA-256 Tamper Check */}
          {photos.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-ink">{t('logPhotoTitle')}</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {photos.map(({ record, url }) => (
                  <figure
                    key={record.id}
                    className="rounded-[10px] bg-card border border-subtle p-2 flex flex-col gap-1.5"
                  >
                    <img
                      src={url}
                      alt={`Evidence #${incident.shortCode}`}
                      className="w-full h-[180px] object-cover rounded-[8px] media-frame"
                    />
                    <figcaption className="flex flex-col gap-0.5 px-0.5">
                      <span className="inline-flex items-center gap-1 text-[12px] font-medium text-on-accent-soft">
                        <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} />
                        {t('detailHashLabel')}
                      </span>
                      <span className="font-mono text-[11px] text-ink-secondary break-all tabular-nums">
                        {record.sha256.slice(0, 24)}… ({formatBytes(record.sizeBytes)})
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
        title={t('detailDeleteConfirmTitle')}
        description={t('detailDeleteConfirmDesc')}
        confirmLabel={t('detailDelete')}
      />
    </>
  );
}
