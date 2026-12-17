import React from "react";

export function BoneIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z" />
    </svg>
  );
}

export function SpineIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="8" y="2.5" width="8" height="3.5" rx="1.5" />
      <rect x="7.5" y="8" width="9" height="3.5" rx="1.5" />
      <rect x="7.5" y="13.5" width="9" height="3.5" rx="1.5" />
      <rect x="8.5" y="18.8" width="7" height="3" rx="1.5" />
      <path d="M12 6v2M12 11.5v2M12 17v1.8" />
    </svg>
  );
}

export function JointIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 3v5a3 3 0 0 0 6 0V3" />
      <path d="M9 21v-5a3 3 0 0 1 6 0v5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M5 12h2M17 12h2" />
    </svg>
  );
}

export function SportsIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="15" cy="5" r="2" />
      <path d="m7 21 3-6 3 2v4" />
      <path d="m5 12 4-3 4 2 4-2" />
      <path d="m10 15 2-4" />
    </svg>
  );
}

export function SyringeIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m18 2 4 4" />
      <path d="m17 7 3-3" />
      <path d="M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5" />
      <path d="m9 11 4 4" />
      <path d="m5 19-3 3" />
      <path d="m14 4 6 6" />
    </svg>
  );
}

export function SpecialtySvg({ icon, className }: { icon: string; className?: string }) {
  switch (icon) {
    case "spine":
      return <SpineIcon className={className} />;
    case "joint":
      return <JointIcon className={className} />;
    case "sports":
      return <SportsIcon className={className} />;
    case "syringe":
      return <SyringeIcon className={className} />;
    default:
      return <BoneIcon className={className} />;
  }
}
