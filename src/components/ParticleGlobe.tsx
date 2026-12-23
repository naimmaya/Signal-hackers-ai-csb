import { useEffect, useRef } from 'react';
import type { AssistantStatus } from '../types';

interface ParticleGlobeProps {
  status: AssistantStatus;
  audioLevelRef: React.MutableRefObject<number>;
  className?: string;
}

interface SpherePoint {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
  isAmber: boolean;
}

interface OrbitRingPoint {
  angle: number;
  radiusScale: number;
  tiltX: number;
  tiltZ: number;
  isAmber: boolean;
  size: number;
}

export function ParticleGlobe({
  status,
  audioLevelRef,
  className = '',
}: ParticleGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusRef = useRef<AssistantStatus>(status);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Generate Fibonacci sphere particles (matches Archer AI cyan + amber globe)
    const count = 420;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const points: SpherePoint[] = [];

    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      // Bias amber cluster to one rotating crescent side like the reference video
      const isAmber = x < -0.18 || (Math.abs(y) < 0.25 && z > 0.55 && i % 3 === 0);
      points.push({
        x,
        y,
        z,
        size: isAmber ? 1.45 + (i % 3) * 0.45 : 1.15 + (i % 4) * 0.35,
        phase: (i * 0.37) % (Math.PI * 2),
        isAmber,
      });
    }

    const ringParticles: OrbitRingPoint[] = [];
    for (let i = 0; i < 64; i++) {
      ringParticles.push({
        angle: (i / 64) * Math.PI * 2,
        radiusScale: i % 2 === 0 ? 1.13 : 1.07,
        tiltX: i % 2 === 0 ? 0.52 : -0.68,
        tiltZ: i % 2 === 0 ? -0.35 : 0.45,
        isAmber: i % 4 === 0,
        size: i % 8 === 0 ? 2.1 : 1.25,
      });
    }

    let animId = 0;
    let rotY = 0.25;
    let rotX = 0.16;
    let time = 0;
    let smoothedLevel = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawOrbitRing = (
      cx: number,
      cy: number,
      radius: number,
      tiltX: number,
      tiltZ: number,
      spin: number,
      strokeColor: string,
      lineWidth: number
    ) => {
      ctx.save();
      ctx.beginPath();
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius * Math.cos(tiltX);
        const pz = Math.sin(a) * radius * Math.sin(tiltX);

        const rx = px * Math.cos(spin) - pz * Math.sin(spin);
        const rz = px * Math.sin(spin) + pz * Math.cos(spin);

        const fx = rx * Math.cos(tiltZ) - py * Math.sin(tiltZ);
        const fy = rx * Math.sin(tiltZ) + py * Math.cos(tiltZ);
        const depth = 1 + rz / (radius * 4.2);

        const sx = cx + fx * depth;
        const sy = cy + fy * depth;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      resize();
      const width = canvas.getBoundingClientRect().width;
      const height = canvas.getBoundingClientRect().height;
      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.34;

      const curStatus = statusRef.current;
      const rawLevel = audioLevelRef.current || 0;
      smoothedLevel += (rawLevel - smoothedLevel) * 0.16;

      const motionFactor = prefersReducedMotion ? 0.15 : 1;
      const speedBoost =
        curStatus === 'speaking'
          ? 2.1
          : curStatus === 'thinking' || curStatus === 'connecting'
          ? 2.5
          : curStatus === 'listening'
          ? 1.45
          : 0.72;

      time += 0.018 * motionFactor;
      rotY += 0.0065 * speedBoost * motionFactor;
      rotX = 0.16 + Math.sin(time * 0.55) * 0.08;

      const pulse =
        curStatus === 'speaking'
          ? 1 + smoothedLevel * 0.24 + Math.sin(time * 6) * 0.025
          : curStatus === 'listening'
          ? 1 + smoothedLevel * 0.18 + Math.sin(time * 3.5) * 0.018
          : curStatus === 'thinking' || curStatus === 'connecting'
          ? 1 + Math.sin(time * 4.2) * 0.035
          : 1 + Math.sin(time * 1.6) * 0.015;

      const radius = baseRadius * pulse;

      ctx.clearRect(0, 0, width, height);

      // Ambient radial aura behind globe
      const aura = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius * 1.48);
      if (curStatus === 'speaking') {
        aura.addColorStop(0, 'rgba(245, 158, 11, 0.20)');
        aura.addColorStop(0.5, 'rgba(14, 165, 233, 0.12)');
        aura.addColorStop(1, 'rgba(3, 10, 15, 0)');
      } else if (curStatus === 'thinking' || curStatus === 'connecting') {
        aura.addColorStop(0, 'rgba(16, 185, 129, 0.20)');
        aura.addColorStop(0.5, 'rgba(6, 182, 212, 0.12)');
        aura.addColorStop(1, 'rgba(3, 10, 15, 0)');
      } else if (curStatus === 'error') {
        aura.addColorStop(0, 'rgba(239, 68, 68, 0.18)');
        aura.addColorStop(1, 'rgba(3, 10, 15, 0)');
      } else {
        aura.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
        aura.addColorStop(0.52, 'rgba(245, 158, 11, 0.06)');
        aura.addColorStop(1, 'rgba(3, 10, 15, 0)');
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Subtle outer wireframe boundary ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.02, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Gyroscopic orbital rings
      drawOrbitRing(
        cx,
        cy,
        radius * 1.16,
        0.58,
        -0.42 + Math.sin(time * 0.4) * 0.08,
        time * 0.35,
        curStatus === 'speaking' ? 'rgba(251, 191, 36, 0.55)' : 'rgba(245, 158, 11, 0.38)',
        1.15
      );
      drawOrbitRing(
        cx,
        cy,
        radius * 1.09,
        -0.72,
        0.52 + Math.cos(time * 0.3) * 0.08,
        -time * 0.28,
        'rgba(34, 211, 238, 0.38)',
        1.0
      );
      drawOrbitRing(
        cx,
        cy,
        radius * 1.24,
        1.12,
        0.15,
        time * 0.2,
        'rgba(16, 185, 129, 0.20)',
        0.85
      );

      // Project & depth-sort sphere points
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = points.map((p) => {
        const wave =
          curStatus === 'speaking' || curStatus === 'listening'
            ? 1 + Math.sin(p.phase + time * 5.2) * (0.04 + smoothedLevel * 0.12)
            : 1 + Math.sin(p.phase + time * 1.8) * 0.014;

        const px = p.x * wave;
        const py = p.y * wave;
        const pz = p.z * wave;

        const x1 = px * cosY - pz * sinY;
        const z1 = px * sinY + pz * cosY;
        const y2 = py * cosX - z1 * sinX;
        const z2 = py * sinX + z1 * cosX;

        const perspective = 3.2 / (3.2 - z2);
        return {
          sx: cx + x1 * radius * perspective,
          sy: cy + y2 * radius * perspective,
          z: z2,
          r: Math.max(0.7, p.size * perspective * (0.85 + smoothedLevel * 0.3)),
          isAmber: p.isAmber,
          alpha: Math.max(0.14, Math.min(0.98, 0.26 + (z2 + 1) * 0.38)),
        };
      });

      projected.sort((a, b) => a.z - b.z);

      for (let i = 0; i < projected.length; i++) {
        const pt = projected[i];
        if (curStatus === 'error') {
          ctx.fillStyle = `rgba(248, 113, 113, ${pt.alpha.toFixed(2)})`;
        } else if (pt.isAmber) {
          ctx.fillStyle =
            curStatus === 'speaking'
              ? `rgba(253, 224, 71, ${Math.min(1, pt.alpha * 1.12).toFixed(2)})`
              : `rgba(251, 191, 36, ${pt.alpha.toFixed(2)})`;
        } else if (curStatus === 'thinking' || curStatus === 'connecting') {
          ctx.fillStyle = `rgba(52, 211, 153, ${pt.alpha.toFixed(2)})`;
        } else {
          ctx.fillStyle = `rgba(34, 211, 238, ${pt.alpha.toFixed(2)})`;
        }

        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Orbiting tracer dots on rings
      for (let i = 0; i < ringParticles.length; i += 4) {
        const rp = ringParticles[i];
        const a = rp.angle + time * (rp.isAmber ? 0.55 : -0.45);
        const rr = radius * rp.radiusScale;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr * Math.cos(rp.tiltX);
        const pz = Math.sin(a) * rr * Math.sin(rp.tiltX);
        const fx = px * Math.cos(rp.tiltZ) - py * Math.sin(rp.tiltZ);
        const fy = px * Math.sin(rp.tiltZ) + py * Math.cos(rp.tiltZ);
        const alpha = Math.max(0.2, Math.min(0.95, 0.45 + pz / (rr * 2.2)));
        ctx.fillStyle = rp.isAmber
          ? `rgba(251, 191, 36, ${alpha.toFixed(2)})`
          : `rgba(103, 232, 249, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx + fx, cy + fy, rp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [audioLevelRef]);

  return (
    <canvas
      ref={canvasRef}
      className={`block w-full h-full select-none pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}
