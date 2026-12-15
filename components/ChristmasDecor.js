const snowflakes = [
  ["4%", "-9s", "18s", "18px", "24px"], ["13%", "-19s", "21s", "-14px", "17px"],
  ["24%", "-3s", "16s", "20px", "22px"], ["38%", "-22s", "23s", "-18px", "18px"],
  ["52%", "-12s", "19s", "13px", "21px"], ["66%", "-26s", "24s", "-17px", "25px"],
  ["79%", "-6s", "17s", "19px", "19px"], ["92%", "-16s", "22s", "-15px", "23px"],
  ["8%", "-27s", "20s", "-10px", "18px"], ["31%", "-15s", "18s", "15px", "22px"],
  ["59%", "-4s", "23s", "-12px", "19px"], ["73%", "-25s", "17s", "16px", "24px"],
  ["86%", "-11s", "21s", "-16px", "20px"], ["46%", "-30s", "19s", "12px", "26px"],
  ["18%", "-7s", "22s", "-18px", "19px"], ["97%", "-21s", "18s", "14px", "22px"],
];
const garlandPositions = [
  [70, 24], [195, 44], [320, 61], [445, 55], [570, 37], [695, 49],
  [820, 65], [945, 56], [1070, 38], [1195, 48], [1320, 61], [1445, 45], [1565, 22],
];

export default function ChristmasDecor() {
  return (
    <div className="vip-christmas-decor" aria-hidden="true">
      <svg className="vip-christmas-garland" viewBox="0 0 1600 160" preserveAspectRatio="none">
        <defs>
          <radialGradient id="vip-bauble-gold" cx="30%" cy="24%">
            <stop offset="0%" stopColor="#fff8d5" />
            <stop offset="18%" stopColor="#ffe7a0" />
            <stop offset="58%" stopColor="#c58a38" />
            <stop offset="100%" stopColor="#70451e" />
          </radialGradient>
          <radialGradient id="vip-bauble-red" cx="30%" cy="24%">
            <stop offset="0%" stopColor="#fff2d6" />
            <stop offset="25%" stopColor="#f08c62" />
            <stop offset="65%" stopColor="#a93225" />
            <stop offset="100%" stopColor="#551d1a" />
          </radialGradient>
          <filter id="vip-christmas-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <path d="M0 7 C150 68 245 93 380 51 S560 14 700 52 S900 96 1030 50 S1240 12 1370 51 S1520 80 1600 13"
          fill="none" stroke="#173d2b" strokeWidth="18" strokeLinecap="round" />
        <path d="M0 5 C150 65 245 90 380 49 S560 12 700 49 S900 93 1030 47 S1240 10 1370 48 S1520 77 1600 11"
          fill="none" stroke="#557442" strokeWidth="6" strokeLinecap="round" />
        {garlandPositions.map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${i % 2 ? 10 : -10})`}>
            <path d="M-55 12 Q0 -8 55 12" fill="none" stroke="#254b30" strokeWidth="9" strokeLinecap="round" />
            <path d="M-46 7l-17-13m27 10L-48-18m34 18L-29-24m16 20L-23-29m37 27L5-27m10 30L23-21m8 26L44-14m2 25 20-10"
              fill="none" stroke="#78944b" strokeWidth="4" strokeLinecap="round" />
            <path d="M-42 9l-12 9m26-15-9 13M-7-2l-5 15m30-13 6 14m13-8 12 9"
              fill="none" stroke="#b09a58" strokeWidth="2" strokeLinecap="round" />
          </g>
        ))}
        <g filter="url(#vip-christmas-glow)" fill="#fff1ba">
          {[95, 235, 380, 520, 665, 815, 960, 1105, 1255, 1400, 1530].map((x, i) => (
            <circle key={x} cx={x} cy={[42, 84, 62, 33, 54, 91, 56, 30, 47, 70, 33][i]} r="4.3" />
          ))}
        </g>
        <g stroke="#d4ae68" strokeWidth="2">
          <path d="M170 58v25M485 36v29M800 78v24M1115 33v27M1430 69v24" />
        </g>
        <g stroke="#fff1ba" strokeWidth="1.5">
          <circle cx="170" cy="94" r="13" fill="url(#vip-bauble-red)" />
          <circle cx="485" cy="74" r="15" fill="url(#vip-bauble-gold)" />
          <circle cx="800" cy="110" r="14" fill="url(#vip-bauble-red)" />
          <circle cx="1115" cy="68" r="13" fill="url(#vip-bauble-gold)" />
          <circle cx="1430" cy="102" r="16" fill="url(#vip-bauble-red)" />
        </g>
      </svg>
      <div className="vip-christmas-snow">
        {snowflakes.map(([left, delay, duration, drift, size], index) => (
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
          >❄</span>
        ))}
      </div>
      <svg className="vip-christmas-tree" viewBox="0 0 100 160">
        <path d="m50 2 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#ffda7c" />
        <path d="M50 25 18 67h18L10 101h24L3 140h94l-31-39h24L64 67h18z" fill="#164b32" />
        <path d="M50 25 18 67h18L10 101h24L3 140h94l-31-39h24L64 67h18z" fill="none" stroke="#6c9b57" strokeWidth="3" />
        <path d="M46 139h8v18h-8z" fill="#8d5433" />
        <g stroke="#f1d08a" strokeWidth="2">
          <path d="M31 70v10M62 88v11M29 111v10M68 119v9M50 51v9" />
        </g>
        <g stroke="#fff0bd" strokeWidth="1.5">
          <circle cx="31" cy="83" r="6" fill="url(#vip-bauble-red)" />
          <circle cx="62" cy="102" r="7" fill="url(#vip-bauble-gold)" />
          <circle cx="29" cy="123" r="6" fill="url(#vip-bauble-gold)" />
          <circle cx="68" cy="132" r="6" fill="url(#vip-bauble-red)" />
          <circle cx="50" cy="63" r="5" fill="url(#vip-bauble-red)" />
        </g>
      </svg>
    </div>
  );
}
