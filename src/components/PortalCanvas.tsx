/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { GestureType, ThemeConfig, THEMES } from "../types";

interface PortalCanvasProps {
  activeGesture: GestureType;
  theme: ThemeConfig;
  indexFingerTip: { x: number; y: number } | null; // Coordinate normalized 0-1
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  baseSize: number;
  color: string;
  angle: number;
  speed: number;
  distance: number;
  alpha: number;
  birth: number;
}

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  width: number;
  height: number;
  color: string;
  alpha: number;
  decay: number;
}

export default function PortalCanvas({
  activeGesture,
  theme,
  indexFingerTip,
}: PortalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 600, height: 600 });
  
  // Keep arrays in refs for fast animation access without state-trigger cycles
  const particlesRef = useRef<Particle[]>([]);
  const confettiRef = useRef<Confetti[]>([]);
  const currentGestureRef = useRef<GestureType>(activeGesture);
  const lastGestureRef = useRef<GestureType>(activeGesture);
  const fingerPosRef = useRef<{ x: number; y: number } | null>(null);
  
  // Synchronize dynamic refs to bypass hook closures in callback loops
  useEffect(() => {
    lastGestureRef.current = currentGestureRef.current;
    currentGestureRef.current = activeGesture;

    // Detect Victory trigger for canvas confetti outburst
    if (activeGesture === "Victory" && lastGestureRef.current !== "Victory") {
      triggerConfettiBurst();
    }
  }, [activeGesture]);

  useEffect(() => {
    fingerPosRef.current = indexFingerTip;
  }, [indexFingerTip]);

  // Handle ResizeObserver to stay strictly aligned with Desktop layout ratios without hard resets
  useEffect(() => {
    if (!containerRef.current) return;
    
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        const w = width || 500;
        const h = height || 500;
        setDimensions({ width: w, height: h });
      }
    });
    
    resizeObserver.observe(containerRef.current);
    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Initialize normal base canvas particles
  const initParticles = (width: number, height: number) => {
    const arr: Particle[] = [];
    const count = 180;
    const cx = width / 2;
    const cy = height / 2;
    
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 40 + Math.random() * (Math.min(width, height) * 0.4);
      const speed = 0.5 + Math.random() * 1.5;
      const baseSize = 1.5 + Math.random() * 3.5;
      
      const randomColor = theme.particleColors[Math.floor(Math.random() * theme.particleColors.length)];

      arr.push({
        x: cx + Math.cos(angle) * distance,
        y: cy + Math.sin(angle) * distance,
        vx: 0,
        vy: 0,
        size: baseSize,
        baseSize,
        color: randomColor,
        angle,
        speed,
        distance,
        alpha: 0.1 + Math.random() * 0.8,
        birth: Math.random() * 1000
      });
    }
    particlesRef.current = arr;
  };

  // Run dynamic initialisation once or when dimension changes dramatically (e.g. startup)
  useEffect(() => {
    initParticles(dimensions.width, dimensions.height);
  }, [dimensions.width, dimensions.height]);

  // Trigger Victory confetti splash
  const triggerConfettiBurst = () => {
    const cx = dimensions.width / 2;
    const cy = dimensions.height / 2;
    
    // If fingertip is available, burst confetti exactly where the finger is!
    let burstX = cx;
    let burstY = cy;
    if (fingerPosRef.current) {
      // Mirror x for natural mapping
      burstX = (1 - fingerPosRef.current.x) * dimensions.width;
      burstY = fingerPosRef.current.y * dimensions.height;
    }

    const confettiColors = ["#ef4444", "#3b82f6", "#10b981", "#facc15", "#a855f7", "#ec4899", "#06b6d4", "#f97316"];
    const localConfetti: Confetti[] = [];
    
    for (let i = 0; i < 70; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = 4 + Math.random() * 10;
      
      const radWidth = 4 + Math.random() * 8;
      const radHeight = 6 + Math.random() * 12;

      localConfetti.push({
        x: burstX,
        y: burstY,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - (2 + Math.random() * 5), // boost upwards
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 0.3,
        width: radWidth,
        height: radHeight,
        color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
        alpha: 1.0,
        decay: 0.008 + Math.random() * 0.015
      });
    }
    
    confettiRef.current = [...confettiRef.current, ...localConfetti];
  };

  // High performance Canvas Draw Loop
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let timeStep = 0;
    
    const updateLoop = () => {
      timeStep++;
      ctx.clearRect(0, 0, dimensions.width, dimensions.height);
      
      // Render subtle retro canvas grid lines for visual depth
      ctx.strokeStyle = "rgba(255, 255, 255, 0.02)";
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < dimensions.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, dimensions.height);
        ctx.stroke();
      }
      for (let y = 0; y < dimensions.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(dimensions.width, y);
        ctx.stroke();
      }

      const cx = dimensions.width / 2;
      const cy = dimensions.height / 2;
      
      const gesture = currentGestureRef.current;
      const fPos = fingerPosRef.current;
      
      // Calculate tracked finger tip point mapped to canvas space
      let trackedX = cx;
      let trackedY = cy;
      if (fPos) {
        // Mirror x back to align with local webcam flipping
        trackedX = (1 - fPos.x) * dimensions.width;
        trackedY = fPos.y * dimensions.height;
      }

      // Draw the Gravity Orb/Singularity Nebula if Pointing_Up detected
      if (gesture === "Pointing_Up") {
        ctx.save();
        const grad = ctx.createRadialGradient(trackedX, trackedY, 2, trackedX, trackedY, 60);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        grad.addColorStop(0.2, theme.primary);
        grad.addColorStop(0.6, theme.secondary);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(trackedX, trackedY, 60, 0, Math.PI * 2);
        ctx.fill();
        
        // Additional neon orbiting rings
        ctx.strokeStyle = theme.primary;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(trackedX, trackedY, 25 + Math.sin(timeStep * 0.1) * 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = theme.secondary;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(
          trackedX, 
          trackedY, 
          40 + Math.cos(timeStep * 0.05) * 8, 
          15, 
          timeStep * 0.02, 
          0, 
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      } else {
        // Draw standard ambient center ring portal outline
        ctx.strokeStyle = theme.primary;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = theme.primary;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, 140 + Math.sin(timeStep * 0.03) * 8, 0, Math.PI * 2);
        ctx.stroke();
        
        // Second orbiting cyber-ring
        ctx.strokeStyle = theme.secondary;
        ctx.lineWidth = 0.5;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(
          cx, 
          cy, 
          170, 
          80 + Math.cos(timeStep * 0.02) * 20, 
          timeStep * 0.005, 
          0, 
          Math.PI * 2
        );
        ctx.stroke();
      }

      // Update and Draw regular particles
      const particles = particlesRef.current;
      particles.forEach((p) => {
        // Dynamic theme-color interpolation
        const themeColors = theme.particleColors;
        if (!themeColors.includes(p.color)) {
          // If theme changed, slowly transition color toward a valid active theme hue
          p.color = themeColors[Math.floor(p.birth) % themeColors.length];
        }

        if (gesture === "Closed_Fist") {
          // Chronos Freeze: Decelerate immediately down to absolute zero
          p.vx *= 0.7;
          p.vy *= 0.7;
          p.x += p.vx;
          p.y += p.vy;
          
          // Micro vibrations
          p.x += (Math.random() - 0.5) * 0.1;
          p.y += (Math.random() - 0.5) * 0.1;

        } else if (gesture === "Open_Palm") {
          // Expand Matrix: Powerful repulsive velocity from center outward
          const dx = p.x - cx;
          const dy = p.y - cy;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const pushForce = Math.max(0.1, (280 - dist) / 15);
          
          p.vx += (dx / dist) * pushForce * 0.45;
          p.vy += (dy / dist) * pushForce * 0.45;
          
          // Friction
          p.vx *= 0.88;
          p.vy *= 0.88;
          
          p.x += p.vx;
          p.y += p.vy;
          
          // Limit boundary
          if (p.x < 0 || p.x > dimensions.width || p.y < 0 || p.y > dimensions.height) {
            // Respawn in center
            p.x = cx + (Math.random() - 0.5) * 30;
            p.y = cy + (Math.random() - 0.5) * 30;
            p.vx = 0;
            p.vy = 0;
          }

        } else if (gesture === "Pointing_Up") {
          // Pointing Up: Pull particles orbitally towards the target finger position (Magnetic gravity)
          const dx = trackedX - p.x;
          const dy = trackedY - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;

          if (dist < 350) {
            // Gravitational pull
            const pull = (350 - dist) / 120;
            p.vx += (dx / dist) * pull * 0.25;
            p.vy += (dy / dist) * pull * 0.25;
            
            // Tangential orbit vector
            const tx = -dy / dist;
            const ty = dx / dist;
            p.vx += tx * 0.35;
            p.vy += ty * 0.35;
          } else {
            // Ambient drift back
            p.vx += (cx - p.x) * 0.001;
            p.vy += (cy - p.y) * 0.001;
          }

          p.vx *= 0.94;
          p.vy *= 0.94;
          p.x += p.vx;
          p.y += p.vy;

        } else {
          // Normal State: Swirling cyberpunk whirlpool orbit
          p.angle += p.speed * 0.01;
          const targetX = cx + Math.cos(p.angle) * p.distance;
          const targetY = cy + Math.sin(p.angle) * p.distance;
          
          // Gentle spring-back to vortex
          p.vx += (targetX - p.x) * 0.02;
          p.vy += (targetY - p.y) * 0.02;
          
          p.vx *= 0.92;
          p.vy *= 0.92;
          
          p.x += p.vx;
          p.y += p.vy;
        }

        // Draw normal particle
        ctx.save();
        ctx.fillStyle = p.color;
        
        ctx.shadowColor = p.color;
        // High quality glow only for larger particles
        if (p.size > 3.0) {
          ctx.shadowBlur = Math.abs(Math.sin(timeStep * 0.05 + p.birth)) * 8 + 2;
        }
        
        ctx.beginPath();
        const finalAlpha = gesture === "Closed_Fist" ? p.alpha * 0.6 : p.alpha;
        ctx.globalAlpha = finalAlpha;
        
        // Flicker pulsation size in real-time
        const pulseSize = p.size * (0.8 + Math.abs(Math.sin(timeStep * 0.04 + p.birth)) * 0.4);
        ctx.arc(p.x, p.y, pulseSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Update and Draw active victory confetti instances
      const confettis = confettiRef.current;
      confettiRef.current = confettis.filter((c) => {
        // Gravity and drag
        c.vy += 0.15; // Gravity pull downwards
        c.vx *= 0.98;
        c.vy *= 0.98;
        
        c.x += c.vx;
        c.y += c.vy;
        
        c.rotation += c.rotationSpeed;
        c.alpha -= c.decay;

        if (c.alpha <= 0) return false; // filter out expired confetti particles

         // Draw confetti as rotating 3D rectangles or circles
        ctx.save();
        ctx.fillStyle = c.color;
        ctx.globalAlpha = c.alpha;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        
        // Custom 3D folding oscillation effect
        const scaleX = Math.cos(c.rotation * 2);
        ctx.scale(scaleX, 1);
        
        ctx.fillRect(-c.width / 2, -c.height / 2, c.width, c.height);
        ctx.restore();
        
        return true;
      });

      animId = requestAnimationFrame(updateLoop);
    };

    updateLoop();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [dimensions, theme]);

  return (
    <div 
      ref={containerRef} 
      className="relative w-full h-full min-h-[400px] flex items-center justify-center overflow-hidden"
    >
      {/* Background themed glow */}
      <div 
        className={`absolute inset-0 bg-radial transition-all duration-1000 ${theme.bgGlowClass} z-0`} 
      />
      
      {/* Interactive Canvas HUD component */}
      <canvas
        id="portal-canvas"
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="relative z-10 block max-w-full aspect-square pointer-events-none drop-shadow-[0_0_30px_rgba(6,182,212,0.15)]"
      />
      
      {/* Futuristic technical HUD corner markers */}
      <div className="absolute top-4 left-4 z-20 font-mono text-[9px] text-white/25 flex flex-col pointer-events-none select-none">
        <span>PORTAL COORDS // INT-V2.4</span>
        <span>RESOLUTION: {dimensions.width}x{dimensions.height} px</span>
      </div>
      <div className="absolute top-4 right-4 z-20 font-mono text-[9px] text-white/25 text-right pointer-events-none select-none">
        <span>REF SYSTEM: SOLAR_SYS_V</span>
        <span>FPS: 60 // LOCK GREEN</span>
      </div>
      <div className="absolute bottom-4 left-4 z-20 font-mono text-[9px] text-white/25 flex flex-col pointer-events-none select-none">
        <span>ACTIVE SYSTEM MATRIX</span>
        <span>DRAG COEFFICIENT: 0.94</span>
      </div>
      <div className="absolute bottom-4 right-4 z-20 font-mono text-[9px] text-white/25 text-right pointer-events-none select-none">
        <span>THEME STATUS // OK</span>
        <span>{theme.name.toUpperCase()}</span>
      </div>

      {/* Decorative portal center portal status overlay */}
      <div className="absolute pointer-events-none z-0 border border-dashed border-cyan-500/10 rounded-full w-[260px] h-[260px] animate-[spin_50s_linear_infinite]" />
      <div className="absolute pointer-events-none z-0 border border-dashed border-blue-500/5 rounded-full w-[340px] h-[340px] animate-[spin_80s_linear_infinite_reverse]" />
    </div>
  );
}
