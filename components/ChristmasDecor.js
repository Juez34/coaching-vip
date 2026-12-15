const snowflakes = [
  { left: "4%", delay: "-9s", duration: "25s", drift: "18px", size: "15px" },
  { left: "13%", delay: "-19s", duration: "31s", drift: "-14px", size: "12px" },
  { left: "24%", delay: "-3s", duration: "28s", drift: "20px", size: "16px" },
  { left: "38%", delay: "-22s", duration: "34s", drift: "-18px", size: "13px" },
  { left: "52%", delay: "-12s", duration: "29s", drift: "13px", size: "14px" },
  { left: "66%", delay: "-26s", duration: "36s", drift: "-17px", size: "17px" },
  { left: "79%", delay: "-6s", duration: "30s", drift: "19px", size: "13px" },
  { left: "92%", delay: "-16s", duration: "32s", drift: "-15px", size: "16px" },
];

export default function ChristmasDecor() {
  return (
    <div className="vip-christmas-decor" aria-hidden="true">
      <svg className="vip-christmas-garland" viewBox="0 0 1600 72" preserveAspectRatio="none">
        <path
          d="M0 8 C150 38 230 42 340 22 S525 3 650 25 S850 48 970 24 S1175 3 1300 25 S1490 40 1600 12"
          fill="none" stroke="#66866a" strokeWidth="3" strokeLinecap="round"
        />
        <path
          d="M0 8 C150 38 230 42 340 22 S525 3 650 25 S850 48 970 24 S1175 3 1300 25 S1490 40 1600 12"
          fill="none" stroke="#b08b51" strokeWidth="1" strokeDasharray="2 13" strokeLinecap="round"
        />
        <g stroke="#8f5d42" strokeWidth="1.5">
          <path d="M172 34v12M490 12v15M804 42v12M1127 9v17M1436 34v13" />
        </g>
        <g stroke="#f3c878" strokeWidth="1">
          <circle cx="172" cy="50" r="5" fill="#d57755" />
          <circle cx="490" cy="32" r="5" fill="#e6bd68" />
          <circle cx="804" cy="56" r="5" fill="#759b72" />
          <circle cx="1127" cy="34" r="5" fill="#d57755" />
          <circle cx="1436" cy="51" r="5" fill="#e6bd68" />
        </g>
      </svg>
      <div className="vip-christmas-snow">
        {snowflakes.map((flake, index) => (
          <span
            className="vip-christmas-flake"
            key={index}
            style={{
              "--flake-left": flake.left,
              "--flake-delay": flake.delay,
              "--flake-duration": flake.duration,
              "--flake-drift": flake.drift,
              "--flake-size": flake.size,
            }}
          >
            ❄
          </span>
        ))}
      </div>
      <svg className="vip-christmas-tree" viewBox="0 0 72 112">
        <path d="m36 3 4 8 9 1-6 6 2 9-9-5-9 5 2-9-6-6 9-1z" fill="#e6bd68" />
        <path d="M36 17 14 45h12L9 67h18L5 92h62L45 67h18L46 45h12z" fill="#477256" />
        <path d="M36 17 14 45h12L9 67h18L5 92h62L45 67h18L46 45h12z" fill="none" stroke="#9ab58b" strokeOpacity=".7" strokeWidth="1.5" />
        <path d="M30 91h12v17H30z" fill="#8c5940" />
        <circle cx="27" cy="46" r="3" fill="#d57755" />
        <circle cx="44" cy="58" r="3" fill="#e6bd68" />
        <circle cx="24" cy="71" r="3" fill="#c9775e" />
        <circle cx="49" cy="79" r="3" fill="#e6bd68" />
        <circle cx="37" cy="34" r="2.5" fill="#e6bd68" />
      </svg>
    </div>
  );
}
