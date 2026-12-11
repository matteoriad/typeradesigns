// Small hand-drawn-ish icon set. Slightly uneven on purpose.
const P = {
  play: '<path d="M7 4.5 C 6.6 9, 6.8 15, 7.2 19.5 L 19 12.3 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  photo: '<path d="M3.8 6.6 C 3.7 5.7, 4.3 5.1, 5.2 5.1 L 18.9 4.8 C 19.8 4.8, 20.3 5.4, 20.3 6.3 L 20.4 17.6 C 20.4 18.5, 19.8 19.1, 18.9 19.1 L 5.3 19.3 C 4.4 19.3, 3.9 18.7, 3.9 17.8 Z"/><path d="M4.3 16.4 L 9.3 11.2 L 13.4 15.2 L 15.6 13 L 20 17"/><circle cx="15.8" cy="8.9" r="1.6" fill="currentColor"/>',
  pause: '<path d="M8 5 L 8.3 19 M16 5.2 L 15.8 19" stroke-width="3.4"/>',
  undo: '<path d="M9 7.5 L 4.6 11.4 L 9.2 15"/><path d="M5 11.3 C 10 10.8, 16 10.5, 18.4 13.6 C 20 16, 18.6 18.8, 15.5 19.3"/>',
  redo: '<path d="M15 7.5 L 19.4 11.4 L 14.8 15"/><path d="M19 11.3 C 14 10.8, 8 10.5, 5.6 13.6 C 4 16, 5.4 18.8, 8.5 19.3"/>',
  plus: '<path d="M12 4.8 L 12.2 19.3 M 4.9 12.1 L 19.2 11.8"/>',
  trash: '<path d="M5 7.2 L 19.3 6.9 M9.5 6.8 L 10 4.6 L 14.2 4.5 L 14.6 6.8 M6.8 7.4 L 7.9 19.6 L 16.3 19.4 L 17.4 7.3"/>',
  copy: '<rect x="8.4" y="8.2" width="11" height="11.4" rx="2.4"/><path d="M15.6 5.8 C 15.4 4.9, 14.8 4.5, 13.9 4.5 L 6.5 4.7 C 5.4 4.7, 4.8 5.3, 4.8 6.4 L 4.9 13.6 C 4.9 14.6, 5.4 15.3, 6.3 15.4"/>',
  eye: '<path d="M2.8 12.2 C 6 6.5, 18 6.2, 21.2 12 C 18 17.6, 6.2 17.9, 2.8 12.2 Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
  eyeOff: '<path d="M2.8 12.2 C 6 6.5, 18 6.2, 21.2 12 C 18 17.6, 6.2 17.9, 2.8 12.2 Z" opacity=".35"/><path d="M4.5 4.6 L 19.6 19.4"/>',
  up: '<path d="M12 19 L 12.2 5.4 M6.6 10.4 L 12.1 5 L 17.5 10.6"/>',
  down: '<path d="M12 5 L 11.8 18.6 M6.5 13.4 L 11.9 19 L 17.4 13.5"/>',
  text: '<path d="M5 6.6 L 5.2 4.9 L 18.9 4.7 L 19 6.5 M12 5 L 12.3 19.4 M9 19.3 L 15.4 19.1"/>',
  arrow: '<path d="M4.4 17.5 L 7 15 M9.2 12.9 L 11.8 10.4 M14 8.3 L 18.6 4.9" stroke-dasharray="0"/><path d="M12.8 4.6 L 18.9 4.7 L 18.6 10.8"/>',
  download: '<path d="M12 4.4 L 12.2 15.2 M7.2 10.8 L 12.1 15.6 L 16.9 10.6 M4.8 19.4 L 19.3 19.1"/>',
  onion: '<circle cx="10" cy="12" r="6.2" opacity=".45"/><circle cx="14" cy="12" r="6.2"/>',
  swap: '<path d="M5 8.4 L 18.6 8.2 M15 4.6 L 18.8 8.3 L 15 11.8 M19 15.8 L 5.4 15.6 M9 12.2 L 5.2 15.7 L 9 19.4"/>',
  pin: '<path d="M6 12.4 L 10.3 16.6 L 18.4 6.8"/>',
  x: '<path d="M6 6.2 L 18 17.8 M17.8 6 L 6.2 18"/>',
  left: '<path d="M14.8 5.6 L 8.4 12 L 14.6 18.5"/>',
  right: '<path d="M9.2 5.6 L 15.6 12 L 9.4 18.5"/>',
};
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;
