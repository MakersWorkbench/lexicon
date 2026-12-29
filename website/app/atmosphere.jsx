"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, ArrowDown, Pause, Play } from "lucide-react";

const scenes = [
  ["land", "Titan", "3D model"],
  ["car", "Vortex", "Vehicle"],
  ["world", "The Rift", "World map"],
];
function Particles({ scene, paused }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const hero = canvas.parentElement;
    let w,
      h,
      frame,
      last,
      visible = true;
    const mouse = { x: -500, y: -500 };
    const stars = Array.from({ length: 380 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: Math.random() ** 3,
      phase: Math.random() * 6.28,
      dx: 0,
      dy: 0,
    }));
    function resize() {
      w = hero.clientWidth;
      h = hero.clientHeight;
      const d = Math.min(window.devicePixelRatio, 1.6);
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (paused) paint(0);
    }
    function point(e) {
      const r = hero.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    }
    function leave() {
      mouse.x = mouse.y = -500;
    }
    function paint(t) {
      const dt = paused ? 0 : Math.min(2.5, (t - (last ?? t)) / 16.67);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const p of stars.slice(0, Math.min(380, Math.floor(w * 0.28)))) {
        const x = p.x * w,
          y = p.y * h,
          z = p.z;
        const dx = x - mouse.x,
          dy = y - mouse.y,
          distance = Math.hypot(dx, dy);
        const force = Math.max(0, 1 - distance / 165);
        p.dx += (dx * 0.85 * force - p.dx) * 0.065 * dt;
        p.dy += (dy * 0.85 * force - p.dy) * 0.065 * dt;
        const speed = 0.17 + z * 1.1;
        p.x =
          (p.x +
            (dt *
              speed *
              (scene === 1 ? -2 : 0.52 + Math.sin(t * 0.001 + p.phase) * 0.6)) /
              w +
            1) %
          1;
        p.y = (p.y - (dt * speed * (scene === 1 ? 0.23 : 0.85)) / h + 1) % 1;
        ctx.save();
        ctx.translate(x + p.dx, y + p.dy);
        ctx.rotate(
          scene === 1 ? 1.45 : 0.55 + Math.sin(t * 0.001 + p.phase) * 0.45,
        );
        ctx.globalAlpha =
          (0.62 + 0.36 * Math.sin(t * 0.002 + p.phase)) *
          (0.5 + z * 0.5) *
          (x < w * 0.45 ? 0.37 : 1);
        ctx.fillStyle = z > 0.8 ? "#eaff95" : "#acf600";
        if (z > 0.66) {
          ctx.shadowBlur = 9;
          ctx.shadowColor = "#bbff00";
        }
        ctx.fillRect(
          0,
          0,
          0.75 + z * 1.55,
          1.2 + z * z * (scene === 1 ? 16 : 6),
        );
        ctx.restore();
      }
      if (!paused && visible) frame = requestAnimationFrame(paint);
    }
    resize();
    const size = new ResizeObserver(resize);
    size.observe(hero);
    const watch = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) paint(performance.now());
    });
    watch.observe(hero);
    hero.addEventListener("pointermove", point);
    hero.addEventListener("pointerleave", leave);
    return () => {
      watch.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", point);
      hero.removeEventListener("pointerleave", leave);
    };
  }, [scene, paused]);
  return <canvas aria-hidden ref={ref} />;
}
export default function Atmosphere({ children }) {
  const [scene, set] = useState(0),
    [paused, pause] = useState(true);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => pause(q.matches);
    change();
    q.addEventListener("change", change);
    return () => q.removeEventListener("change", change);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("entered");
            observer.unobserve(entry.target);
          }
      },
      { rootMargin: "0px 0px -5% 0px" },
    );
    const targets = document.querySelectorAll(
      ".spread figure,.walkImage,.handoff,.block h2,.rail,.screen,.trace,.console,.columns article,.directory details,.installer,.support",
    );
    targets.forEach((el) => {
      el.classList.add("reveal");
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.motion = paused ? "off" : "on";
  }, [paused]);
  function next(delta) {
    set((v) => (v + delta + 3) % 3);
  }
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      if (!document.hidden && scrollY < innerHeight * 0.6) next(1);
    }, 12000);
    return () => clearInterval(timer);
  }, [paused, scene]);
  return (
    <section className="hero">
      {scenes.map(([id], i) => (
        <div
          key={id}
          className={"scene " + (i === scene ? "current " : "") + id}
        >
          <img
            alt=""
            fetchPriority={i ? "low" : "high"}
            src={"./" + id + ".webp"}
          />
        </div>
      ))}
      <div className="veil" />
      <Particles scene={scene} paused={paused} />
      <div className="wrap headline">{children}</div>
      <div className="wrap reel">
        <a href="#features" className="explore">
          <ArrowDown />
          Explore Lexicon
        </a>
        <div className="sceneName" aria-live="off">
          <em>0{scene + 1}</em> / 03 <strong>{scenes[scene][1]}</strong>{" "}
          {scenes[scene][2]}
        </div>
        <button aria-label="Previous scene" onClick={() => next(-1)}>
          <ArrowLeft />
        </button>
        <button
          aria-label={paused ? "Enable motion" : "Pause motion"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
        <button aria-label="Next scene" onClick={() => next(1)}>
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}
