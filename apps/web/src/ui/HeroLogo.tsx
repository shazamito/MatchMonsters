import { useEffect, useRef } from 'react';

/** Logo da tela inicial: "respira" (CSS) e se desloca 5–10 px no sentido oposto ao mouse ou à inclinação do celular. */
export function HeroLogo({ src }: { src: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const MAX = 9;
    let frame = 0;
    const set = (nx: number, ny: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--px', `${(-nx * MAX).toFixed(1)}px`);
        el.style.setProperty('--py', `${(-ny * MAX).toFixed(1)}px`);
      });
    };
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      set(clamp((e.clientX / window.innerWidth) * 2 - 1), clamp((e.clientY / window.innerHeight) * 2 - 1));
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      set(clamp(e.gamma / 25), clamp((e.beta - 45) / 25));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('deviceorientation', onTilt, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, []);
  return (
    <h1 className="hero-logo" ref={ref}>
      <img src={src} alt="Match Monsters" />
    </h1>
  );
}
