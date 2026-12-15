const flakes = [
  ["5%", "-7s", "21s", "18px", "24px"], ["14%", "-18s", "24s", "-12px", "15px"],
  ["25%", "-3s", "20s", "14px", "20px"], ["37%", "-22s", "23s", "-17px", "16px"],
  ["49%", "-11s", "25s", "10px", "22px"], ["62%", "-25s", "21s", "-14px", "18px"],
  ["74%", "-5s", "24s", "16px", "15px"], ["87%", "-16s", "22s", "-15px", "20px"],
  ["96%", "-27s", "26s", "-8px", "14px"], ["31%", "-13s", "23s", "13px", "17px"],
  ["57%", "-4s", "25s", "-11px", "16px"], ["81%", "-24s", "21s", "12px", "19px"],
];

export default function ChristmasDecor() {
  return (
    <div className="vip-christmas-decor" aria-hidden="true">
      <img className="vip-christmas-garland" src="/christmas-garland.webp" alt="" />
      <img className="vip-christmas-tree" src="/christmas-paris.webp" alt="" />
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
