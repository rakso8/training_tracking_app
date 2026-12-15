import { useRef, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FADE, SPRING_MOMENTUM, project } from '../lib/motion.ts';
import { useWide } from '../lib/layout.ts';

/**
 * Pages (weeks, months) that slide in from the side they come from. On narrow windows they
 * can be swiped; the flick's projected landing point decides whether it pages.
 * `dragged` tells children a tap was really the end of a swipe.
 */
export function Pager({ pageKey, direction, canPrev, canNext, onGo, children }: {
  pageKey: string;
  direction: number;
  canPrev: boolean;
  canNext: boolean;
  onGo: (d: 1 | -1) => void;
  children: (dragged: () => boolean) => ReactNode;
}) {
  const reduce = useReducedMotion();
  const wide = useWide();
  const dragged = useRef(false);
  return (
    <div className="swipe-area">
      <AnimatePresence initial={false} custom={direction} mode="popLayout">
        <motion.div
          key={pageKey}
          custom={direction}
          variants={{
            enter: (d: number) => (reduce || d === 0 || wide ? { opacity: 0 } : { x: `${d * 100}%` }),
            center: { x: 0, opacity: 1 },
            exit: (d: number) => (reduce || d === 0 || wide ? { opacity: 0 } : { x: `${-d * 100}%` }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={reduce || wide ? FADE : SPRING_MOMENTUM}
          drag={reduce || wide ? false : 'x'}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={{ left: canNext ? 0.7 : 0.15, right: canPrev ? 0.7 : 0.15 }}
          onDragStart={() => { dragged.current = true; }}
          onDragEnd={(_, info) => {
            setTimeout(() => { dragged.current = false; }, 0);
            const width = window.innerWidth;
            const landing = info.offset.x + project(info.velocity.x, 0.99);
            if (landing < -width * 0.3 && canNext) onGo(1);
            else if (landing > width * 0.3 && canPrev) onGo(-1);
          }}
        >
          {children(() => dragged.current)}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
