// Original illustrations. Decorative, so they are hidden from screen readers.
const ink = "#1a1c1d";
const skin = "#f3b78e";
const hood = "#7f6ff0";
const hoodDark = "#6251d8";

const line = { stroke: ink, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Head({ happy }: { happy: boolean }) {
  return (
    <g {...line}>
      <circle cx="196" cy="25" r="19" fill={ink} />
      <path d="M124 100C120 50 154 33 188 34c38 1 60 30 58 72-1 26 10 42 4 66-26 14-108 14-128-3-6-24 5-42 2-69Z" fill={ink} />
      <path d="M176 41q14 8 30 0" stroke="#f2705a" strokeWidth="7" fill="none" />
      <path d="M173 134v26q14 14 28 0v-26Z" fill={skin} />
      <path d="M145 94c0-26 18-38 41-38 25 0 42 15 42 42 0 29-18 47-41 47s-42-20-42-51Z" fill={skin} />
      <path d="M229 100q10-6 10 5t-13 9" fill={skin} />
      <path d="M141 102c-2-34 20-52 47-52 29 0 45 20 43 52-9-9-14-18-18-28-15 13-41 16-55 12-7 5-12 10-17 16Z" fill={ink} stroke="none" />
      {happy ? (
        <>
          <path d="M160 104q8-8 15 0M194 104q8-8 15 0" fill="none" />
          <path d="M169 116h33c0 13-7 19-17 19s-16-7-16-19Z" fill="#fff" />
        </>
      ) : (
        <>
          <path d="M161 96q6-4 12-1M194 95q7-3 13 1" fill="none" strokeWidth="2.5" />
          <ellipse cx="168" cy="106" rx="3" ry="4.5" fill={ink} stroke="none" />
          <ellipse cx="200" cy="106" rx="3" ry="4.5" fill={ink} stroke="none" />
          <path d="M174 126q9 8 19 0" fill="none" />
        </>
      )}
      <path d="M184 106q-5 9 2 10" fill="none" strokeWidth="2.5" />
      <g fill="#ea7e5f" stroke="none" opacity=".55">
        <circle cx="158" cy="119" r="6" />
        <circle cx="212" cy="119" r="6" />
      </g>
    </g>
  );
}

function Hood() {
  return (
    <g {...line}>
      <path d="M150 158c-4-10 10-14 21-10 3 16 28 16 32 0 13-4 25 2 20 12-10 26-62 26-73-2Z" fill={hoodDark} />
      <path d="M176 178l-3 26M198 178l4 24" fill="none" stroke="#f4c64f" />
    </g>
  );
}

export function StudyingArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 340 262" className={className} aria-hidden>
      <g {...line} fill="none" strokeWidth="2.5">
        <path d="M60 58q2 12 12 14-10 2-12 14-2-12-12-14 10-2 12-14ZM290 40q2 10 10 12-8 2-10 12-2-10-10-12 8-2 10-12Z" />
        <circle cx="98" cy="36" r="4" />
        <circle cx="278" cy="104" r="4" />
      </g>
      <g {...line}>
        <path d="M104 236c0-46 20-74 58-80h44c40 4 62 34 66 80Z" fill={hood} />
      </g>
      <Head happy={false} />
      <Hood />
      <g {...line}>
        <path d="M242 186c8 18 7 32-4 40-14 10-46 10-74 8" fill="none" />
        <path d="M170 236c-14 2-30 2-36-3-4-5 0-9 8-9l26-3Z" fill={skin} />
        <path d="M42 150h88q6 0 7 6l13 80H60L36 157q-1-7 6-7Z" fill="#8f969c" />
        <path d="M80 202v-18l9 11 9-11v18" stroke="#fbf3e4" strokeWidth="4" fill="none" />
        <path d="M60 236h120v6H60Z" fill="#6b7277" />
        <path d="M14 242h312" />
        <path d="M282 196h32v36q0 10-10 10h-12q-10 0-10-10Z" fill="#a9e3dc" />
        <path d="M314 206q14 0 14 11t-14 11" fill="none" />
        <path d="M292 186q-4-7 1-12M303 186q-4-7 1-12" fill="none" strokeWidth="2.5" />
        <path d="M192 242q22-12 42 0 20-12 40 0v8q-20-10-40 2-20-12-42-2Z" fill="#fff" />
      </g>
    </svg>
  );
}

export function CelebratingArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 340 262" className={className} aria-hidden>
      <g {...line} strokeWidth="2">
        <path d="M44 40l14 8-8 14-14-8Z" fill="#f4c64f" />
        <path d="M100 18l10 3-3 11-11-3Z" fill="#a5cf55" />
        <path d="M322 96l12 6-7 12-12-7Z" fill="#a9e3dc" />
        <path d="M78 96l11 2-3 12-11-3Z" fill="#7f6ff0" />
        <path d="M318 190l9 5-5 9-9-5Z" fill="#f4c64f" />
      </g>
      <g {...line}>
        <path d="M112 262c-2-60 14-98 50-106h44c22 2 34 12 42 24 10-30 12-62 12-96l36-2c4 56-4 108-32 136 2 16 2 30 2 44Z" fill={hood} />
        <path d="M260 84l36-2-1-14-34 2Z" fill={hoodDark} />
        <path d="M264 70c-8-12-6-32 4-36 6-8 22-8 26 2 8 6 6 24-1 33Z" fill={skin} />
        <path d="M268 36q2 8 1 14M277 32q2 8 1 16M286 34q2 7 1 14" fill="none" strokeWidth="2.5" />
      </g>
      <Head happy />
      <Hood />
      <g {...line}>
        <path d="M52 146l66-12 15 78-66 13Z" fill="#fff" />
        <circle cx="90" cy="170" r="17" fill="none" stroke="#d9452d" />
        <path d="M83 178l6-17 9 15M85 173l10-2" fill="none" stroke="#d9452d" />
        <path d="M77 203l38-7M79 212l26-5" fill="none" strokeWidth="2.5" />
        <path d="M122 262c-18-8-26-26-20-44l24-10c6 14 14 22 28 26" fill={hood} />
        <path d="M100 220c-6-8-4-20 4-24 8-3 20 0 24 10Z" fill={skin} />
      </g>
    </svg>
  );
}
