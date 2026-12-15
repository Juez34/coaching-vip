"use client";

import { useEffect, useRef, useState } from "react";
import ChristmasPenguin3D from "./ChristmasPenguin3D";

const SEASON_END = Date.parse("2027-01-02T00:00:00+01:00");

const flakes = [
  ["5%", "-7s", "21s", "18px", "5px"], ["14%", "-18s", "24s", "-12px", "3px"],
  ["25%", "-3s", "20s", "14px", "4px"], ["37%", "-22s", "23s", "-17px", "3px"],
  ["49%", "-11s", "25s", "10px", "4px"], ["62%", "-25s", "21s", "-14px", "4px"],
  ["74%", "-5s", "24s", "16px", "3px"], ["87%", "-16s", "22s", "-15px", "4px"],
  ["96%", "-27s", "26s", "-8px", "3px"], ["31%", "-13s", "23s", "13px", "3px"],
  ["57%", "-4s", "25s", "-11px", "3px"], ["81%", "-24s", "21s", "12px", "4px"],
];

const randomBetween = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export default function ChristmasDecor() {
  const [seasonActive, setSeasonActive] = useState(true);
  const [penguin, setPenguin] = useState({
    x: -180, y: -180, width: 164, height: 164, direction: 1,
    duration: 0, mode: "roam", visible: false,
  });
  const penguinRef = useRef(penguin);
  const audioContextRef = useRef(null);
  const audioUnlockedRef = useRef(false);

  useEffect(() => {
    const now = Date.now();
    if (now >= SEASON_END) {
      setSeasonActive(false);
      return undefined;
    }

    let disposed = false;
    let specialTimer = null;
    let onResize = null;
    const movementTimers = new Set();
    const miscTimers = new Set();

    const updatePenguin = (next) => {
      if (disposed) return;
      penguinRef.current = next;
      setPenguin(next);
    };

    const schedule = (callback, delay, collection) => {
      const timer = window.setTimeout(() => {
        collection.delete(timer);
        if (!disposed) callback();
      }, delay);
      collection.add(timer);
      return timer;
    };

    const clearMovement = () => {
      movementTimers.forEach((timer) => window.clearTimeout(timer));
      movementTimers.clear();
    };

    const sizeForViewport = () => (window.innerWidth <= 640 ? 88 : 164);
    const danceSizeForViewport = () => (window.innerWidth <= 640 ? 178 : 280);
    const randomY = (height) => randomBetween(18, Math.max(19, window.innerHeight - height - 18));
    const direction = () => (Math.random() < 0.5 ? 1 : -1);

    const playTone = (context, frequency, start, duration, waveform, volume, endFrequency) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (endFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    };

    const unlockAudio = () => {
      if (audioUnlockedRef.current) return;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        if (!audioContextRef.current) audioContextRef.current = new AudioContextClass();
        const context = audioContextRef.current;
        context.resume().then(() => {
          audioUnlockedRef.current = context.state === "running";
        }).catch(() => {});
      } catch {
        audioUnlockedRef.current = false;
      }
    };

    const playDanceMusic = (isTwerk) => {
      const context = audioContextRef.current;
      if (!audioUnlockedRef.current || !context || context.state !== "running") return;
      const melody = isTwerk
        ? [392, 523, 659, 523, 440, 523, 587, 523]
        : [523, 587, 659, 784, 659, 587, 523, 392];
      const beat = 0.4;
      const start = context.currentTime + 0.04;
      for (let index = 0; index < 25; index += 1) {
        const when = start + index * beat;
        const note = melody[index % melody.length];
        playTone(context, note, when, 0.28, "triangle", 0.035);
        if (index % 2 === 0) {
          playTone(context, isTwerk ? 98 : 110, when, 0.16, "sine", 0.035, 48);
        }
      }
    };

    const playKnock = () => {
      const context = audioContextRef.current;
      if (!audioUnlockedRef.current || !context || context.state !== "running") return;
      const start = context.currentTime + 0.02;
      [0, 0.24, 0.48].forEach((offset) => {
        playTone(context, 145, start + offset, 0.12, "sine", 0.09, 82);
        playTone(context, 520, start + offset, 0.055, "triangle", 0.025, 300);
      });
    };

    const startTraverse = (travelDirection = direction()) => {
      clearMovement();
      const width = sizeForViewport();
      const startX = travelDirection > 0 ? -width : window.innerWidth + width;
      const endX = travelDirection > 0 ? window.innerWidth + width : -width;
      const y = randomY(width);
      const duration = clamp(((window.innerWidth + width * 2) / 190) * 1000, 4200, 10500);

      updatePenguin({
        x: startX, y, width, height: width, direction: travelDirection,
        duration: 0, mode: "roam", visible: true,
      });
      schedule(() => {
        updatePenguin({
          x: endX, y, width, height: width, direction: travelDirection,
          duration, mode: "roam", visible: true,
        });
      }, 45, movementTimers);
      schedule(() => startTraverse(-travelDirection), duration + 60, movementTimers);
    };

    const scheduleNextSpecial = () => {
      if (specialTimer) window.clearTimeout(specialTimer);
      specialTimer = window.setTimeout(() => {
        specialTimer = null;
        if (disposed) return;
        const choice = Math.random();
        if (choice < 0.08) runGag();
        else if (choice < 0.54) runDance(true);
        else runDance(false);
      }, randomBetween(120000, 240000));
    };

    const resumeRoaming = () => {
      startTraverse(direction());
      scheduleNextSpecial();
    };

    const runDance = (isTwerk) => {
      clearMovement();
      const size = danceSizeForViewport();
      const x = clamp((window.innerWidth - size) / 2, 4, Math.max(4, window.innerWidth - size - 4));
      const y = clamp((window.innerHeight - size) / 2, 12, Math.max(12, window.innerHeight - size - 12));
      const previous = penguinRef.current;
      updatePenguin({
        x, y, width: size, height: size, direction: previous.direction || 1,
        duration: 320, mode: isTwerk ? "twerk" : "dance", visible: true,
      });
      playDanceMusic(isTwerk);
      schedule(() => resumeRoaming(), 10000, miscTimers);
    };

    const runGag = () => {
      clearMovement();
      playKnock();
      const width = Math.min(window.innerWidth * 0.94, window.innerHeight * 0.68, window.innerWidth <= 640 ? 360 : 560);
      const height = width * 1.43;
      const x = Math.max(2, (window.innerWidth - width) / 2);
      const y = Math.max(10, (window.innerHeight - height) / 2);
      updatePenguin({
        x, y, width, height, direction: 1, duration: 0,
        mode: "knock", visible: true,
      });
      schedule(() => {
        updatePenguin({ ...penguinRef.current, mode: "gag", duration: 0 });
      }, 820, miscTimers);
      schedule(() => {
        const escapeDirection = direction();
        updatePenguin({
          x: escapeDirection > 0 ? window.innerWidth + width : -width,
          y, width: width * 0.78, height: height * 0.78,
          direction: escapeDirection, duration: 560, mode: "escape", visible: true,
        });
        schedule(() => {
          updatePenguin({
            ...penguinRef.current, mode: "hidden", visible: false, duration: 0,
          });
          schedule(() => resumeRoaming(), randomBetween(5000, 10000), miscTimers);
        }, 600, miscTimers);
      }, 2450, miscTimers);
    };

    let seasonTimer = null;
    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      if (seasonTimer) window.clearTimeout(seasonTimer);
      if (specialTimer) window.clearTimeout(specialTimer);
      clearMovement();
      miscTimers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      if (onResize) window.removeEventListener("resize", onResize);
      const context = audioContextRef.current;
      if (context && context.state !== "closed") context.close().catch(() => {});
    };

    seasonTimer = window.setTimeout(() => {
      cleanup();
      setSeasonActive(false);
    }, Math.max(0, SEASON_END - now));

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const width = sizeForViewport();
      updatePenguin({
        x: 14, y: Math.max(18, window.innerHeight - width - 18),
        width, height: width, direction: 1, duration: 0,
        mode: "static", visible: true,
      });
      return cleanup;
    }

    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio);
    startTraverse(direction());
    scheduleNextSpecial();

    onResize = () => {
      if (penguinRef.current.mode === "roam") startTraverse(penguinRef.current.direction);
    };
    window.addEventListener("resize", onResize);

    return cleanup;
  }, []);

  if (!seasonActive) return null;

  const penguinClass = "vip-christmas-penguin vip-christmas-penguin--" + penguin.mode
    + (penguin.mode === "escape" && penguin.direction < 0 ? " vip-christmas-penguin--escape-left" : "");
  const penguinImage = penguin.mode === "twerk"
    ? "/christmas-penguin-twerk.png"
    : penguin.mode === "gag" || penguin.mode === "escape"
      ? "/christmas-penguin-gesture-smile.svg"
      : "/christmas-penguin.webp";

  return (
    <div className="vip-christmas-decor" aria-hidden="true">
      <img className="vip-christmas-corner" src="/christmas-fir-corner.webp" alt="" />
      <div
        className={penguinClass}
        style={{
          left: penguin.x,
          top: penguin.y,
          width: penguin.width,
          height: penguin.height,
          opacity: penguin.visible ? 0.97 : 0,
          "--penguin-direction": penguin.mode === "gag" ? 1 : penguin.direction,
          transition: penguin.duration === 0
            ? "none"
            : "left " + penguin.duration + "ms linear, top " + penguin.duration + "ms linear, width 320ms ease, height 320ms ease, opacity 180ms ease",
        }}
      >
        {penguin.mode === "dance" ? (
          <ChristmasPenguin3D mode={penguin.mode} direction={penguin.direction} />
        ) : (
          <img className="vip-christmas-penguin-image" src={penguinImage} alt="" draggable="false" />
        )}
      </div>
      <div className="vip-christmas-snow">
        {flakes.map(([left, delay, duration, drift, size], index) => (
          <span
            className="vip-christmas-flake"
            key={index}
            style={{
              "--flake-left": left,
              "--flake-delay": delay,
              "--flake-duration": duration,
              "--flake-drift": drift,
              "--flake-size": size,
            }}
          />
        ))}
      </div>
    </div>
  );
}
