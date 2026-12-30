const icon = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const SPEAKER = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>';

export const ICON = {
  soundOn: icon(`${SPEAKER}<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>`),
  soundOff: icon(`${SPEAKER}<path d="m16 9.5 5 5m0-5-5 5"/>`),
  pause: icon('<path d="M9 6v12M15 6v12"/>'),
  play: icon('<path d="M8 5.5v13l10.5-6.5z"/>'),
  next: icon('<path d="M6 5.5v13l9.5-6.5zM18 5.5v13"/>'),
  back: icon('<path d="M18 5.5v13L8.5 12zM6 5.5v13"/>'),
  close: icon('<path d="m6 6 12 12M18 6 6 18"/>'),
  repeat: icon('<path d="M5 12a7 7 0 1 0 2.3-5.2M5 4.5v4h4"/>'),
  microphone: icon('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  stop: icon('<rect x="7.5" y="7.5" width="9" height="9" rx="1.5"/>'),
  female: icon('<circle cx="12" cy="8.5" r="4.75"/><path d="M12 13.25V21M8.75 17.5h6.5"/>'),
  male: icon('<circle cx="10" cy="14" r="4.75"/><path d="M13.5 10.5 19 5M14.5 5H19v4.5"/>'),
};
