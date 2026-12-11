// Turns what a developer pastes (a link, embed code, or a whole page) into a game's
// page. The developer panel previews with this and the cloud publishes with it.
const BRIDGE = '<script src="/bridge.js"></script>';      // lets the player pause and mute it
const FILL = 'html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{position:fixed;inset:0;width:100%!important;height:100%!important;border:0}';
const page = (css, body) => `<!DOCTYPE html>\n<html lang="en">\n<head>${BRIDGE}\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<style>${css}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;

export const MAX_CODE = 2_500_000;

// -> { html, external } or { error }
export function gamePage(raw) {
  const code = (raw || '').trim();
  if (!code) return { error: 'Paste the game’s code or link first.' };
  if (code.length > MAX_CODE) return { error: 'That code is too big.' };
  if (/^(https?:)?\/\/\S+$/i.test(code) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(code)) {
    let url;
    try { url = new URL(/^https?:/i.test(code) ? code : `https://${code.replace(/^\/\//, '')}`); } catch { return { error: 'That link doesn’t look right.' }; }
    url.protocol = 'https:';       // (a page on https can't show one that isn't)
    const src = url.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return { html: page(FILL, `<iframe src="${src}" allow="autoplay; fullscreen; gamepad; clipboard-write"></iframe>`), external: true };
  }
  if (!/<[a-z!]/i.test(code)) return { error: 'That doesn’t look like code or a link.' };
  // (a game that only shows another site can't be paused or muted from here)
  const external = /<iframe[^>]+src=["']?(https?:)?\/\//i.test(code) && !/<canvas|UnityLoader|createUnityInstance|RufflePlayer/.test(code);
  if (/^<iframe\b[^>]*>\s*(<\/iframe>)?$/i.test(code)) return { html: page(FILL, code), external };
  for (const tag of [/<head(\s[^>]*)?>/i, /<html(\s[^>]*)?>/i, /<!doctype[^>]*>/i]) {
    if (tag.test(code)) return { html: code.includes('/bridge.js') ? code : code.replace(tag, (m) => m + BRIDGE), external };
  }
  return { html: page('html,body{margin:0;height:100%}', code), external };
}

// its id, in links and folders
export const slugOf = (name) => name.toLowerCase().normalize('NFD').replace(/[̀-ͯ'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
