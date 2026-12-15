"use client";

import Image from "next/image";
import { useState } from "react";
import ChristmasPenguin3D from "../../components/ChristmasPenguin3D";

const animations = [
  {
    id: "boogie",
    title: "Boogie de côté",
    label: "3D · rythme",
    description: "Il balance les épaules, ouvre les ailes et marque le rythme avec ses pattes.",
  },
  {
    id: "moonwalk",
    title: "Moonwalk",
    label: "3D · glissé",
    description: "Il penche le corps en arrière et glisse en alternant les pas.",
  },
  {
    id: "spin",
    title: "Tour complet",
    label: "3D · rotation",
    description: "Il tourne sur lui-même, ailes ouvertes, puis reprend le pas.",
  },
  {
    id: "illustration",
    title: "Twerk dessiné",
    label: "Illustration actuelle",
    description: "La version dessinée que tu préférais, gardée comme référence de comparaison.",
  },
];

export default function ChristmasDancePreview() {
  const [selected, setSelected] = useState("boogie");
  const animation = animations.find((item) => item.id === selected) || animations[0];
  const isDrawing = selected === "illustration";

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-7 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <a
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-[#e68c6b]/60 hover:text-white"
        >
          <span aria-hidden="true">←</span> Retour à l’accueil
        </a>

        <header className="mb-7 mt-8 max-w-3xl sm:mb-9">
          <p className="mb-3 text-xs font-bold uppercase tracking-[.22em] text-[#ee9a78]">
            Coaching VIP · aperçu de travail
          </p>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
            Choisissons sa danse.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
            Compare les mouvements en boucle. Les trois premières propositions sont de vraies
            animations 3D rendues en direct ; le twerk dessiné reste affiché pour référence.
          </p>
          <div className="mt-4 inline-flex rounded-full border border-[#e68c6b]/30 bg-[#e68c6b]/10 px-3 py-1.5 text-xs font-semibold text-[#f3b49b]">
            Rien sur cette page n’est publié en production
          </div>
        </header>

        <section className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          <nav aria-label="Choisir une animation" className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {animations.map((item) => {
              const active = selected === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(item.id)}
                  className={
                    "rounded-2xl border p-4 text-left transition " +
                    (active
                      ? "border-[#ee9a78] bg-[#2a211e] shadow-[0_0_28px_rgba(238,154,120,.12)]"
                      : "border-white/10 bg-white/[.035] hover:border-white/25 hover:bg-white/[.06]")
                  }
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-bold">{item.title}</span>
                    <span className="shrink-0 rounded-full bg-white/[.08] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                      {item.label}
                    </span>
                  </span>
                  <span className="mt-2 block text-sm leading-5 text-slate-400">{item.description}</span>
                </button>
              );
            })}
          </nav>

          <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#15171d] shadow-[0_22px_80px_rgba(0,0,0,.4)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-400">Animation sélectionnée</p>
                <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">{animation.title}</h2>
              </div>
              <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-bold text-emerald-200">
                {isDrawing ? "Version dessinée" : "Modèle 3D en direct"}
              </span>
            </div>

            <div className="relative flex min-h-[360px] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_62%,rgba(228,144,107,.2),transparent_58%),linear-gradient(180deg,#1d2029,#111318)] px-4 py-5 sm:min-h-[470px]">
              <div className="pointer-events-none absolute inset-x-0 bottom-12 mx-auto h-10 w-48 rounded-[50%] bg-black/40 blur-xl" />
              <div
                className="relative z-10"
                style={{ width: "min(68vw, 350px)", height: "min(68vw, 350px)" }}
              >
                {isDrawing ? (
                  <Image
                    src="/christmas-penguin-twerk.png"
                    alt="Illustration dessinée du pingouin qui danse"
                    fill
                    priority
                    sizes="(max-width: 640px) 68vw, 350px"
                    className="object-contain"
                    style={{ animation: "vip-christmas-twerk .42s ease-in-out infinite", transformOrigin: "center 82%" }}
                  />
                ) : (
                  <ChristmasPenguin3D mode={selected} />
                )}
              </div>
              <div className="pointer-events-none absolute bottom-5 left-0 right-0 text-center text-xs tracking-wide text-slate-400">
                Lecture en boucle · sélectionne une autre danse à gauche
              </div>
            </div>

            <p className="px-5 py-4 text-sm leading-6 text-slate-300 sm:px-7">
              {animation.description}
            </p>
          </section>
        </section>

        <p className="mt-6 text-xs leading-5 text-slate-500">
          La version en ligne ne change pas pendant cette comparaison. Tu pourras choisir celles à garder après les avoir vues.
        </p>
      </div>
    </main>
  );
}
