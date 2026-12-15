import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { onToast } from '../lib/toast.ts';
import { FADE } from '../lib/motion.ts';

export function Toaster() {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => onToast((text) => setMsg({ text, id: Date.now() })), []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <AnimatePresence>
      {msg && (
        <motion.div key={msg.id} className="toast" role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE}>
          {msg.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
