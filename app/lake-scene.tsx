/** The open-water season: a full dragon boat on the lake. Winter Perg shows the same lake frozen. */
const PADDLERS = Array.from({ length: 10 }, (_, index) => 408 + index * 37);

export default function LakeScene() {
  return (
    <svg className="lake-scene" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="lake-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12395a" />
          <stop offset=".62" stopColor="#2a667f" />
          <stop offset="1" stopColor="#f3cf9f" />
        </linearGradient>
        <linearGradient id="lake-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f7389" />
          <stop offset="1" stopColor="#0f3448" />
        </linearGradient>
      </defs>
      <rect width="1200" height="292" fill="url(#lake-sky)" />
      <path d="M0 270c90-22 170-26 260-10s180 10 270-4 190-16 290 2 260 4 380-14v50H0z" fill="#1d5066" />
      <path d="M0 284c140-14 240-8 360-4s230-12 380-6 300 2 460-8v28H0z" fill="#123c4c" />
      <rect y="290" width="1200" height="130" fill="url(#lake-water)" />
      <g stroke="#ffffff" strokeLinecap="round" strokeWidth="4">
        <path d="M120 322h110M930 318h150M60 372h70M1010 382h110" opacity=".16" />
        <path d="M330 366h210M600 366h250M420 384h330" opacity=".22" />
      </g>

      <g transform="translate(-22 0)">
      {/* Steersperson and oar */}
      <path d="M352 268 300 372" stroke="#f1f6f9" strokeWidth="6" strokeLinecap="round" />
      <path d="M364 328v-34l-6-30q8-12 18 0l4 32v32z" fill="#0b1a2b" />
      <circle cx="368" cy="244" r="10.5" fill="#f1f6f9" />
      <path d="M368 266 350 280" stroke="#0b1a2b" strokeWidth="7" strokeLinecap="round" />

      {/* Ten rows, all at the catch */}
      {PADDLERS.map((x) => (
        <g key={x}>
          <path d={`M${x - 8} 330 ${x - 2} 292q12-10 20 4l-4 34z`} fill="#0b1a2b" />
          <circle cx={x + 17} cy="279" r="9.5" fill="#f1f6f9" />
          <path d={`M${x + 11} 298 ${x + 31} 288M${x + 10} 302 ${x + 27} 318`} stroke="#0b1a2b" strokeWidth="6" strokeLinecap="round" />
        </g>
      ))}

      {/* Drummer facing the crew */}
      <path d="M806 324l4-36q10-10 19 2l3 34z" fill="#0b1a2b" />
      <circle cx="815" cy="271" r="10" fill="#f1f6f9" />
      <path d="M812 294 792 300" stroke="#0b1a2b" strokeWidth="6" strokeLinecap="round" />
      <path d="M776 306h22v20h-22z" fill="#f3cf9f" />

      {/* Hull, tail and head */}
      <path d="M322 296q-6 30 30 34h480q34-2 44-34l14 6q-10 48-54 56H366q-52-6-58-58z" fill="#d51f2c" />
      <path d="M318 330q14 24 48 28h470q30-6 46-30-20 14-50 16H366q-30-2-48-14z" fill="#97121c" />
      <path d="M322 296q-22-8-20-34 10 14 24 14-4-14 4-24 6 24 16 44z" fill="#d51f2c" />
      <path d="M872 300q-4-34 18-48 14-9 34-4l26 12q8 4 4 11l-22 2 16 7q-2 9-12 9l-24-2q-14 4-16 22z" fill="#d51f2c" />
      <path d="M892 252q-8-14-24-14 8 6 8 14-12-2-20 6 14 0 16 10-10 2-12 12 10-4 18 2z" fill="#f3cf9f" />
      <path d="M902 248q0-14-12-22 20 0 26 20z" fill="#f3cf9f" />
      <circle cx="918" cy="260" r="4.5" fill="#fff" />
      <path d="M340 342h500" stroke="#fff" strokeWidth="3" opacity=".55" />
      {PADDLERS.map((x) => <path d={`M${x + 32} 283 ${x + 21} 352l-4 24q-8 1-9-4l5-22z`} fill="#f1f6f9" key={x} />)}
      </g>
    </svg>
  );
}
