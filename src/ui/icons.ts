function svgIcon(
  viewBox: string,
  body: string,
  className = 'ui-icon',
  size = 18
): string {
  return `<svg class="${className}" viewBox="${viewBox}" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

export function iconBrandEmblem(size = 24): string {
  return svgIcon(
    '0 0 64 64',
    '<rect width="64" height="64" rx="16" fill="#070b12" stroke="var(--accent)" stroke-opacity="0.45" stroke-width="2.2"/>' +
      '<circle cx="30" cy="34" r="21" fill="none" stroke="#38bdf8" stroke-opacity="0.38" stroke-width="2.2" stroke-dasharray="4 4"/>' +
      '<circle cx="30" cy="34" r="13.5" fill="#fbbf24" fill-opacity="0.14" stroke="#fbbf24" stroke-width="3"/>' +
      '<circle cx="30" cy="34" r="5.5" fill="#f43f5e"/>' +
      '<line x1="30" y1="34" x2="43" y2="21" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>' +
      '<polygon points="49,13 46,27 42,22 36,21" fill="#f8fafc" stroke="#38bdf8" stroke-width="1.6"/>',
    'ui-icon brand-svg',
    size
  );
}

export function iconHome(size = 18): string {
  return svgIcon(
    '0 0 24 24',
    '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M3 10.5 L12 3 L21 10.5"/>' +
      '<path d="M5 9.5 V20 H19 V9.5"/>' +
      '<path d="M10 20 V14 H14 V20"/>' +
      '</g>',
    'ui-icon',
    size
  );
}

export function iconBack(size = 16): string {
  return svgIcon(
    '0 0 24 24',
    '<path d="M19 12 H5 M11 6 L5 12 L11 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    'ui-icon',
    size
  );
}

export function iconMoon(size = 18): string {
  return svgIcon(
    '0 0 24 24',
    '<path d="M20 14.5 A8 8 0 0 1 9.5 4 A8.5 8.5 0 1 0 20 14.5 Z" fill="none" stroke="var(--accent)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    'ui-icon',
    size
  );
}

export function iconSun(size = 18): string {
  return svgIcon(
    '0 0 24 24',
    '<g fill="none" stroke="var(--gold)" stroke-width="1.9" stroke-linecap="round">' +
      '<circle cx="12" cy="12" r="4"/>' +
      '<path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7.1 7.1 M16.9 16.9 L18.7 18.7 M18.7 5.3 L16.9 7.1 M7.1 16.9 L5.3 18.7"/>' +
      '</g>',
    'ui-icon',
    size
  );
}

export function iconVolumeOn(size = 18): string {
  return svgIcon(
    '0 0 24 24',
    '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/>' +
      '<path d="M15.5 8.5 A5 5 0 0 1 15.5 15.5"/>' +
      '<path d="M18.5 5.5 A9 9 0 0 1 18.5 18.5"/>' +
      '</g>',
    'ui-icon',
    size
  );
}

export function iconVolumeOff(size = 18): string {
  return svgIcon(
    '0 0 24 24',
    '<g fill="none" stroke="var(--text-muted)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/>' +
      '<path d="M22 9 L16 15 M16 9 L22 15"/>' +
      '</g>',
    'ui-icon',
    size
  );
}

export function iconSettings(size = 18): string {
  return svgIcon(
    '0 0 24 24',
    '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="12 2.5 19.8 7 19.8 17 12 21.5 4.2 17 4.2 7"/>' +
      '<circle cx="12" cy="12" r="3.2"/>' +
      '</g>',
    'ui-icon',
    size
  );
}

export function iconStats(size = 17): string {
  return svgIcon(
    '0 0 24 24',
    '<path d="M4 19 V12 M10 19 V6 M16 19 V10 M21 19 H2" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>',
    'ui-icon',
    size
  );
}

export function iconGhost(size = 17): string {
  return svgIcon(
    '0 0 24 24',
    '<polygon points="12 3 19 20 12 16 5 20" fill="var(--accent)" fill-opacity="0.22" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="3 2" stroke-linejoin="round"/>',
    'ui-icon',
    size
  );
}

export function iconGuide(size = 17): string {
  return svgIcon(
    '0 0 24 24',
    '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="9" stroke-opacity="0.45"/>' +
      '<path d="M9.6 9.2 A2.6 2.6 0 0 1 14.5 10.3 C14.5 12 12 12.4 12 14.2"/>' +
      '<circle cx="12" cy="17.2" r="0.8" fill="currentColor"/>' +
      '</g>',
    'ui-icon',
    size
  );
}

export function iconHyperBolt(size = 14): string {
  return svgIcon(
    '0 0 24 24',
    '<polygon points="13 2 4 14 11 14 10 22 20 10 13 10" fill="var(--gold)" fill-opacity="0.25" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round"/>',
    'ui-icon inline-icon',
    size
  );
}

export function iconGateBreak(size = 14): string {
  return svgIcon(
    '0 0 24 24',
    '<g stroke="var(--danger)" stroke-width="2" stroke-linecap="round">' +
      '<path d="M3 8 H10 L8 16 H3 Z" fill="var(--danger)" fill-opacity="0.24"/>' +
      '<path d="M14 8 H21 V16 H16 Z" fill="var(--danger)" fill-opacity="0.24"/>' +
      '<path d="M12 3 L10 12 L14 12 L12 21" fill="none" stroke="var(--gold)"/>' +
      '</g>',
    'ui-icon inline-icon',
    size
  );
}

export function iconStar(size = 14): string {
  return svgIcon(
    '0 0 24 24',
    '<polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.2 6.4 20.2 7.5 14 3 9.6 9.2 8.7" fill="var(--gold)" stroke="var(--gold)" stroke-width="1.4" stroke-linejoin="round"/>',
    'ui-icon inline-icon',
    size
  );
}

export function iconFlame(size = 14): string {
  return svgIcon(
    '0 0 24 24',
    '<path d="M12 2.5 C15.5 7 18 10 18 14 A6 6 0 1 1 6 14 C6 11 7.6 8.6 9 7 C9.3 9 10.4 10 11.4 10 C10.8 7.6 11.2 4.8 12 2.5 Z" fill="var(--gold)" fill-opacity="0.28" stroke="var(--gold)" stroke-width="1.8" stroke-linejoin="round"/>',
    'ui-icon inline-icon',
    size
  );
}

/* Guide Legend — exact mini replicas of canvas game elements */
export function legendCaptureRing(): string {
  return svgIcon(
    '0 0 28 28',
    '<circle cx="14" cy="14" r="11" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 3"/>',
    'legend-svg',
    26
  );
}

export function legendHyperRing(): string {
  return svgIcon(
    '0 0 28 28',
    '<circle cx="14" cy="14" r="11" fill="var(--gold)" fill-opacity="0.16" stroke="var(--gold)" stroke-width="2.2"/>' +
      '<circle cx="14" cy="14" r="6.5" fill="none" stroke="var(--gold)" stroke-width="1.4" stroke-dasharray="2.5 2"/>',
    'legend-svg',
    26
  );
}

export function legendHazardCore(): string {
  return svgIcon(
    '0 0 28 28',
    '<circle cx="14" cy="14" r="10.5" fill="var(--danger)"/>' +
      '<path d="M10 10 L18 18 M18 10 L10 18" stroke="var(--bg)" stroke-width="2.4" stroke-linecap="round"/>',
    'legend-svg',
    26
  );
}

export function legendBarrierGate(): string {
  return svgIcon(
    '0 0 28 28',
    '<rect x="2" y="9" width="24" height="10" rx="2.5" fill="var(--danger)" fill-opacity="0.24" stroke="var(--danger)" stroke-width="1.8"/>' +
      '<path d="M5 19 L11 9 M12 19 L18 9 M19 19 L25 9" stroke="var(--danger)" stroke-width="1.6"/>',
    'legend-svg',
    26
  );
}

export function legendFragileOscillating(): string {
  return svgIcon(
    '0 0 28 28',
    '<line x1="2" y1="14" x2="26" y2="14" stroke="var(--text-muted)" stroke-width="1.5" stroke-dasharray="2 2"/>' +
      '<circle cx="3" cy="14" r="1.8" fill="var(--text-muted)"/>' +
      '<circle cx="25" cy="14" r="1.8" fill="var(--text-muted)"/>' +
      '<circle cx="14" cy="14" r="8" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 3"/>',
    'legend-svg',
    26
  );
}
