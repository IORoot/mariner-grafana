import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitepress';

// The path GitHub Pages serves the site from.
const base = '/mariner-grafana/';

// The versions this project runs, shown beside the title on every page.
const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const marinerJs = pkg.dependencies?.['mariner-js'] ?? pkg.devDependencies['mariner-js'];
const versions = `Panel ${pkg.version} · Mariner.js ${marinerJs}`;

export default defineConfig({
  base,
  title: 'Mariner for Grafana',
  description: 'A live map of your infrastructure in a Grafana dashboard',
  srcExclude: ['README.md'],
  cleanUrls: true,
  lastUpdated: true,
  appearance: 'dark',
  head: [
    ['style', {}, '.versions{display:block;width:max-content;padding:0 7px;border:1px solid var(--vp-c-divider);border-radius:999px;font-size:10px;line-height:14px;font-weight:500;color:var(--vp-c-text-2)}'],
    ['link', { rel: 'icon', href: `${base}favicon.svg`, type: 'image/svg+xml' }],
    ['link', { rel: 'icon', href: `${base}favicon-32.png`, type: 'image/png', sizes: '32x32' }],
  ],
  // The practice Grafana only exists while the tutorial runs.
  ignoreDeadLinks: 'localhostLinks',
  themeConfig: {
    siteTitle: `Mariner for Grafana <span class="versions">${versions}</span>`,
    logo: { light: '/logo.svg', dark: '/logo-dark.svg', alt: '' },
    search: { provider: 'local' },
    outline: [2, 3],
    nav: [
      { text: 'Getting started', link: '/getting-started' },
      { text: 'Map syntax', link: 'https://ioroot.github.io/mariner-docs/syntax/' },
    ],
    sidebar: [
      {
        text: 'Start here',
        items: [
          { text: 'Getting started', link: '/getting-started' },
          { text: 'Install', link: '/install' },
        ],
      },
      {
        text: 'Using the panel',
        items: [
          { text: 'Use live data', link: '/live-data' },
          { text: 'Bulk import', link: '/bulk-import' },
          { text: 'Panel options', link: '/options' },
          { text: 'Troubleshooting', link: '/troubleshooting' },
        ],
      },
      { text: 'Changelog', items: [{ text: 'What changed', link: '/changelog' }] },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/IORoot/mariner-grafana' }],
  },
});
