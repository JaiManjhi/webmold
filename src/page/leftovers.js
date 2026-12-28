// What a page says and shows, to find things of the reference that were left behind in a rebuild. Runs inside the page.
export function contents() {
  const tidy = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), long = s => s.split(' ').length >= 5;
  const pictures = [...document.querySelectorAll('img,video,source,image')].flatMap(e => [e.currentSrc, e.src, e.poster, e.href?.baseVal]).filter(u => typeof u === 'string' && /^http/.test(u)).map(u => u.split(/[?#]/)[0]);
  return { host: location.host, name: document.querySelector('meta[property="og:site_name"]')?.content?.trim() ?? '', text: document.body.innerText, lines: [...new Set(document.body.innerText.split(/[\n.!?]+/).map(tidy).filter(long))], pictures: [...new Set(pictures)] };
}
