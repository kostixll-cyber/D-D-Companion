import { useState, useRef, useEffect } from "react";
export function Effect({ hp }: { hp: number }) {
  const last = useRef(hp);
  const [change, set] = useState<{ delta: number; id: number }>();
  useEffect(() => {
    const delta = hp - last.current;
    last.current = hp;
    if (!delta) return;
    set({ delta, id: performance.now() });
    const timer = setTimeout(() => set(undefined), 1450);
    return () => clearTimeout(timer);
  }, [hp]);
  return change ? (
    <span
      aria-live="polite"
      data-testid="effect"
      key={change.id}
      className={change.delta < 0 ? "hit fx" : "heal fx"}
    >
      <b>
        {change.delta > 0 ? "+" : ""}
        {change.delta}
      </b>
    </span>
  ) : null;
}
