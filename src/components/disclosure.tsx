'use client';

import { useEffect, useRef, type ComponentProps } from 'react';
import { gsap } from 'gsap';

export function Disclosure(props: ComponentProps<'details'>) {
  const details = useRef<HTMLDetailsElement>(null);
  const animated = props.className === 'products-menu';
  const tween = useRef<gsap.core.Tween | null>(null);
  function toggle(show: boolean, immediate = false) {
    const node = details.current;
    if (!node) return;
    const panel = node.querySelector('.nav-dropdown');
    tween.current?.kill();
    if (
      !animated ||
      immediate ||
      !panel ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      node.open = show;
      if (panel) gsap.set(panel, { clearProps: 'opacity,transform' });
      return;
    }
    if (show) {
      node.open = true;
      tween.current = gsap.fromTo(
        panel,
        { opacity: 0, y: -6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.21,
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        },
      );
    } else if (node.open) {
      tween.current = gsap.to(panel, {
        opacity: 0,
        y: -5,
        duration: 0.14,
        ease: 'power1.in',
        onComplete: () => {
          node.open = false;
          gsap.set(panel, { clearProps: 'opacity,transform' });
        },
      });
    }
  }
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (
        details.current?.open &&
        event.target instanceof Node &&
        !details.current.contains(event.target)
      ) {
        tween.current?.kill();
        details.current.open = false;
        const panel = details.current.querySelector('.nav-dropdown');
        if (panel) gsap.set(panel, { clearProps: 'opacity,transform' });
      }
    }
    if (animated) document.addEventListener('pointerdown', outside);
    return () => {
      if (animated) document.removeEventListener('pointerdown', outside);
      tween.current?.kill();
    };
  }, [animated]);
  return (
    <details
      {...props}
      ref={details}
      onClick={(event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest('a')) toggle(false, true);
        if (animated && target.closest('summary')) {
          event.preventDefault();
          toggle(!event.currentTarget.open);
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return;
        event.stopPropagation();
        toggle(false);
        event.currentTarget.querySelector('summary')?.focus();
      }}
    />
  );
}
