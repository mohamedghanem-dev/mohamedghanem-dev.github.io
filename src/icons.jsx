import React from "react";

export function IconClock({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7v5l3.2 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function IconCamera({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M4 8.5c0-.83.67-1.5 1.5-1.5H8l1.2-1.6c.19-.25.48-.4.8-.4h4c.32 0 .61.15.8.4L16 7h2.5c.83 0 1.5.67 1.5 1.5v9c0 .83-.67 1.5-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.4" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function IconSpinner({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="spin">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function IconPlaneSmall({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M21 11l-7-4V4.5a1.5 1.5 0 0 0-3 0V7l-7 4v2l7-2.2V16l-2 1.5V19l3.5-1 3.5 1v-1.5L14 16v-5.2l7 2.2v-2z" />
    </svg>
  );
}

export function IconSend({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3.4 20.4l17.4-7.6c.9-.4.9-1.6 0-2L3.4 3.2c-.8-.3-1.6.4-1.4 1.2l1.6 5.4c.1.4.5.7.9.7l8.9.7-8.9.7c-.4 0-.8.3-.9.7L2 17.9c-.2.9.6 1.6 1.4 1.2z" />
    </svg>
  );
}

export function IconEmoji({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="9" cy="10" r="1.15" fill="currentColor" />
      <circle cx="15" cy="10" r="1.15" fill="currentColor" />
      <path d="M8.2 14.2c.9 1.2 2.2 1.9 3.8 1.9s2.9-.7 3.8-1.9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function IconLock({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.6" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="15.6" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function IconEye({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M2.8 12s3.4-5.4 9.2-5.4S21.2 12 21.2 12s-3.4 5.4-9.2 5.4S2.8 12 2.8 12z" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function IconBack({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Ticks({ read = true }) {
  return (
    <svg width="16" height="11" viewBox="0 0 16 11" className={read ? "ticks read" : "ticks"} aria-hidden="true">
      <path d="M1 6.2l3 3L10.2 2" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.6 6.2l3 3L14.8 2" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconAttach({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M15.5 7.5l-6.8 6.8a3 3 0 0 0 4.2 4.2l7-7a5 5 0 0 0-7.1-7.1L5.6 11.6a6.6 6.6 0 0 0 9.3 9.3l5.6-5.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconVideo({ size = 21 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="2.6" y="6.2" width="12.6" height="11.6" rx="2.6" stroke="currentColor" strokeWidth="1.7" />
      <path d="M15.2 12l5.4-3.4c.5-.3 1 .04 1 .6v5.6c0 .56-.5.9-1 .6L15.2 12z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBackArrow({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="back-arrow">
      <path d="M19 12H5.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M11 5.5L4.6 12 11 18.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
