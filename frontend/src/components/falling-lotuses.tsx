"use client";

import { useEffect, useRef } from "react";

export function FallingLotuses() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Preload the lotus image
    const img = new Image();
    img.src = "/lotus.png";

    // Set up particles list
    const particles: Array<{
      x: number;
      y: number;
      speedY: number;
      sway: number;
      swaySpeed: number;
      swayRange: number;
      scale: number;
      opacity: number;
    }> = [];

    const maxParticles = 30; // elegant density for background accent

    function createParticle(initY = false) {
      return {
        x: Math.random() * width,
        y: initY ? Math.random() * height : -60,
        speedY: 0.4 + Math.random() * 0.9, // graceful slow descent
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.003 + Math.random() * 0.01,
        swayRange: 20 + Math.random() * 40,
        scale: 0.08 + Math.random() * 0.16, // elegant micro to medium sizes
        opacity: 0.12 + Math.random() * 0.18, // subtle divine alpha
      };
    }

    // Populate initial particles across viewport
    for (let i = 0; i < maxParticles; i++) {
      particles.push(createParticle(true));
    }

    // Resize handler
    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    // Draw frame
    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      if (img.complete) {
        particles.forEach((p, index) => {
          p.y += p.speedY;
          p.sway += p.swaySpeed;

          const currentX = p.x + Math.sin(p.sway) * p.swayRange;

          // Recycle if item drifts out of bounds
          if (p.y > height + 60 || currentX < -60 || currentX > width + 60) {
            particles[index] = createParticle(false);
            return;
          }

          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(currentX, p.y);
          
          const size = 177 * p.scale;
          ctx.drawImage(img, -size / 2, -size / 2, size, size);
          
          ctx.restore();
        });
      }

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none select-none z-[1] w-full h-full"
    />
  );
}
