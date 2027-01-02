// The languages and their flags, drawn here because some computers show flag characters as letters.
const F = {
  it: '<path fill="#fff" d="M0 0h60v40H0z"/><path fill="#009246" d="M0 0h20v40H0z"/><path fill="#ce2b37" d="M40 0h20v40H40z"/>',
  es: '<path fill="#aa151b" d="M0 0h60v40H0z"/><path fill="#f1bf00" d="M0 10h60v20H0z"/>',
  en: '<path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#c8102e" stroke-width="3.5" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="8" d="M30 0v40M0 20h60"/>',
};
const NAME = { it: 'Italiano', es: 'Español', en: 'English' };
export const LANGS = ['en', 'es', 'it']; // the order of the flags
export const first = (l) => LANGS.find((x) => String(l).toLowerCase().startsWith(x)) ?? 'en';
export const flags = (now) => LANGS.map((l) => `<button type="button" data-lang="${l}" lang="${l}" aria-label="${NAME[l]}" title="${NAME[l]}" aria-pressed="${l === now}"><svg viewBox="0 0 60 40" aria-hidden="true">${F[l]}</svg></button>`).join('');
