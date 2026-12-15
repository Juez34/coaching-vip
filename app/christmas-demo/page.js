"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const melody = [392, 523, 659, 523, 440, 523, 587, 523];

function tone(context, frequency, start, duration, waveform, volume, endFrequency) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export default function ChristmasAnimationPreview() {
  const [twerkActive, setTwerkActive] = useState(false);
  const [gagPhase, setGagPhase] = useState("idle");
  const timers = useRef([]);
  const contexts = useRef([]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    contexts.current.forEach((context) => context.close().catch(() => {}));
  }, []);

  const schedule = (callback, delay) => {
    const timer = window.setTimeout(() => {
      timers.current = timers.current.filter((item) => item !== timer);
      callback();
    }, delay);
    timers.current.push(timer);
  };

  const makeContext = async () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      const context = new AudioContextClass();
      contexts.current.push(context);
      await context.resume();
      return context;
    } catch {
      return null;
    }
  };

  const playTwerk = async () => {
    setTwerkActive(true);
    const context = await makeContext();
    if (context) {
      const start = context.currentTime + 0.05;
      for (let index = 0; index < 32; index += 1) {
        const when = start + index * 0.25;
        tone(context, melody[index % melody.length], when, 0.19, "triangle", 0.035);
        if (index % 2 === 0) tone(context, 98, when, 0.15, "sine", 0.035, 48);
      }
      schedule(() => context.close().catch(() => {}), 8500);
    }
    schedule(() => setTwerkActive(false), 8200);
  };

  const playGag = async () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    setGagPhase("knock");
    const context = await makeContext();
    if (context) {
      const start = context.currentTime + 0.02;
      [0, 0.28, 0.56].forEach((offset) => {
        tone(context, 145, start + offset, 0.13, "sine", 0.09, 82);
        tone(context, 520, start + offset, 0.06, "triangle", 0.025, 300);
      });
      schedule(() => context.close().catch(() => {}), 1400);
    }
    schedule(() => setGagPhase("gag"), 820);
    schedule(() => setGagPhase("escape"), 2450);
    schedule(() => setGagPhase("hidden"), 3050);
    schedule(() => setGagPhase("idle"), 8550);
  };

  const gagSrc = gagPhase === "gag" || gagPhase === "escape"
    ? "/christmas-penguin-gesture-smile.svg"
    : "/christmas-penguin.webp";

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-7 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-[#e68c6b]/60 hover:text-white">
          <span aria-hidden="true">←</span> Retour à l’accueil
        </a>
        <header className="mb-7 mt-8 max-w-3xl sm:mb-9">
          <p className="mb-3 text-xs font-bold uppercase tracking-[.22em] text-[#ee9a78]">Coaching VIP · aperçu des animations</p>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">Les deux animations dessinées</h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
            Le pingouin dessiné traverse l’écran. Ici, lance le twerk et son petit rythme, puis le gag : trois toc toc, gros plan au sourire moqueur, doigt d’honneur et fuite.
          </p>
          <div className="mt-4 inline-flex rounded-full border border-[#e68c6b]/30 bg-[#e68c6b]/10 px-3 py-1.5 text-xs font-semibold text-[#f3b49b]">
            Lance chaque animation au clic pour voir son mouvement et entendre son son.
          </div>
        </header>

        <section className="grid gap-5 md:grid-cols-2">
          <article className="overflow-hidden rounded-3xl border border-white/10 bg-[#15171d] shadow-[0_22px_80px_rgba(0,0,0,.35)]">
            <div className="border-b border-white/10 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-400">Animation 1</p>
              <h2 className="mt-1 text-xl font-extrabold">Twerk dessiné</h2>
              <p className="mt-1 text-sm text-slate-400">La pose que tu préférais, avec une musique courte.</p>
            </div>
            <div className="relative flex h-[330px] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_62%,rgba(228,144,107,.2),transparent_58%),linear-gradient(180deg,#1d2029,#111318)] p-4 sm:h-[390px]">
              <Image
                src="/christmas-penguin-twerk.png"
                alt="Pingouin dessiné qui twerke"
                width={560}
                height={800}
                priority
                className="h-full w-full object-contain"
                style={{ animation: twerkActive ? "vip-christmas-twerk .42s ease-in-out infinite" : "none", transformOrigin: "center 82%" }}
              />
              <div className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs text-slate-400">
                {twerkActive ? "Twerk et musique en cours…" : "Appuie pour lancer l’animation et sa musique"}
              </div>
            </div>
            <div className="p-5">
              <button type="button" onClick={playTwerk} disabled={twerkActive} className="w-full rounded-xl border border-[#ee9a78]/40 bg-[#e68c6b]/15 px-4 py-3 text-sm font-bold text-[#ffd5c4] transition hover:bg-[#e68c6b]/25 disabled:cursor-default disabled:opacity-70">
                {twerkActive ? "Twerk en cours" : "▶ Lancer le twerk + musique"}
              </button>
            </div>
          </article>

          <article className="overflow-hidden rounded-3xl border border-white/10 bg-[#15171d] shadow-[0_22px_80px_rgba(0,0,0,.35)]">
            <div className="border-b border-white/10 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-400">Animation 2</p>
              <h2 className="mt-1 text-xl font-extrabold">Toc toc · sourire · doigt d’honneur</h2>
              <p className="mt-1 text-sm text-slate-400">Gros plan moqueur, puis il s’enfuit se cacher.</p>
            </div>
            <div className="relative flex h-[330px] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_62%,rgba(228,144,107,.2),transparent_58%),linear-gradient(180deg,#1d2029,#111318)] p-4 sm:h-[390px]">
              {gagPhase === "hidden" ? (
                <div className="text-center">
                  <div className="text-5xl" aria-hidden="true">🙈</div>
                  <p className="mt-2 text-sm font-bold">Il s’est caché…</p>
                </div>
              ) : (
                <Image
                  src={gagSrc}
                  alt={gagPhase === "gag" ? "Pingouin au sourire moqueur, levant le doigt" : "Pingouin qui toque à l’écran"}
                  width={560}
                  height={800}
                  className={"h-full w-full object-contain " + (gagPhase === "knock" ? "vip-preview-knock" : gagPhase === "gag" ? "vip-preview-smirk" : gagPhase === "escape" ? "vip-preview-escape" : "")}
                />
              )}
              {gagPhase === "knock" && <div className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/70 px-3 py-2 text-xs font-black tracking-[.14em]">TOC · TOC · TOC</div>}
              <div className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs text-slate-400">
                {gagPhase === "knock" ? "Il toque à la vitre…" :
                  gagPhase === "gag" ? "Sourire moqueur, pose rapprochée !" :
                    gagPhase === "escape" ? "Il file se cacher…" :
                      gagPhase === "hidden" ? "Cachette pendant quelques secondes" :
                        "Appuie pour lancer le gag avec son toc toc"}
              </div>
            </div>
            <div className="p-5">
              <button type="button" onClick={playGag} disabled={gagPhase !== "idle"} className="w-full rounded-xl border border-white/15 bg-white/[.05] px-4 py-3 text-sm font-bold text-slate-100 transition hover:bg-white/[.09] disabled:cursor-default disabled:opacity-70">
                {gagPhase === "idle" ? "▶ Lancer le toc toc + gag" : "Gag en cours"}
              </button>
            </div>
          </article>
        </section>

        <p className="mt-6 text-xs leading-5 text-slate-500">
          Active le son avec les boutons : les navigateurs bloquent la lecture audio avant un clic. Tu peux lancer les deux essais l’un après l’autre.
        </p>
      </div>
      <style jsx global>{`
        @keyframes vip-preview-knock {
          0%, 100% { transform: translate3d(0,0,0) rotate(-1deg); }
          50% { transform: translate3d(3px,-6px,0) rotate(2deg); }
        }
        @keyframes vip-preview-smirk {
          0% { transform: scale(.93) rotate(-1deg); }
          45% { transform: scale(1.04) rotate(1deg); }
          100% { transform: scale(1) rotate(0); }
        }
        @keyframes vip-preview-escape {
          to { transform: translate3d(125vw,0,0) rotate(22deg) scale(.5); opacity: .25; }
        }
        .vip-preview-knock { animation: vip-preview-knock .18s ease-in-out 5 alternate; }
        .vip-preview-smirk { animation: vip-preview-smirk .75s ease-out 2; }
        .vip-preview-escape { animation: vip-preview-escape .6s cubic-bezier(.55,.02,.9,.42) both; }
      `}</style>
    </main>
  );
}
