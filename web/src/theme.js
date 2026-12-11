// Tema da interface: 'auto' (segue o Windows), 'light' ou 'dark'. Guardado só neste navegador.
const KEY = 'km-theme';

export const getTheme = () => localStorage.getItem(KEY) || 'auto';

export function applyTheme(theme = getTheme()) {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export function setTheme(theme) {
  if (theme === 'auto') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, theme);
  applyTheme(theme);
}
