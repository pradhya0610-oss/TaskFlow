import React from "react";

// A fixed landscape, with a reusable tree silhouette for the forest edges.
export default function Scenery() {
  return (
    <svg
      className="scene"
      viewBox="0 0 720 210"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#a5dbdc" />
          <stop offset=".67" stopColor="#fff1c6" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#ddf4ee" />
          <stop offset="1" stopColor="#ddf4ee" stopOpacity="0" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0l-6 18 3-1-6 12 4-1-8 14 7-2-10 15 14-3v9h4v-9l14 3-10-15 7 2-8-14 4 1-6-12 3 1Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h720v210H0z" />
      <circle cx="496" cy="84" r="61" fill="#ffefaa" opacity=".35" />
      <circle cx="496" cy="84" r="48" fill="#ffda83" />
      <g fill="#fffae5" opacity=".65">
        <path d="M283 60h165l-53-4-22-5-20 3-23-1zM511 79h174l-46-5-52-5-17 5zM94 92h240l-71-9-25 3-48-2z" />
      </g>
      <path
        fill="#93c7bf"
        d="M0 130l143-51 42 13 40-24 84 41 79-40 72 46 30-7 53 8 95-62 82 46v110H0Z"
      />
      <path
        fill="#64a9a6"
        d="M80 173l129-57 38 10 92-64 42 26 18 4 62 43 48-9 39-25 26-8 96-61 50 32v146H80Z"
      />
      <path
        fill="#e1f3e9"
        d="M275 107l64-45 42 26 18 4 28 20-55-21 7 9-37-22-13 15 4-14zM597 78l73-46 50 32v8l-35-16 4 9-22-19-21 23 5-13z"
      />
      <path
        fill="#398b8c"
        d="M0 134l190-18 88-23 160 54 58-6 113-54 44-3 67-38v164H0Z"
      />
      <path fill="#96dcd0" d="M240 148h480v62H240Z" />
      <path
        fill="#fff1c6"
        d="M449 151h99l-65 3 39 1-60 2 56 2-37 3 55 2-97 1 39-4-12-4 12-3z"
      />
      {[0, 1].map((i) => (
        <g key={i} fill={i ? "#0b4451" : "#1d686e"}>
          <path
            d={
              i
                ? "M720 116Q620 154 574 175L398 210H720Z"
                : "M0 96Q208 100 315 138L448 176 115 210H0Z"
            }
          />
          {Array.from({ length: 55 }, (_, k) => {
            const x = i ? 721 - k * 3.9 : 389 - k * 4;
            const base = i ? 124 + k * 1.24 : 163 - k * 0.9;
            const scale =
              (i ? 1.36 - k * 0.023 : 0.14 + 0.012 * k) *
              (0.38 + 0.6 * Math.abs(Math.sin(33 * k)));
            return (
              <use
                key={k}
                href="#pine"
                transform={
                  "translate(" +
                  x +
                  " " +
                  (base - 59 * scale) +
                  ") scale(" +
                  scale +
                  ")"
                }
              />
            );
          })}
        </g>
      ))}
      <path fill="#104959" d="M0 123Q286 151 490 210H0Z" />
      <g fill="none" stroke="#194d54" strokeWidth="2" strokeLinecap="round">
        <path d="M393 36q8 0 12 6 3-7 11-9M424 52q5 0 8 4 2-5 8-6M368 44q5 0 8 4 2-5 8-6" />
      </g>
      <path fill="url(#fade)" d="M0 0h350v210H0z" />
    </svg>
  );
}
