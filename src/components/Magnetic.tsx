import { useRef, useState, type ReactNode, type MouseEvent } from 'react';

interface MagneticProps {
  children: ReactNode;
  strength?: number;
}

/**
 * Desplaza levemente su contenido hacia el puntero (efecto "imán").
 * CSS puro (transform + transition): sin framer-motion, y sin movimiento si
 * el visitante pidió reducir animaciones (motion-reduce).
 */
export default function Magnetic({ children, strength = 0.3 }: MagneticProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: MouseEvent) => {
    if (!ref.current) return;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    setOffset({
      x: (e.clientX - (left + width / 2)) * strength,
      y: (e.clientY - (top + height / 2)) * strength,
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      className="inline-block transition-transform duration-300 ease-out will-change-transform motion-reduce:transform-none motion-reduce:transition-none"
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
    >
      {children}
    </div>
  );
}
