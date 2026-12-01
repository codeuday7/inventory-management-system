/**
 * Glowing SVG Telemetry Sparklines for KPI cards
 */

export function CyanAreaSparkline() {
  return (
    <svg viewBox="0 0 180 42" width="100%" height="42" preserveAspectRatio="none">
      <defs>
        <linearGradient id="cyanAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path
        d="M0,34 C22,30 34,18 55,22 C76,26 92,10 115,14 C138,18 156,6 180,8 L180,42 L0,42 Z"
        fill="url(#cyanAreaGrad)"
      />
      <path
        d="M0,34 C22,30 34,18 55,22 C76,26 92,10 115,14 C138,18 156,6 180,8"
        fill="none"
        stroke="#22D3EE"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CyanDualWaveSparkline() {
  return (
    <svg viewBox="0 0 180 42" width="100%" height="42" preserveAspectRatio="none">
      <path
        d="M0,26 Q22,12 45,24 T90,22 T135,16 T180,14"
        fill="none"
        stroke="rgba(34,211,238,0.35)"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <path
        d="M0,30 Q28,36 56,18 T112,20 T168,10 L180,12"
        fill="none"
        stroke="#22D3EE"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AmberWaveSparkline() {
  return (
    <svg viewBox="0 0 180 42" width="100%" height="42" preserveAspectRatio="none">
      <defs>
        <linearGradient id="amberGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path
        d="M0,28 C30,14 55,34 85,20 C115,8 145,28 180,14 L180,42 L0,42 Z"
        fill="url(#amberGrad)"
      />
      <path
        d="M0,28 C30,14 55,34 85,20 C115,8 145,28 180,14"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CrimsonStepSparkline() {
  return (
    <svg viewBox="0 0 180 42" width="100%" height="42" preserveAspectRatio="none">
      <path
        d="M0,30 H32 V24 H68 V32 H104 V18 H142 V28 H180"
        fill="none"
        stroke="#EF4444"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="104" cy="18" r="3" fill="#EF4444" />
      <circle cx="142" cy="28" r="3" fill="#EF4444" />
    </svg>
  );
}

