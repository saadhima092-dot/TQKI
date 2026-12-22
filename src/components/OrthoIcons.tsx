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

export function ArthroscopyIcon({ className = "w-6 h-6" }: { className?: string }) {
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
      <circle cx="11" cy="11" r="6" />
      <path d="m21 21-4.3-4.3" />
      <path d="M11 8v6M8 11h6" />
    </svg>
  );
}

export function ProsthesisIcon({ className = "w-6 h-6" }: { className?: string }) {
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
      <path d="M8 3h8l-1 5a3 3 0 0 1-6 0L8 3Z" />
      <path d="M9 15a3 3 0 0 1 6 0v6H9v-6Z" />
      <path d="M7 11.5h10" />
    </svg>
  );
}

export function RheumatologyIcon({ className = "w-6 h-6" }: { className?: string }) {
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
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" />
      <circle cx="12" cy="12" r="3.5" />
    </svg>
  );
}

export function DiabeticFootIcon({ className = "w-6 h-6" }: { className?: string }) {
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
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="M9 12h6M12 9v6" />
    </svg>
  );
}

export function SpecialtySvg({ icon, className }: { icon: string; className?: string }) {
  switch (icon) {
    case "arthroscopy":
      return <ArthroscopyIcon className={className} />;
    case "prosthesis":
      return <ProsthesisIcon className={className} />;
    case "spine":
      return <SpineIcon className={className} />;
    case "rheumatology":
      return <RheumatologyIcon className={className} />;
    case "joint":
      return <JointIcon className={className} />;
    case "sports":
      return <SportsIcon className={className} />;
    case "diabetic-foot":
      return <DiabeticFootIcon className={className} />;
    case "injection":
    case "syringe":
      return <SyringeIcon className={className} />;
    default:
      return <BoneIcon className={className} />;
  }
}
