import { useEffect, useMemo, useRef, useState } from "react";
import type { Capture } from "../../types";
import { filterGallery, type GalleryQuery } from "../../engine/gallery/galleryQuery";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";
import { GalleryGrid } from "./GalleryGrid";
import { GalleryViewer } from "./GalleryViewer";
import type { DeleteCaptureHandler } from "./CaptureDeleteDialog";
import type { OriginalCaptureSaver } from "../../engine/gallery/originalMedia";

type Props = { captures: Capture[]; onClose: () => void; onDelete: DeleteCaptureHandler; onDownload: OriginalCaptureSaver };

/** Retain the grid session and navigate only its live matching results. */
export function GalleryBrowser({ captures, onClose, onDelete, onDownload }: Props) {
  const library = useGalleryLibrary();
  const [query, setQuery] = useState<GalleryQuery | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const matches = useMemo(() => query ? filterGallery(captures, library.entries, query) : [], [captures, library.entries, query]);
  const current = currentId === null ? null : matches.find(capture => capture.id === currentId) ?? null;
  useEffect(() => {
    // Do not resurrect a removed/nonmatching capture if metadata later changes again.
    if (currentId !== null && !current) setCurrentId(null);
  }, [currentId, current]);
  useEffect(() => {
    if (current || !openerRef.current) return;
    const target = openerRef.current.isConnected ? openerRef.current : gridRef.current?.querySelector<HTMLElement>("input");
    target?.focus({ preventScroll: true });
    openerRef.current = null;
  }, [current]);
  const returnToGrid = () => setCurrentId(null);

  return <>
    <div ref={gridRef} inert={!!current} aria-hidden={!!current} className={current ? "invisible pointer-events-none" : undefined}>
      <GalleryGrid captures={captures} onClose={onClose} onOpen={(capture, scope) => {
        openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setQuery(scope); setCurrentId(capture.id);
      }} />
    </div>
    {current && <GalleryViewer captures={matches} current={current} onClose={returnToGrid} onOpenGrid={returnToGrid}
      onSelect={capture => { if (matches.some(match => match.id === capture.id)) setCurrentId(capture.id); }}
      onDelete={onDelete} onDownload={onDownload} />}
  </>;
}
