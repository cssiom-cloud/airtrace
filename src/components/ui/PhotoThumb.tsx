import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { db } from '../../db/database';
import type { PhotoRecord } from '../../types/incident';

interface PhotoThumbProps {
  photoId: string;
  alt: string;
  className?: string;
  onLoaded?: (record: PhotoRecord) => void;
}

export function PhotoThumb({ photoId, alt, className = 'w-16 h-16', onLoaded }: PhotoThumbProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    db.photos
      .get(photoId)
      .then((record) => {
        if (!active) return;
        if (!record) {
          setFailed(true);
          return;
        }
        objectUrl = URL.createObjectURL(record.blob);
        setSrc(objectUrl);
        onLoaded?.(record);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId, onLoaded]);

  if (failed) {
    return (
      <div
        className={`${className} rounded-[8px] bg-muted media-frame flex items-center justify-center text-ink-muted shrink-0`}
      >
        <ImageOff className="w-4 h-4" strokeWidth={1.75} />
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className={`${className} rounded-[8px] bg-muted animate-pulse shrink-0`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`${className} rounded-[8px] object-cover media-frame shrink-0`}
      loading="lazy"
    />
  );
}
