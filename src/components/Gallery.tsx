import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Photo } from './ui/Misc';
import { cn } from '../lib/format';

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const [full, setFull] = useState(false);
  const count = images.length;
  const go = useCallback((d: number) => setActive((i) => (i + d + count) % count), [count]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [full, go]);

  if (!count) return <Photo alt={title} className="aspect-[16/10] w-full rounded-2xl" />;

  return (
    <div>
      <div className="grid gap-2 md:grid-cols-[2fr_1fr] md:grid-rows-2 md:h-[min(62vh,560px)]">
        <button onClick={() => setFull(true)} className="relative overflow-hidden rounded-2xl md:row-span-2" aria-label="Open photos full screen">
          <Photo src={images[active]} alt={`${title}, photo ${active + 1}`} className="aspect-[4/3] size-full md:aspect-auto" />
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-ink/70 px-3 py-1.5 text-xs text-paper backdrop-blur">
            <Expand className="size-3.5" />{active + 1} of {count}
          </span>
        </button>
        {images.slice(1, 3).map((src, i) => (
          <button key={src + i} onClick={() => setActive(i + 1)} className="hidden overflow-hidden rounded-2xl md:block" aria-label={`Show photo ${i + 2}`}>
            <Photo src={src} alt="" className="size-full" />
          </button>
        ))}
      </div>
      {count > 1 && (
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button key={src + i} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === active}
              className={cn('h-16 w-20 shrink-0 overflow-hidden rounded-lg ring-2 ring-offset-2 ring-offset-paper transition', i === active ? 'ring-forest' : 'ring-transparent opacity-70 hover:opacity-100')}>
              <Photo src={src} alt="" className="size-full" />
            </button>
          ))}
        </div>
      )}
      {full && createPortal(
        <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-forest-deep/95" role="dialog" aria-modal="true" aria-label={`${title} photos`}>
          <button onClick={() => setFull(false)} className="absolute top-4 right-4 rounded-full p-2 text-paper/80 hover:bg-white/10 hover:text-paper" aria-label="Close photos"><X className="size-6" /></button>
          <button onClick={() => go(-1)} className="absolute left-2 rounded-full p-3 text-paper/80 hover:bg-white/10 sm:left-6" aria-label="Previous photo"><ChevronLeft className="size-7" /></button>
          <Photo src={images[active]} alt={`${title}, photo ${active + 1}`} className="max-h-[84vh] max-w-[88vw] rounded-lg object-contain" />
          <button onClick={() => go(1)} className="absolute right-2 rounded-full p-3 text-paper/80 hover:bg-white/10 sm:right-6" aria-label="Next photo"><ChevronRight className="size-7" /></button>
          <p className="absolute bottom-5 text-sm text-paper/70 tabular">{active + 1} / {count}</p>
        </div>,
        document.body,
      )}
    </div>
  );
}
