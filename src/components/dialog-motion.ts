'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { gsap } from 'gsap';

export function useDialogMotion(
  ref: RefObject<HTMLDialogElement | null>,
  drawer = false,
) {
  const animation = useRef<gsap.core.Tween | null>(null);
  const closePending = useRef(false);
  const offset = (node: HTMLDialogElement) =>
    drawer
      ? { xPercent: node.matches(':dir(rtl)') ? -100 : 100 }
      : { y: 12, opacity: 0 };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(
    () => () => {
      animation.current?.kill();
    },
    [],
  );
  function open() {
    const node = ref.current;
    if (!node || node.open) return;
    closePending.current = false;
    node.showModal();
    if (!reduced())
      animation.current = gsap.fromTo(node, offset(node), {
        xPercent: 0,
        y: 0,
        opacity: 1,
        duration: drawer ? 0.37 : 0.28,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
  }
  function close(immediate = false) {
    const node = ref.current;
    if (!node?.open || (closePending.current && !immediate)) return;
    animation.current?.kill();
    const finish = () => {
      node.close();
      gsap.set(node, { clearProps: 'transform,opacity' });
      closePending.current = false;
    };
    if (immediate || reduced()) {
      finish();
      return;
    }
    closePending.current = true;
    animation.current = gsap.to(node, {
      ...offset(node),
      duration: drawer ? 0.27 : 0.18,
      ease: 'power2.in',
      onComplete: finish,
    });
  }
  return { open, close };
}
