import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';

const PROFILE = {
  name: 'G HariHaran',
  email: 'ghariharan200214@gmail.com',
  linkedin: 'https://www.linkedin.com/in/hariharan-g-483097292/',
  github: 'https://github.com/H6ri19',
  image: '/hariharan.jpg',
};

export const AboutView: React.FC = () => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [copied, setCopied] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 18;
    const rx = -(y - 0.5) * 16;
    setTilt({ rx, ry, gx: x * 100, gy: y * 100 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="perspective-stage animate-fade-in-up relative flex min-h-[78vh] items-center justify-center overflow-hidden rounded-3xl border border-slate-200/70 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 shadow-2xl dark:border-slate-800 sm:p-10">
      {/* Ambient 3D glowing background orbs */}
      <div className="animate-float-3d pointer-events-none absolute -left-16 -top-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />
      <div className="animate-float-3d-alt pointer-events-none absolute -bottom-20 -right-12 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div className="animate-float-3d pointer-events-none absolute right-1/4 top-12 h-40 w-40 rounded-full bg-cyan-400/15 blur-2xl" />

      {/* Subtle perspective grid floor */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(129,140,248,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(129,140,248,0.35) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
          transform: 'perspective(500px) rotateX(62deg)',
          transformOrigin: 'bottom center',
        }}
      />

      {/* Pure CSS 3D floating cube (top right) */}
      <div className="pointer-events-none absolute right-10 top-10 hidden sm:block">
        <div className="cube-3d">
          <div className="cube-face cube-front" />
          <div className="cube-face cube-back" />
          <div className="cube-face cube-right" />
          <div className="cube-face cube-left" />
          <div className="cube-face cube-top" />
          <div className="cube-face cube-bottom" />
        </div>
      </div>

      {/* Pure CSS 3D floating diamond (bottom left) */}
      <div className="animate-float-3d-alt pointer-events-none absolute bottom-12 left-12 hidden h-14 w-14 rotate-45 rounded-2xl border border-cyan-400/40 bg-cyan-400/10 backdrop-blur-sm sm:block" />

      {/* Interactive 3D Tilt Profile Card */}
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="preserve-3d relative z-10 w-full max-w-2xl cursor-default transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        <div className="preserve-3d relative overflow-hidden rounded-3xl border border-white/15 bg-white/10 p-7 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-10">
          {/* Dynamic mouse-follow glossy sheen */}
          <div
            className="pointer-events-none absolute inset-0 opacity-50 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.22), transparent 55%)`,
            }}
          />

          <div className="preserve-3d relative flex flex-col items-center gap-8 md:flex-row md:items-center">
            {/* 3D Orbital Portrait */}
            <div
              className="preserve-3d relative flex h-48 w-48 shrink-0 items-center justify-center sm:h-52 sm:w-52"
              style={{ transform: 'translateZ(48px)' }}
            >
              {/* Spinning 3D orbital rings */}
              <div className="animate-orbit-spin pointer-events-none absolute inset-0 rounded-full border-2 border-indigo-400/60 shadow-[0_0_24px_rgba(129,140,248,0.45)]" />
              <div className="animate-orbit-spin-rev pointer-events-none absolute -inset-2 rounded-full border-2 border-cyan-300/45 shadow-[0_0_20px_rgba(34,211,238,0.35)]" />

              {/* Portrait frame */}
              <div className="relative h-40 w-40 overflow-hidden rounded-full border-[3px] border-white/70 bg-slate-800 shadow-[0_20px_40px_rgba(0,0,0,0.5)] sm:h-44 sm:w-44">
                <img
                  src={PROFILE.image}
                  alt={PROFILE.name}
                  className="h-full w-full object-cover object-[50%_28%]"
                />
              </div>
            </div>

            {/* Name & Contact Details */}
            <div
              className="preserve-3d flex-1 space-y-5 text-center md:text-left"
              style={{ transform: 'translateZ(36px)' }}
            >
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-200">
                  <Sparkles className="h-3 w-3" />
                  About &amp; Contact
                </span>
                <h2 className="animate-shimmer-text mt-3 bg-gradient-to-r from-white via-cyan-200 to-indigo-200 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-4xl">
                  {PROFILE.name}
                </h2>
              </div>

              {/* Contact List */}
              <div className="space-y-3">
                {/* Name Row */}
                <div
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-white/25 hover:bg-white/10"
                  style={{ transform: 'translateZ(20px)' }}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/25 text-indigo-200">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      Name
                    </p>
                    <p className="truncate text-sm font-bold text-white">
                      {PROFILE.name}
                    </p>
                  </div>
                </div>

                {/* Email Row */}
                <div
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-white/25 hover:bg-white/10"
                  style={{ transform: 'translateZ(24px)' }}
                >
                  <a
                    href={`mailto:${PROFILE.email}`}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/25 text-emerald-200">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                        Email
                      </p>
                      <p className="truncate text-sm font-semibold text-white hover:text-cyan-200">
                        {PROFILE.email}
                      </p>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyEmail()}
                    className="shrink-0 rounded-lg border border-white/15 bg-white/10 p-2 text-slate-200 transition hover:bg-white/20 hover:text-white"
                    title="Copy email"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Social Links */}
                <div
                  className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2"
                  style={{ transform: 'translateZ(30px)' }}
                >
                  <a
                    href={PROFILE.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/20 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-sky-900/30 transition duration-200 hover:-translate-y-1 hover:border-sky-300/70 hover:bg-sky-500/30"
                  >
                    <span className="flex items-center gap-2.5">
                      <Linkedin className="h-4 w-4 text-sky-200" />
                      LinkedIn
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-sky-200 transition group-hover:translate-x-0.5" />
                  </a>

                  <a
                    href={PROFILE.github}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-2 rounded-2xl border border-purple-400/35 bg-purple-500/20 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-purple-900/30 transition duration-200 hover:-translate-y-1 hover:border-purple-300/70 hover:bg-purple-500/30"
                  >
                    <span className="flex items-center gap-2.5">
                      <Github className="h-4 w-4 text-purple-200" />
                      GitHub
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-purple-200 transition group-hover:translate-x-0.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
