import React from 'react';
import { BuilderToolType, CarBodyType, CarPaintType, DriverType, GadgetType, WheelType } from '../types/game';

export const IconPlay: React.FC = () => (
  <svg width="52%" height="52%" viewBox="0 0 36 36" fill="none" style={{ transform: 'translateX(6%)' }}>
    <path
      d="M6 4.5C6 2.6 8.1 1.4 9.7 2.4L31.2 15.9C32.7 16.9 32.7 19.1 31.2 20.1L9.7 33.6C8.1 34.6 6 33.4 6 31.5V4.5Z"
      fill="#ffffff"
      stroke="#991b1b"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const IconCheck: React.FC = () => (
  <svg width="54%" height="54%" viewBox="0 0 36 36" fill="none">
    <path
      d="M7 18.5L14.5 26L29.5 10.5"
      stroke="#ffffff"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const IconRewind: React.FC = () => (
  <svg width="58%" height="58%" viewBox="0 0 32 32" fill="none">
    <path d="M23.5 16.5A8.5 8.5 0 1 1 18.5 8.5" stroke="#ffffff" strokeWidth="3.8" strokeLinecap="round" />
    <polygon points="19,3.5 23.5,11.5 14,11" fill="#ffffff" />
  </svg>
);

export const IconMap: React.FC = () => (
  <svg width="58%" height="58%" viewBox="0 0 32 32" fill="none">
    <polygon
      points="4,8 12,5 20,9 28,6 28,24 20,27 12,23 4,26"
      fill="#fff3a0"
      stroke="#0f4eb0"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <line x1="12" y1="5" x2="12" y2="23" stroke="#0f4eb0" strokeWidth="2" />
    <line x1="20" y1="9" x2="20" y2="27" stroke="#0f4eb0" strokeWidth="2" />
  </svg>
);

export const IconGarage: React.FC = () => (
  <svg width="64%" height="64%" viewBox="0 0 36 30" fill="none">
    <rect x="4" y="13" width="28" height="10" rx="3" fill="#ffffff" />
    <rect x="10" y="6" width="15" height="9" rx="2.5" fill="#fff3a0" />
    <circle cx="11" cy="24" r="4.5" fill="#1e293b" stroke="#ffffff" strokeWidth="2" />
    <circle cx="25" cy="24" r="4.5" fill="#1e293b" stroke="#ffffff" strokeWidth="2" />
  </svg>
);

export const IconHome: React.FC = () => (
  <svg width="56%" height="56%" viewBox="0 0 32 32" fill="none">
    <path d="M5 15L16 5L27 15V26C27 27.1 26.1 28 25 28H7C5.9 28 5 27.1 5 26V15Z" fill="#ffffff" />
    <rect x="13" y="18" width="6" height="10" rx="1.5" fill="#1b78e8" />
  </svg>
);

export const IconBack: React.FC = () => (
  <svg width="56%" height="56%" viewBox="0 0 32 32" fill="none">
    <path d="M21 7L11 16L21 25" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconDice: React.FC = () => (
  <svg width="56%" height="56%" viewBox="0 0 32 32" fill="none">
    <circle cx="9" cy="9" r="3" fill="#ffffff" />
    <circle cx="23" cy="9" r="3" fill="#ffffff" />
    <circle cx="16" cy="16" r="3.2" fill="#ffd018" />
    <circle cx="9" cy="23" r="3" fill="#ffffff" />
    <circle cx="23" cy="23" r="3" fill="#ffffff" />
  </svg>
);

export const IconSound: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg width="58%" height="58%" viewBox="0 0 32 32" fill="none">
    <path d="M5 12H11L19 6V26L11 20H5C3.9 20 3 19.1 3 18V14C3 12.9 3.9 12 5 12Z" fill="#ffffff" />
    {muted ? (
      <path d="M22 12L29 19M29 12L22 19" stroke="#ff5454" strokeWidth="3.5" strokeLinecap="round" />
    ) : (
      <>
        <path d="M23 11.5C24.8 13.3 24.8 18.7 23 20.5" stroke="#fff3a0" strokeWidth="3" strokeLinecap="round" />
        <path d="M26.5 8.5C29.8 12 29.8 20 26.5 23.5" stroke="#fff3a0" strokeWidth="3" strokeLinecap="round" />
      </>
    )}
  </svg>
);

export const IconStar: React.FC<{ filled: boolean; size?: string }> = ({ filled, size = '2.6cqi' }) => (
  <svg style={{ width: size, height: size }} viewBox="0 0 24 24">
    <polygon
      points="12,2 15.2,8.5 22,9.3 17,14 18.4,21 12,17.5 5.6,21 7,14 2,9.3 8.8,8.5"
      fill={filled ? '#ffc80f' : '#e2e8f0'}
      stroke={filled ? '#d97706' : '#94a3b8'}
      strokeWidth="1.6"
    />
  </svg>
);

export const IconSandbox: React.FC = () => (
  <svg width="60%" height="60%" viewBox="0 0 36 36" fill="none">
    <rect x="6" y="17" width="24" height="13" rx="3" fill="#ffffff" />
    <rect x="10" y="12" width="6" height="5" rx="1.5" fill="#fff3a0" />
    <rect x="20" y="12" width="6" height="5" rx="1.5" fill="#fff3a0" />
    <path d="M18 3L19.6 7L24 7.4L20.7 10.2L21.7 14.5L18 12.2L14.3 14.5L15.3 10.2L12 7.4L16.4 7L18 3Z" fill="#ffd018" />
  </svg>
);

export const IconTrash: React.FC = () => (
  <svg width="54%" height="54%" viewBox="0 0 32 32" fill="none">
    <rect x="7" y="9" width="18" height="3.5" rx="1.5" fill="#ffffff" />
    <rect x="12" y="5" width="8" height="4" rx="1.5" fill="#fff3a0" />
    <path d="M9 13H23L21.5 26C21.3 27.2 20.3 28 19 28H13C11.7 28 10.7 27.2 10.5 26L9 13Z" fill="#ffffff" />
    <line x1="13.5" y1="16" x2="14" y2="24" stroke="#f5730c" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="18.5" y1="16" x2="18" y2="24" stroke="#f5730c" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const IconSlotPart: React.FC<{ part: BuilderToolType }> = ({ part }) => {
  if (part === 'bridge') {
    return (
      <svg width="78%" height="64%" viewBox="0 0 80 42">
        <rect x="8" y="6" width="12" height="6" rx="2" fill="#ffc80f" stroke="#b45309" strokeWidth="1.5" />
        <rect x="25" y="6" width="12" height="6" rx="2" fill="#ffc80f" stroke="#b45309" strokeWidth="1.5" />
        <rect x="43" y="6" width="12" height="6" rx="2" fill="#ffc80f" stroke="#b45309" strokeWidth="1.5" />
        <rect x="60" y="6" width="12" height="6" rx="2" fill="#ffc80f" stroke="#b45309" strokeWidth="1.5" />
        <rect x="4" y="12" width="72" height="22" rx="5" fill="#ffd018" stroke="#b45309" strokeWidth="2.2" />
        <rect x="9" y="15" width="62" height="5" rx="2.5" fill="#ffffff" opacity="0.55" />
      </svg>
    );
  }
  if (part === 'spring') {
    return (
      <svg width="70%" height="72%" viewBox="0 0 64 52">
        <path d="M16 40 L48 33 L18 26 L46 19" fill="none" stroke="#64748b" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="8" y="8" width="48" height="12" rx="5.5" fill="#ef4444" stroke="#991b1b" strokeWidth="2.2" />
        <rect x="14" y="10" width="36" height="3.5" rx="2" fill="#ffffff" opacity="0.55" />
        <rect x="12" y="40" width="40" height="8" rx="3.5" fill="#334155" />
      </svg>
    );
  }
  if (part === 'ramp') {
    return (
      <svg width="74%" height="70%" viewBox="0 0 74 48">
        <polygon points="6,40 68,40 68,10" fill="#ff7a14" stroke="#9a3412" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M16 24 Q34 10 52 6" fill="none" stroke="#0ea5e9" strokeWidth="3.5" strokeDasharray="5 4" strokeLinecap="round" />
        <polygon points="50,1 60,6 51,11" fill="#0ea5e9" />
      </svg>
    );
  }
  if (part === 'slope_down') {
    return (
      <svg width="74%" height="70%" viewBox="0 0 74 48">
        <polygon points="6,10 6,40 68,40" fill="#5bc236" stroke="#15803d" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M24 8 Q44 12 58 26" fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeDasharray="5 4" strokeLinecap="round" />
        <polygon points="61,21 63,31 53,28" fill="#f59e0b" />
      </svg>
    );
  }
  if (part === 'elevator') {
    return (
      <svg width="74%" height="74%" viewBox="0 0 68 54">
        <rect x="10" y="6" width="6" height="42" rx="2.5" fill="#64748b" />
        <rect x="52" y="6" width="6" height="42" rx="2.5" fill="#64748b" />
        <rect x="8" y="34" width="52" height="12" rx="4" fill="#22c55e" stroke="#15803d" strokeWidth="2.2" />
        <path d="M34 9 L44 21 H38 V30 H30 V21 H24 Z" fill="#ffd018" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (part === 'seesaw') {
    return (
      <svg width="78%" height="72%" viewBox="0 0 76 52">
        <polygon points="28,46 38,28 48,46" fill="#1d7ef0" stroke="#1e40af" strokeWidth="2.2" strokeLinejoin="round" />
        <g transform="rotate(-14 38 28)">
          <rect x="6" y="22" width="64" height="10" rx="4" fill="#ef4444" stroke="#991b1b" strokeWidth="2.2" />
          <rect x="14" y="24" width="48" height="3" rx="1.5" fill="#fff078" opacity="0.65" />
        </g>
        <circle cx="62" cy="14" r="7.5" fill="#ffd018" stroke="#b45309" strokeWidth="2" />
      </svg>
    );
  }
  if (part === 'windmill') {
    return (
      <svg width="74%" height="74%" viewBox="0 0 68 54">
        <rect x="10" y="38" width="48" height="10" rx="3.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
        <rect x="31" y="20" width="6" height="20" rx="2" fill="#94a3b8" />
        <g transform="translate(34,20)">
          <rect x="-4" y="-17" width="8" height="15" rx="3.5" fill="#ef4444" stroke="#991b1b" strokeWidth="1.6" />
          <rect x="-4" y="2" width="8" height="15" rx="3.5" fill="#22c55e" stroke="#15803d" strokeWidth="1.6" />
          <rect x="-17" y="-4" width="15" height="8" rx="3.5" fill="#1d7ef0" stroke="#1e40af" strokeWidth="1.6" />
          <rect x="2" y="-4" width="15" height="8" rx="3.5" fill="#ffd018" stroke="#b45309" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="4.5" fill="#ffffff" stroke="#475569" strokeWidth="1.8" />
        </g>
      </svg>
    );
  }
  if (part === 'booster') {
    return (
      <svg width="76%" height="66%" viewBox="0 0 76 44">
        <rect x="4" y="10" width="68" height="24" rx="6" fill="#1877e8" stroke="#0f4eb0" strokeWidth="2.2" />
        <polygon points="15,15 27,22 15,29" fill="#5ce1ff" />
        <polygon points="33,15 45,22 33,29" fill="#5ce1ff" />
        <polygon points="51,15 63,22 51,29" fill="#fff078" />
      </svg>
    );
  }
  if (part === 'domino') {
    return (
      <svg width="70%" height="72%" viewBox="0 0 68 50">
        <rect x="8" y="8" width="13" height="34" rx="3" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="2" />
        <rect x="27" y="8" width="13" height="34" rx="3" fill="#22c55e" stroke="#14532d" strokeWidth="2" transform="rotate(10 33 42)" />
        <rect x="46" y="8" width="13" height="34" rx="3" fill="#ef4444" stroke="#991b1b" strokeWidth="2" transform="rotate(24 52 42)" />
      </svg>
    );
  }
  if (part === 'tower') {
    return (
      <svg width="72%" height="74%" viewBox="0 0 68 54">
        <rect x="10" y="34" width="22" height="14" rx="3" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        <rect x="36" y="34" width="22" height="14" rx="3" fill="#ffd018" stroke="#b45309" strokeWidth="2" />
        <rect x="14" y="20" width="20" height="14" rx="3" fill="#1d7ef0" stroke="#0f4eb0" strokeWidth="2" />
        <rect x="36" y="20" width="20" height="14" rx="3" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
        <rect x="22" y="6" width="24" height="14" rx="3" fill="#ff7a14" stroke="#9a3412" strokeWidth="2" />
      </svg>
    );
  }
  if (part === 'xylophone') {
    return (
      <svg width="78%" height="68%" viewBox="0 0 76 46">
        <rect x="6" y="26" width="64" height="12" rx="4" fill="#f1f5f9" stroke="#64748b" strokeWidth="2" />
        <rect x="10" y="16" width="10" height="16" rx="3" fill="#ef4444" />
        <rect x="22" y="16" width="10" height="16" rx="3" fill="#ff7a14" />
        <rect x="34" y="16" width="10" height="16" rx="3" fill="#ffd018" />
        <rect x="46" y="16" width="10" height="16" rx="3" fill="#22c55e" />
        <rect x="58" y="16" width="10" height="16" rx="3" fill="#1d7ef0" />
        <text x="30" y="13" fontSize="13" fontWeight="900" fill="#f59e0b">♪</text>
      </svg>
    );
  }
  // Eraser (chunky pink & blue toy eraser!)
  return (
    <svg width="68%" height="68%" viewBox="0 0 56 48">
      <g transform="rotate(-24 28 24)">
        <rect x="6" y="12" width="26" height="24" rx="5" fill="#f472b6" stroke="#be185d" strokeWidth="2.4" />
        <rect x="28" y="12" width="22" height="24" rx="5" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="2.4" />
        <line x1="28" y1="13" x2="28" y2="35" stroke="#ffffff" strokeWidth="2.4" />
      </g>
    </svg>
  );
};

export const IconCarBody: React.FC<{ body: CarBodyType }> = ({ body }) => {
  if (body === 'fire') {
    return (
      <svg width="82%" height="74%" viewBox="0 0 68 44">
        {/* Red fire truck tall cab & rear box */}
        <rect x="6" y="12" width="32" height="20" rx="3" fill="#e11d1d" stroke="#991b1b" strokeWidth="1.8" />
        <rect x="38" y="10" width="22" height="22" rx="3.5" fill="#ef4444" stroke="#991b1b" strokeWidth="1.8" />
        {/* Iconic silver corrugated shutter door */}
        <rect x="11" y="15" width="22" height="11" rx="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
        <line x1="12" y1="18.5" x2="32" y2="18.5" stroke="#64748b" strokeWidth="1.1" />
        <line x1="12" y1="22" x2="32" y2="22" stroke="#64748b" strokeWidth="1.1" />
        {/* White & yellow stripe + windshield + red/blue lightbar + chrome bumper */}
        <rect x="7" y="27" width="52" height="3" fill="#ffffff" />
        <rect x="44" y="13" width="13" height="9" rx="2" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.2" />
        <rect x="44" y="6" width="6" height="4.5" rx="1.2" fill="#2563eb" />
        <rect x="50" y="6" width="6" height="4.5" rx="1.2" fill="#ef4444" />
        <rect x="58" y="26" width="5" height="6" rx="1.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.1" />
        <rect x="57" y="21" width="4" height="4" rx="1" fill="#fef08a" />
        {/* Wheels */}
        <circle cx="19" cy="34" r="6" fill="#1e293b" />
        <circle cx="19" cy="34" r="2.8" fill="#ffd018" />
        <circle cx="49" cy="34" r="6" fill="#1e293b" />
        <circle cx="49" cy="34" r="2.8" fill="#ffd018" />
      </svg>
    );
  }
  if (body === 'police') {
    return (
      <svg width="82%" height="74%" viewBox="0 0 68 44">
        {/* Classic Japanese Panda Patoka silhouette */}
        <rect x="5" y="21" width="56" height="11" rx="3.5" fill="#1e293b" />
        <rect x="17" y="18" width="28" height="14" rx="2" fill="#ffffff" stroke="#64748b" strokeWidth="1.3" />
        <path d="M19,19 L25,11 L43,11 L49,19 Z" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
        <path d="M23,18 L27,13 L41,13 L45,18 Z" fill="#bae6fd" />
        {/* Golden star emblem on white door + front push-bar */}
        <circle cx="32" cy="25" r="3.4" fill="#f59e0b" />
        <rect x="60" y="21" width="3.5" height="10" rx="1.2" fill="#0f172a" />
        <rect x="57" y="22" width="3.5" height="4" rx="1" fill="#fef08a" />
        {/* Big twin red & blue lightbar */}
        <rect x="27" y="6" width="7" height="5" rx="1.4" fill="#ef4444" />
        <rect x="34" y="6" width="7" height="5" rx="1.4" fill="#2563eb" />
        <circle cx="18" cy="34" r="6" fill="#1e293b" />
        <circle cx="18" cy="34" r="2.8" fill="#e2e8f0" />
        <circle cx="50" cy="34" r="6" fill="#1e293b" />
        <circle cx="50" cy="34" r="2.8" fill="#e2e8f0" />
      </svg>
    );
  }
  if (body === 'racer') {
    return (
      <svg width="84%" height="74%" viewBox="0 0 68 44">
        {/* High GT Rear Wing Spoiler */}
        <rect x="8" y="13" width="3.5" height="9" fill="#1e293b" />
        <rect x="4" y="10" width="13" height="4.5" rx="2" fill="#ffd018" stroke="#b45309" strokeWidth="1.2" />
        {/* Sleek Wedge GT Body + Yellow Stripes */}
        <path d="M8,32 L11,20 L27,19 L40,14 L62,23 L62,32 Z" fill="#1d7ef0" stroke="#1e40af" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M12,26 L61,26 L61,29 L12,29 Z" fill="#ffd018" />
        <path d="M27,19 L39,15 L44,21 L27,21 Z" fill="#bae6fd" />
        <rect x="56" y="22" width="5" height="3.5" rx="1" fill="#fef08a" />
        {/* Wheels */}
        <circle cx="19" cy="34" r="6" fill="#1e293b" />
        <circle cx="19" cy="34" r="3" fill="#ffd018" />
        <circle cx="49" cy="34" r="6" fill="#1e293b" />
        <circle cx="49" cy="34" r="3" fill="#ffd018" />
      </svg>
    );
  }
  if (body === 'shinkansen') {
    return (
      <svg width="86%" height="74%" viewBox="0 0 72 44">
        {/* Roof Pantograph */}
        <polyline points="17,14 21,9 25,14" fill="none" stroke="#64748b" strokeWidth="2" strokeLinejoin="round" />
        <line x1="15" y1="9" x2="27" y2="9" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
        {/* Streamlined N700S Bullet Nose Body */}
        <path d="M4,14 L46,14 Q62,14 68,28 L68,32 L4,32 Z" fill="#f8fafc" stroke="#64748b" strokeWidth="1.8" strokeLinejoin="round" />
        {/* Double Blue Aero Stripes */}
        <rect x="5" y="24" width="60" height="3.5" fill="#1d7ef0" />
        <rect x="5" y="28.5" width="58" height="1.6" fill="#38bdf8" />
        {/* Passenger Windows + Cockpit Canopy + Headlight */}
        <rect x="10" y="17.5" width="7" height="4.5" rx="1" fill="#1e3a5f" />
        <rect x="20" y="17.5" width="7" height="4.5" rx="1" fill="#1e3a5f" />
        <rect x="30" y="17.5" width="7" height="4.5" rx="1" fill="#1e3a5f" />
        <path d="M42,16.5 L53,17.5 L57,22 L42,22 Z" fill="#38bdf8" />
        <rect x="61" y="25" width="4.5" height="2.8" rx="1" fill="#fef08a" />
        <circle cx="18" cy="34" r="5" fill="#475569" />
        <circle cx="18" cy="34" r="2.2" fill="#e2e8f0" />
        <circle cx="52" cy="34" r="5" fill="#475569" />
        <circle cx="52" cy="34" r="2.2" fill="#e2e8f0" />
      </svg>
    );
  }
  return (
    <svg width="82%" height="74%" viewBox="0 0 68 44">
      {/* Colorful LEGO bricks piled in dump bed */}
      <rect x="11" y="8" width="9" height="6" rx="1.5" fill="#ef4444" />
      <rect x="20" y="7" width="9" height="7" rx="1.5" fill="#3b82f6" />
      <rect x="28" y="9" width="8" height="5" rx="1.5" fill="#22c55e" />
      {/* Ribbed Yellow Tipper Dump Bed + Cab Guard Visor */}
      <polygon points="5,13 38,13 36,30 10,30" fill="#ffd018" stroke="#b45309" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="34" y="11" width="12" height="3.5" rx="1.5" fill="#f97316" />
      <line x1="15" y1="14" x2="16" y2="29" stroke="#f97316" strokeWidth="2.4" />
      <line x1="25" y1="14" x2="25" y2="29" stroke="#f97316" strokeWidth="2.4" />
      {/* Construction Cab + Beacon + Exhaust Stack + Hazard Bumper */}
      <rect x="38" y="15" width="21" height="16" rx="3" fill="#ffd018" stroke="#b45309" strokeWidth="1.8" />
      <rect x="45" y="18" width="11" height="7" rx="1.5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.1" />
      <rect x="49" y="11" width="5" height="4" rx="1.5" fill="#f97316" />
      <rect x="58" y="26" width="5" height="5" rx="1.2" fill="#1e293b" />
      <circle cx="19" cy="34" r="6.5" fill="#1e293b" />
      <circle cx="19" cy="34" r="3" fill="#ffd018" />
      <circle cx="49" cy="34" r="6.5" fill="#1e293b" />
      <circle cx="49" cy="34" r="3" fill="#ffd018" />
    </svg>
  );
};

export const IconWheel: React.FC<{ wheel: WheelType }> = ({ wheel }) => {
  if (wheel === 'crawler') {
    return (
      <svg width="76%" height="66%" viewBox="0 0 64 36">
        <rect x="6" y="8" width="52" height="20" rx="10" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
        <circle cx="18" cy="18" r="5.5" fill="#ffd018" />
        <circle cx="32" cy="18" r="5" fill="#94a3b8" />
        <circle cx="46" cy="18" r="5.5" fill="#ffd018" />
      </svg>
    );
  }
  if (wheel === 'mix') {
    return (
      <svg width="76%" height="68%" viewBox="0 0 64 40">
        <circle cx="18" cy="24" r="9" fill="#1e293b" />
        <circle cx="18" cy="24" r="4" fill="#ffd018" />
        <circle cx="44" cy="20" r="14" fill="#1e293b" />
        <circle cx="44" cy="20" r="6.5" fill="#ffd018" />
      </svg>
    );
  }
  const r = wheel === 'big' ? 14 : 10;
  return (
    <svg width="68%" height="68%" viewBox="0 0 44 44">
      <circle cx="22" cy="22" r={r} fill="#1e293b" stroke="#475569" strokeWidth="2.5" />
      <circle cx="22" cy="22" r={r * 0.5} fill="#ffd018" />
      <circle cx="22" cy="22" r={r * 0.2} fill="#ffffff" />
    </svg>
  );
};

export const IconGadget: React.FC<{ gadget: GadgetType }> = ({ gadget }) => {
  if (gadget === 'rocket') {
    return (
      <svg width="70%" height="70%" viewBox="0 0 48 40">
        <polygon points="4,20 16,13 16,27" fill="#ffd018" />
        <rect x="14" y="11" width="28" height="18" rx="8" fill="#ff7a14" stroke="#9a3412" strokeWidth="2" />
        <rect x="28" y="11" width="7" height="18" fill="#ffffff" opacity="0.85" />
      </svg>
    );
  }
  if (gadget === 'blade') {
    return (
      <svg width="70%" height="70%" viewBox="0 0 48 40">
        <rect x="6" y="18" width="16" height="8" rx="2" fill="#334155" />
        <path d="M20,6 Q38,16 36,34 L20,34 Z" fill="#ffd018" stroke="#b45309" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (gadget === 'ladder') {
    return (
      <svg width="72%" height="70%" viewBox="0 0 54 36">
        <g transform="rotate(-16 27 18)">
          <rect x="4" y="11" width="46" height="14" rx="3" fill="#f8fafc" stroke="#64748b" strokeWidth="2" />
          <line x1="14" y1="11" x2="14" y2="25" stroke="#64748b" strokeWidth="2.4" />
          <line x1="26" y1="11" x2="26" y2="25" stroke="#64748b" strokeWidth="2.4" />
          <line x1="38" y1="11" x2="38" y2="25" stroke="#64748b" strokeWidth="2.4" />
        </g>
      </svg>
    );
  }
  return (
    <svg width="72%" height="70%" viewBox="0 0 54 36">
      <rect x="24" y="16" width="6" height="16" rx="2" fill="#334155" />
      <ellipse cx="27" cy="14" rx="22" ry="5" fill="#1d7ef0" stroke="#1e40af" strokeWidth="1.8" />
      <circle cx="27" cy="14" r="5" fill="#ffd018" stroke="#b45309" strokeWidth="1.5" />
    </svg>
  );
};

export const IconDriver: React.FC<{ driver: DriverType }> = ({ driver }) => {
  if (driver === 'dino') {
    return (
      <svg width="68%" height="70%" viewBox="0 0 44 44">
        <rect x="14" y="5" width="10" height="5" rx="2" fill="#ffd018" />
        <rect x="8" y="10" width="28" height="24" rx="7" fill="#22c54a" stroke="#15803d" strokeWidth="2" />
        <circle cx="26" cy="18" r="3.5" fill="#ffffff" />
        <circle cx="27" cy="18" r="1.8" fill="#0f172a" />
        <polygon points="20,27 24,31 28,27 32,31 35,27" fill="#ffffff" />
      </svg>
    );
  }
  if (driver === 'bear') {
    return (
      <svg width="68%" height="70%" viewBox="0 0 44 44">
        <circle cx="11" cy="12" r="6" fill="#9c5a2c" />
        <circle cx="33" cy="12" r="6" fill="#9c5a2c" />
        <rect x="8" y="12" width="28" height="24" rx="9" fill="#b46936" stroke="#78350f" strokeWidth="2" />
        <ellipse cx="22" cy="26" rx="8" ry="5.5" fill="#fde68a" />
        <circle cx="16" cy="20" r="2.2" fill="#1e293b" />
        <circle cx="28" cy="20" r="2.2" fill="#1e293b" />
        <circle cx="22" cy="24" r="2.4" fill="#1e293b" />
      </svg>
    );
  }
  if (driver === 'robot') {
    return (
      <svg width="68%" height="70%" viewBox="0 0 44 44">
        <line x1="22" y1="4" x2="22" y2="12" stroke="#64748b" strokeWidth="3" />
        <circle cx="22" cy="4" r="3.5" fill="#ef4444" />
        <rect x="8" y="12" width="28" height="24" rx="5" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
        <rect x="12" y="18" width="20" height="8" rx="3" fill="#0f172a" />
        <circle cx="17" cy="22" r="2.5" fill="#38bdf8" />
        <circle cx="27" cy="22" r="2.5" fill="#38bdf8" />
      </svg>
    );
  }
  if (driver === 'panda') {
    return (
      <svg width="68%" height="70%" viewBox="0 0 44 44">
        <circle cx="11" cy="12" r="6" fill="#1e293b" />
        <circle cx="33" cy="12" r="6" fill="#1e293b" />
        <rect x="8" y="12" width="28" height="24" rx="9" fill="#ffffff" stroke="#334155" strokeWidth="2" />
        <ellipse cx="16" cy="22" rx="4.5" ry="5.5" fill="#1e293b" />
        <ellipse cx="28" cy="22" rx="4.5" ry="5.5" fill="#1e293b" />
        <circle cx="16.5" cy="21" r="1.7" fill="#ffffff" />
        <circle cx="27.5" cy="21" r="1.7" fill="#ffffff" />
        <ellipse cx="22" cy="28" rx="3" ry="2.2" fill="#1e293b" />
      </svg>
    );
  }
  if (driver === 'bunny') {
    return (
      <svg width="68%" height="74%" viewBox="0 0 44 46">
        <rect x="11" y="3" width="7" height="16" rx="3.5" fill="#ffffff" stroke="#ec4899" strokeWidth="1.8" />
        <rect x="26" y="3" width="7" height="16" rx="3.5" fill="#ffffff" stroke="#ec4899" strokeWidth="1.8" />
        <rect x="13" y="6" width="3" height="10" rx="1.5" fill="#f9a8d4" />
        <rect x="28" y="6" width="3" height="10" rx="1.5" fill="#f9a8d4" />
        <rect x="8" y="16" width="28" height="23" rx="9" fill="#ffffff" stroke="#ec4899" strokeWidth="2" />
        <circle cx="16" cy="25" r="2.2" fill="#1e293b" />
        <circle cx="28" cy="25" r="2.2" fill="#1e293b" />
        <circle cx="13" cy="30" r="2.4" fill="#f9a8d4" />
        <circle cx="31" cy="30" r="2.4" fill="#f9a8d4" />
        <ellipse cx="22" cy="29" rx="2.5" ry="2" fill="#ec4899" />
      </svg>
    );
  }
  if (driver === 'giraffe') {
    return (
      <svg width="68%" height="74%" viewBox="0 0 44 46">
        <line x1="15" y1="6" x2="15" y2="15" stroke="#f97316" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="29" y1="6" x2="29" y2="15" stroke="#f97316" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="15" cy="5.5" r="3" fill="#92400e" />
        <circle cx="29" cy="5.5" r="3" fill="#92400e" />
        <rect x="8" y="14" width="28" height="25" rx="8" fill="#ffd018" stroke="#d97706" strokeWidth="2" />
        <circle cx="12" cy="20" r="2.6" fill="#f97316" />
        <circle cx="32" cy="20" r="2.6" fill="#f97316" />
        <ellipse cx="22" cy="31" rx="9" ry="5.5" fill="#fef3c7" />
        <circle cx="17" cy="23" r="2.2" fill="#1e293b" />
        <circle cx="27" cy="23" r="2.2" fill="#1e293b" />
        <circle cx="19" cy="30" r="1.4" fill="#92400e" />
        <circle cx="25" cy="30" r="1.4" fill="#92400e" />
      </svg>
    );
  }
  return (
    <svg width="68%" height="70%" viewBox="0 0 44 44">
      <rect x="10" y="15" width="24" height="21" rx="7" fill="#ffd018" stroke="#b45309" strokeWidth="2" />
      <path d="M6,18 Q22,2 38,18 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
      <circle cx="17" cy="24" r="2.2" fill="#1e293b" />
      <circle cx="27" cy="24" r="2.2" fill="#1e293b" />
      <path d="M16,30 Q22,34 28,30" fill="none" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
};

export const IconPaint: React.FC<{ paint: CarPaintType }> = ({ paint }) => {
  if (paint === 'gold') {
    return (
      <svg width="68%" height="68%" viewBox="0 0 44 44">
        <defs>
          <linearGradient id="goldPaintGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <circle cx="22" cy="22" r="16" fill="url(#goldPaintGrad)" stroke="#ffffff" strokeWidth="2.5" />
        <path d="M22 9L24.5 16.5L32 19L24.5 21.5L22 29L19.5 21.5L12 19L19.5 16.5Z" fill="#ffffff" opacity="0.9" />
      </svg>
    );
  }
  if (paint === 'rainbow') {
    return (
      <svg width="68%" height="68%" viewBox="0 0 44 44">
        <clipPath id="rbClip">
          <circle cx="22" cy="22" r="16" />
        </clipPath>
        <g clipPath="url(#rbClip)">
          <rect x="4" y="6" width="36" height="6" fill="#ef4444" />
          <rect x="4" y="12" width="36" height="5.5" fill="#f97316" />
          <rect x="4" y="17.5" width="36" height="5.5" fill="#facc15" />
          <rect x="4" y="23" width="36" height="5.5" fill="#22c55e" />
          <rect x="4" y="28.5" width="36" height="5.5" fill="#3b82f6" />
          <rect x="4" y="34" width="36" height="6" fill="#a855f7" />
        </g>
        <circle cx="22" cy="22" r="16" fill="none" stroke="#ffffff" strokeWidth="2.5" />
      </svg>
    );
  }
  if (paint === 'pink') {
    return (
      <svg width="68%" height="68%" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="16" fill="#ff5fa8" stroke="#ffffff" strokeWidth="2.5" />
        <ellipse cx="16" cy="15" rx="5" ry="3" fill="#ffffff" opacity="0.55" transform="rotate(-25 16 15)" />
        <path d="M22 31 C16 26 13 22.5 13 19.5 C13 17 15 15.5 17.5 15.5 C19.5 15.5 21 16.8 22 18.2 C23 16.8 24.5 15.5 26.5 15.5 C29 15.5 31 17 31 19.5 C31 22.5 28 26 22 31 Z" fill="#fff0f6" />
      </svg>
    );
  }
  return (
    <svg width="68%" height="68%" viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="16" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
      <circle cx="15" cy="18" r="3.5" fill="#ef4444" />
      <circle cx="25" cy="14" r="3.5" fill="#ffd018" />
      <circle cx="29" cy="24" r="3.5" fill="#1d7ef0" />
      <circle cx="18" cy="29" r="3.5" fill="#22c55e" />
    </svg>
  );
};

export const IconLock: React.FC = () => (
  <svg width="18px" height="18px" viewBox="0 0 24 24" fill="none">
    <path d="M7 11V8C7 5.2 9.2 3 12 3C14.8 3 17 5.2 17 8V11" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
    <rect x="4.5" y="10.5" width="15" height="11" rx="3.2" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
    <circle cx="12" cy="16" r="1.8" fill="#78350f" />
  </svg>
);

export const IconGachaCapsule: React.FC<{ topColor?: string; size?: string }> = ({
  topColor = '#ef4444',
  size = '100%'
}) => (
  <svg width={size} height={size} viewBox="0 0 80 80">
    <circle cx="40" cy="40" r="34" fill="#ffffff" stroke="#334155" strokeWidth="3.5" />
    <path d="M6 40 A34 34 0 0 1 74 40 Z" fill={topColor} stroke="#334155" strokeWidth="3.5" />
    <rect x="6" y="36" width="68" height="8" fill="#ffd018" stroke="#334155" strokeWidth="2.5" />
    <circle cx="40" cy="40" r="10" fill="#ffffff" stroke="#334155" strokeWidth="3" />
    <circle cx="40" cy="40" r="5" fill="#fde047" />
    <ellipse cx="26" cy="22" rx="8" ry="4.5" fill="#ffffff" opacity="0.55" transform="rotate(-28 26 22)" />
  </svg>
);
