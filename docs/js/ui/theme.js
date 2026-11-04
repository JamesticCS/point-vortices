const COLOR_TOKENS = ['ink', 'soft', 'rule', 'pos', 'neg', 'ochre', 'stage', 'grid', 'bg', 'panel'];

// Canvas drawing needs concrete colours, but the stylesheet defines them with
// light-dark(), so resolve each token through a probe element.
export function readThemeColors() {
  const probe = document.createElement('span');
  document.body.appendChild(probe);
  const colors = {};
  for (const token of COLOR_TOKENS) {
    probe.style.color = `var(--${token})`;
    colors[token] = getComputedStyle(probe).color;
  }
  probe.remove();
  return colors;
}

export function onThemeChange(callback) {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', callback);
  new MutationObserver(callback).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
