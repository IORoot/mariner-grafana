// VitePress fails on links to missing pages, but not on links to missing headings. This finds those in the built site.
import { readdirSync, readFileSync } from 'node:fs';

const dist = new URL('.vitepress/dist/', import.meta.url);
const base = '/mariner-grafana/';
const pages = new Map(
  readdirSync(dist)
    .filter((file) => file.endsWith('.html'))
    .map((file) => [file.replace(/(index)?\.html$/, ''), readFileSync(new URL(file, dist), 'utf8')])
);

const missing = [];
for (const [page, html] of pages) {
  for (const [, href] of html.matchAll(/href="([^"]*#[^"]+)"/g)) {
    if (!href.startsWith(base) && !href.startsWith('#')) {
      continue;
    }
    const [path, id] = href.split('#');
    const target = pages.get(path ? path.slice(base.length) : page);
    if (!target?.includes(`id="${decodeURIComponent(id)}"`)) {
      missing.push(`${page || 'index'}: ${href}`);
    }
  }
}

if (missing.length > 0) {
  console.error(`Links to missing headings:\n${missing.join('\n')}`);
  process.exit(1);
}
console.log(`Every heading link in ${pages.size} pages resolves.`);
