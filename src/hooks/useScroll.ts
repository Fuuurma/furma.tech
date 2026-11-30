'use client';

import { useEffect, useRef, useState } from 'react';

export type RevealStatus = 'pending' | 'waiting' | 'revealed';

export function revealShown(status: RevealStatus): boolean {
  return status !== 'waiting';
}

export function useInView(threshold = 0.1) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<RevealStatus>('pending');

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver !== 'function') return; // no observer → stay readable

    const rect = element.getBoundingClientRect(); // sync check: in-view content never flashes hidden
    if (
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth
    ) {
      setStatus('revealed');
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStatus('revealed');
          observer.disconnect();
        }
      },
      { threshold }
    );

    observer.observe(element);
    setStatus((s) => (s === 'revealed' ? s : 'waiting')); // revealed is terminal

    return () => observer.disconnect();
  }, [threshold]);

  return [ref, status] as const;
}
