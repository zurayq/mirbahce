'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

export function EditorialReveal({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = element.current;
    if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let animation: gsap.core.Tween | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        const image = node.querySelector('img');
        if (image)
          animation = gsap.from(image, {
            opacity: 0.72,
            scale: 1.025,
            duration: 0.72,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          });
        observer.disconnect();
      },
      { threshold: 0.16 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      animation?.revert();
    };
  }, []);
  return (
    <div ref={element} className={className + ' editorial-reveal'}>
      {children}
    </div>
  );
}
