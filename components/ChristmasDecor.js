"use client";

import { useEffect, useState } from "react";

const flakes = [
  ["5%", "-7s", "21s", "18px", "5px"], ["14%", "-18s", "24s", "-12px", "3px"],
  ["25%", "-3s", "20s", "14px", "4px"], ["37%", "-22s", "23s", "-17px", "3px"],
  ["49%", "-11s", "25s", "10px", "4px"], ["62%", "-25s", "21s", "-14px", "4px"],
  ["74%", "-5s", "24s", "16px", "3px"], ["87%", "-16s", "22s", "-15px", "4px"],
  ["96%", "-27s", "26s", "-8px", "3px"], ["31%", "-13s", "23s", "13px", "3px"],
  ["57%", "-4s", "25s", "-11px", "3px"], ["81%", "-24s", "21s", "12px", "4px"],
];

export default function ChristmasDecor() {
  const [penguin, setPenguin] = useState({
    x: -160,
    y: -160,
    flip: 1,
    duration: 0,
    visible: false,
  });

  useEffect(() => {
    const size = () => (window.innerWidth <= 640 ? 72 : 136);
    const maxX = () => Math.max(0, window.innerWidth - size());
    const maxY = () => Math.max(0, window.innerHeight - size());
    const randomX = () => Math.random() * maxX();
    const randomY = () => Math.random() * maxY();
    const timers = new Set();
    let current = { x: -160, y: -160, flip: 1 };

    const later = (callback, delay) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
      return timer;
    };

    const place = (x, y, duration, flip) => {
      current = { x, y, flip };
      setPenguin({ x, y, duration, flip, visible: true });
    };

    const moveSomewhere = (duration) => {
      const x = randomX();
      const y = randomY();
      place(x, y, duration, x >= current.x ? 1 : -1);
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place(12, Math.max(12, maxY()), 0, 1);
      return undefined;
    }

    const enterFromLeft = Math.random() < 0.5;
    place(
      enterFromLeft ? -size() : window.innerWidth + size(),
      randomY(),
      0,
      enterFromLeft ? 1 : -1,
    );
    later(() => moveSomewhere(900), 60);

    const roam = () => {
      later(() => {
        if (Math.random() < 0.3) {
          const exitsRight = Math.random() < 0.5;
          const penguinSize = size();
          place(
            exitsRight ? window.innerWidth + penguinSize : -penguinSize,
            randomY(),
            520,
            exitsRight ? 1 : -1,
          );

          later(() => {
            place(
              exitsRight ? -penguinSize : window.innerWidth + penguinSize,
              randomY(),
              0,
              exitsRight ? 1 : -1,
            );
            later(() => {
              moveSomewhere(760);
              later(roam, 900);
            }, 45);
          }, 540);
        } else {
          const duration = 1300 + Math.random() * 1500;
          moveSomewhere(duration);
          later(roam, duration + 350 + Math.random() * 900);
        }
      }, 700 + Math.random() * 1400);
    };

    later(roam, 1700);

    const onResize = () => {
      place(
        Math.min(Math.max(current.x, 0), maxX()),
        Math.min(Math.max(current.y, 0), maxY()),
        240,
        current.flip,
      );
    };
    window.addEventListener("resize", onResize);

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="vip-christmas-decor" aria-hidden="true">
      <img className="vip-christmas-corner" src="/christmas-fir-corner.webp" alt="" />
      <img
        className="vip-christmas-penguin"
        src="/christmas-penguin.webp"
        alt=""
        style={{
          left: penguin.x,
          top: penguin.y,
          width: penguin.x === -160 && penguin.y === -160 ? 136 : undefined,
          height: penguin.x === -160 && penguin.y === -160 ? 136 : undefined,
          transform: "scaleX(" + penguin.flip + ")",
          opacity: penguin.visible ? 0.92 : 0,
          transition: penguin.duration === 0
            ? "none"
            : "left " + penguin.duration + "ms ease-in-out, top " + penguin.duration + "ms ease-in-out, transform 180ms ease, opacity 180ms ease",
        }}
      />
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
