import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { FADE, SPRING, project } from '../lib/motion.ts';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Fill most of the screen (for content that scrolls). */
  full?: boolean;
  headerRight?: ReactNode;
}

/** Half-sheet from the bottom: grabber, drag down (or flick) to dismiss, scrim tap to close. */
export function Sheet(props: SheetProps) {
  return createPortal(<AnimatePresence>{props.open && <SheetPanel {...props} />}</AnimatePresence>, document.body);
}

let openSheets = 0;

function SheetPanel({ onClose, title, children, full, headerRight }: SheetProps) {
  const reduce = useReducedMotion();
  const drag = useDragControls();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    openSheets++;
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (--openSheets === 0) document.documentElement.style.overflow = '';
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  const hidden = reduce ? { opacity: 0 } : { y: '100%' };
  const shown = reduce ? { opacity: 1 } : { y: 0 };

  // Each sheet is its own layer, so a sheet opened from a sheet dims the one below it.
  return (
    <div className="sheet-layer">
      <motion.div
        className="scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={FADE}
        onClick={onClose}
      />
      <motion.div
        ref={ref}
        className={full ? 'sheet full' : 'sheet'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        initial={hidden}
        animate={shown}
        exit={hidden}
        transition={reduce ? FADE : SPRING}
        drag={reduce ? false : 'y'}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 1 }}
        onDragEnd={(_, info) => {
          const height = ref.current?.offsetHeight ?? 600;
          // Decide from where the flick is heading, not where the finger let go.
          if (info.offset.y + project(info.velocity.y, 0.99) > height * 0.35) onClose();
        }}
      >
        <div className="sheet-top" onPointerDown={(e) => drag.start(e)}>
          <div className="grab" />
          <div className="sheet-head">
            <h2>{title}</h2>
            {headerRight}
            <button className="x-btn press" onClick={onClose} aria-label="Stäng" onPointerDown={(e) => e.stopPropagation()}>
              <Icon name="x" size={14} />
            </button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </motion.div>
    </div>
  );
}
