import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { FADE, SPRING, project } from '../lib/motion.ts';
import { useWide } from '../lib/layout.ts';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Fill most of the screen (for content that scrolls). Phone layout only. */
  full?: boolean;
  headerRight?: ReactNode;
  /** Wide layout: a footer bar under the scrolling body (primary button rightmost). */
  footer?: ReactNode;
  /** Wide layout: panel width in rem (default 28). */
  width?: number;
}

/**
 * Narrow windows: half-sheet from the bottom with a grabber; drag down (or flick) to dismiss.
 * Wide windows: a centered panel over a scrim (the desktop layout's floating layer).
 */
export function Sheet(props: SheetProps) {
  const wide = useWide();
  return createPortal(
    <AnimatePresence>{props.open && (wide ? <DialogPanel {...props} /> : <SheetPanel {...props} />)}</AnimatePresence>,
    document.body,
  );
}

let openSheets = 0;

/** Focus, Escape to close, and no page scrolling behind the layer. */
function useModal(ref: React.RefObject<HTMLDivElement | null>, onClose: () => void) {
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    openSheets++;
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      // Only the top layer closes.
      if (e.key === 'Escape' && ref.current?.closest('.sheet-layer') === [...document.querySelectorAll('.sheet-layer')].pop()) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (--openSheets === 0) document.documentElement.style.overflow = '';
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [onClose, ref]);
}

function Head({ title, headerRight, onClose }: Pick<SheetProps, 'title' | 'headerRight' | 'onClose'>) {
  return (
    <div className="sheet-head">
      <h2>{title}</h2>
      {headerRight}
      <button className="x-btn press" onClick={onClose} aria-label="Stäng" onPointerDown={(e) => e.stopPropagation()}>
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}

function SheetPanel({ onClose, title, children, full, headerRight }: SheetProps) {
  const reduce = useReducedMotion();
  const drag = useDragControls();
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose);

  const hidden = reduce ? { opacity: 0 } : { y: '100%' };
  const shown = reduce ? { opacity: 1 } : { y: 0 };

  // Each sheet is its own layer, so a sheet opened from a sheet dims the one below it.
  return (
    <div className="sheet-layer">
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} onClick={onClose} />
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
          <Head title={title} headerRight={headerRight} onClose={onClose} />
        </div>
        <div className="sheet-body">{children}</div>
      </motion.div>
    </div>
  );
}

function DialogPanel({ onClose, title, children, headerRight, footer, width = 28 }: SheetProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose);
  const hidden = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 };
  return (
    <div className="sheet-layer dlg-layer">
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} onClick={onClose} />
      <motion.div
        ref={ref}
        className="dlg"
        style={{ width: `${width}rem` }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        initial={hidden}
        animate={{ opacity: 1, scale: 1 }}
        exit={hidden}
        transition={reduce ? FADE : { ...SPRING, duration: 0.3 }}
      >
        <Head title={title} headerRight={headerRight} onClose={onClose} />
        <div className="dlg-body">{children}</div>
        {footer && <div className="dlg-foot">{footer}</div>}
      </motion.div>
    </div>
  );
}
