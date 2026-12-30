// Counts page views on the live site with Vercel Web Analytics. It does nothing on your own computer.
if (location.protocol === 'https:') {
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  document.head.append(Object.assign(document.createElement('script'), { defer: true, src: '/_vercel/insights/script.js' }));
}
