"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";

export const ENTER = [0.08, 1, 0.2, 1] as const;

/** Section enter: opacity, y 16, blur 6, 1.2s. Reduced motion: opacity only. */
export function Reveal({ children, delay = 0, className, style }: { children: React.ReactNode; delay?: number; className?: string; style?: React.CSSProperties }) {
  const rm = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={rm ? { opacity: 0 } : { opacity: 0, y: 16, filter: "blur(6px)" }}
      animate={rm ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: rm ? 0.2 : 1.2, ease: ENTER, delay: rm ? 0 : delay }}
    >
      {children}
    </motion.div>
  );
}

/** Stagger delay: 60ms per item, no delay past the tenth. */
export const stagger = (i: number) => (i < 10 ? i * 0.06 : 0);

/** Short count up (600ms) with tabular numbers. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const rm = useReducedMotion();
  const [shown, setShown] = useState(rm ? value : 0);
  const prev = useRef(0);
  useEffect(() => {
    if (rm) { setShown(value); prev.current = value; return; }
    const c = animate(prev.current, value, { duration: 0.6, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => c.stop();
  }, [value, rm]);
  return <span className="num">{format(shown)}</span>;
}

/** Digits roll in when the text changes. */
export function Roll({ text }: { text: string }) {
  const rm = useReducedMotion();
  const chars = [...text];
  return (
    <span className="roll" aria-label={text}>
      {chars.map((ch, i) => {
        const fromRight = chars.length - i;
        return rm ? (
          <span key={`${fromRight}`} aria-hidden>{ch}</span>
        ) : (
          <motion.span
            key={`${fromRight}-${ch}`}
            aria-hidden
            initial={{ y: "70%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            {ch}
          </motion.span>
        );
      })}
    </span>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
      <span className="knob" />
    </button>
  );
}
