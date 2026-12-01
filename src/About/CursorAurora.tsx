// CursorAurora.jsx
import { useState, useEffect, useRef } from "react";
import styled from '@emotion/styled';

interface Particle {
  x: number;
  y: number;
  size: number;
  hue: number;
}

const TRAIL_LENGTH = 25;
const MOVEMENT_THRESHOLD = 5;
const PARTICLE_SIZE = 20;
const BASE_HUE = 220; // Deep blue base colour
const IDLE_MS = 200;

const CursorAurora = () => {
  const [position, setPosition] = useState({ x: -100, y: -100 });
  const [trail, setTrail] = useState<Particle[]>([]);

  const pos = useRef({ x: -100, y: -100 });
  const lastMoveAt = useRef(0);
  const raf = useRef<number>(0);
  const lastFade = useRef(0);

  // One listener + one animation loop for the component's lifetime
  // (previously both were torn down and rebuilt on every mouse move).
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - pos.current.x;
      const dy = e.clientY - pos.current.y;
      if (Math.hypot(dx, dy) > MOVEMENT_THRESHOLD) lastMoveAt.current = performance.now();
      pos.current = { x: e.clientX, y: e.clientY };
      setPosition(pos.current);
    };

    const tick = (time: number) => {
      const moving = time - lastMoveAt.current < IDLE_MS;
      if (moving) {
        setTrail((prev) => [
          {
            x: pos.current.x + (Math.random() - 0.5) * 10,
            y: pos.current.y + (Math.random() - 0.5) * 10,
            size: PARTICLE_SIZE + Math.random() * 10,
            hue: (BASE_HUE + (Math.random() * 40 - 20)) % 360,
          },
          ...prev,
        ].slice(0, TRAIL_LENGTH));
      } else if (time - lastFade.current > 50) {
        lastFade.current = time;
        // Returning the same array when empty avoids a re-render every frame.
        setTrail((prev) => (prev.length ? prev.slice(0, Math.max(0, prev.length - 2)) : prev));
      }
      raf.current = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove);
    raf.current = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const baseHue = BASE_HUE;
  const trailLength = TRAIL_LENGTH;

  return (
    <CursorContainer>
      {/* Main cursor - now with aurora core */}
      <CursorCore style={{ 
        left: `${position.x}px`, 
        top: `${position.y}px`,
        background: `radial-gradient(circle, 
          hsl(${baseHue}, 100%, 80%) 0%, 
          hsl(${baseHue + 20}, 100%, 60%) 70%, 
          transparent 90%)`
      }} />
      
      {/* Aurora trail particles */}
      {trail.map((particle, index) => {
        const progress = index / trailLength;
        return (
          <AuroraParticle
            key={index}
            style={{
              left: `${particle.x}px`,
              top: `${particle.y}px`,
              width: `${particle.size * (1 - progress * 0.7)}px`,
              height: `${particle.size * (1 - progress * 0.7)}px`,
              opacity: 1 - progress * 0.9,
              background: `radial-gradient(circle, 
                hsla(${particle.hue}, 100%, 70%, 0.8) 0%, 
                hsla(${particle.hue + 30}, 100%, 50%, 0.3) 100%)`,
              filter: `blur(${8 - progress * 6}px)`,
              transform: `translate(-50%, -50%) scale(${1 + progress})`
            }}
          />
        );
      })}
    </CursorContainer>
  );
};

// Styled components
const CursorContainer = styled.div`
  position: fixed;
  pointer-events: none;
  z-index: 9999;
  mix-blend-mode: screen;
`;

const CursorCore = styled.div`
  position: absolute;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
  will-change: transform;
  filter: blur(1px);
`;

const AuroraParticle = styled.div`
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  will-change: transform, opacity, filter;
  transition: 
    opacity 0.3s ease-out,
    transform 0.4s cubic-bezier(0.2, 0.8, 0.4, 1);
`;

export default CursorAurora;