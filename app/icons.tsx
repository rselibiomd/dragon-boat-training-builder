type IconName = "home" | "saved" | "backup" | "stroke" | "practice" | "boat" | "arrow";

const PATHS: Record<IconName, React.ReactNode> = {
  home: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6.5 10v9h11v-9" /></>,
  saved: <path d="M7 4.5h10v15l-5-4-5 4z" />,
  backup: <><path d="M12 4v10" /><path d="m8 10.5 4 4 4-4" /><path d="M5 15v4.5h14V15" /></>,
  stroke: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m10 9 5 3-5 3z" /></>,
  practice: <><rect x="5" y="4.5" width="14" height="16" rx="2.5" /><path d="M9 3v3M15 3v3M8.5 11h7M8.5 15h4.5" /></>,
  boat: <><path d="M12 2.5c3.6 3 5 6 5 9.5s-1.4 6.5-5 9.5c-3.6-3-5-6-5-9.5s1.4-6.5 5-9.5z" /><path d="M9 8.5h6M8.5 12h7M9 15.5h6" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
};

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
