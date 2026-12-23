import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
export default function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return createPortal(
    <motion.div className="x-shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={close}>
      <motion.div role="dialog" aria-modal="true" aria-label={title} className="x-sheet" initial={{ y: 70, scale: 0.96 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", bounce: 0.25 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center gap-3"><h2 className="display text-xl break-words min-w-0">{title}</h2><button type="button" className="x-round" onClick={close} aria-label="Закрыть">✕</button></div>
        {children}
      </motion.div>
    </motion.div>, document.body);
}
