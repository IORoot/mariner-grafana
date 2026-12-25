/** The changelog of the project, read from this repository when the site builds. */
import { readFile } from 'node:fs/promises';
import { createMarkdownRenderer } from 'vitepress';

declare const data: string;
export { data };

export default {
  async load(): Promise<string> {
    const changelog = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
    const start = changelog.search(/^## /m);
    if (start < 0) throw new Error('The changelog has no versions');
    // HTML is off: a line made from a commit message may hold a tag that is only being talked about.
    const markdown = await createMarkdownRenderer(process.cwd(), { html: false });
    return markdown.render(changelog.slice(start));
  },
};
