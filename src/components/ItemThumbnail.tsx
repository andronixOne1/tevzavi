import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Item3DVisualSpec } from '../scene/itemModelBuilder';
import {
  getCachedItemThumbnail,
  getItemThumbnailKey,
  requestItemThumbnail,
} from '../scene/itemThumbnailRenderer';

interface ItemThumbnailProps {
  item: Item3DVisualSpec;
  accentColor: string;
  size?: 'md' | 'sm';
}

export const ItemThumbnail: React.FC<ItemThumbnailProps> = ({
  item,
  accentColor,
  size = 'md',
}) => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const key = useMemo(() => getItemThumbnailKey(item, accentColor), [item, accentColor]);
  const [url, setUrl] = useState<string | null>(() => getCachedItemThumbnail(key));

  useEffect(() => {
    const cached = getCachedItemThumbnail(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    setUrl(null);
    const el = frameRef.current;
    if (!el) return;

    let cancelReq: (() => void) | null = null;
    const start = () => {
      if (cancelReq) return;
      cancelReq = requestItemThumbnail(key, item, accentColor, (dataUrl) => {
        setUrl(dataUrl);
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      start();
      return () => cancelReq?.();
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          start();
          io.disconnect();
        }
      },
      { rootMargin: '120px' }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      cancelReq?.();
    };
  }, [key, item, accentColor]);

  return (
    <div
      ref={frameRef}
      className={`item-thumb-frame ${size === 'sm' ? 'sm' : ''}`}
      style={{ '--thumb-accent': accentColor } as React.CSSProperties}
      aria-hidden="true"
    >
      {url ? (
        <img src={url} alt="" className="item-thumb-img" decoding="async" />
      ) : (
        <span className="item-thumb-skeleton" />
      )}
    </div>
  );
};
