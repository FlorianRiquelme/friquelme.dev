import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { Window } from 'happy-dom';

const ROOT = resolve(fileURLToPath(import.meta.url), '../../..');
const DIST = resolve(ROOT, 'dist');

const PROJECTS = ['screengrab', 'kingpin'];

const RETIRED_PROJECTS = [
  'nachtschicht',
  'cmux-workspace-tools',
  'claudefuel',
  'ddev-claude',
  'openrouter-zdr',
  'jev-kit',
];

function textFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return textFiles(path);
    return ['.html', '.txt', '.xml', '.json'].includes(extname(path)) ? [path] : [];
  });
}

describe('astro build output', () => {
  describe('trailing slash', () => {
    it('emits dist/blog/index.html', () => {
      expect(existsSync(resolve(DIST, 'blog/index.html'))).toBe(true);
    });

    it('every <loc> in the sitemap ends with a trailing slash', () => {
      const xml = readFileSync(resolve(DIST, 'sitemap-0.xml'), 'utf-8');
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
        (m) => m[1],
      );
      expect(locs.length).toBeGreaterThan(0);
      const offenders = locs.filter((url) => !url.endsWith('/'));
      expect(offenders).toEqual([]);
    });

    it('sitemap entries for blog posts include <lastmod>', () => {
      const xml = readFileSync(resolve(DIST, 'sitemap-0.xml'), 'utf-8');
      const blogEntries = [...xml.matchAll(/<url>[\s\S]*?<\/url>/g)]
        .map((m) => m[0])
        .filter((entry) => /<loc>https:\/\/[^<]+\/blog\/[a-z0-9-]+\/<\/loc>/.test(entry));
      expect(blogEntries.length).toBeGreaterThan(0);
      const missingLastmod = blogEntries.filter((e) => !e.includes('<lastmod>'));
      expect(missingLastmod).toEqual([]);
    });

    it.each([
      ['index.html', '/'],
      ['blog/index.html', '/blog/'],
      ['blog/seo-for-astro-sites/index.html', '/blog/<slug>/'],
    ])(
      'every internal <a href> in dist/%s ends with a trailing slash',
      (file) => {
        const html = readFileSync(resolve(DIST, file), 'utf-8');
        const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(
          (m) => m[1],
        );

        const internalPageLinks = hrefs.filter((href) => {
          if (!href.startsWith('/')) return false;
          if (href.startsWith('//')) return false;
          if (href.startsWith('/#')) return false;
          if (href.includes('#')) return false;
          if (href.includes('?')) return false;
          const last = href.split('/').at(-1) ?? '';
          if (last.includes('.')) return false;
          return true;
        });

        const offenders = internalPageLinks.filter(
          (href) => !href.endsWith('/'),
        );
        expect(offenders).toEqual([]);
      },
    );
  });

  describe('homepage internal links', () => {
    it('links to /blog/screengrab-1-0/ from the homepage', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      expect(html).toContain('href="/blog/screengrab-1-0/"');
    });
  });

  describe('homepage H1 brand voice', () => {
    it('keeps the brand-voice H1 (SEO carried by title tag + Person schema, not the H1)', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
      expect(h1Match).not.toBeNull();
      expect(h1Match![1].trim()).toBe('i build software, and the tools i build it with.');
    });
  });

  describe('retired positioning', () => {
    it('no shipped text file mentions the old employer or the old thesis, except the redirect page', () => {
      const redirect = resolve(DIST, 'blog/brownfield-ai/index.html');
      const files = textFiles(DIST);
      expect(files.length).toBeGreaterThan(0);
      const offenders = files
        .filter((file) => file !== redirect)
        .filter((file) => /digital.masters|brownfield/i.test(readFileSync(file, 'utf-8')));
      expect(offenders).toEqual([]);
    });

    it('redirects /blog/brownfield-ai/ to /blog/', () => {
      const html = readFileSync(resolve(DIST, 'blog/brownfield-ai/index.html'), 'utf-8');
      expect(html).toContain('http-equiv="refresh" content="0;url=/blog/"');
      expect(html).toContain('<link rel="canonical" href="https://friquelme.dev/blog/">');
    });

    it('keeps the redirect out of the sitemap', () => {
      const xml = readFileSync(resolve(DIST, 'sitemap-0.xml'), 'utf-8');
      expect(xml).not.toContain('brownfield-ai');
    });
  });

  describe('llms.txt', () => {
    it('names the employer and lists the projects', () => {
      const text = readFileSync(resolve(DIST, 'llms.txt'), 'utf-8');
      expect(text).toContain('SVO Netz GmbH');
      expect(text).toContain('- [screengrab](https://github.com/FlorianRiquelme/screengrab): ');
      expect(text).toContain('- kingpin: ');
    });
  });

  describe('homepage JSON-LD', () => {
    const graph = (): Array<Record<string, unknown>> => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(match).not.toBeNull();
      return JSON.parse(match![1])['@graph'];
    };

    it('has exactly one SoftwareSourceCode node and one VideoGame node for Kingpin, and no cashmunk', () => {
      const code = graph().filter((node) => node['@type'] === 'SoftwareSourceCode');
      expect(code).toHaveLength(1);
      expect(code[0].name).toBe('screengrab');
      const games = graph().filter((node) => node['@type'] === 'VideoGame');
      expect(games).toHaveLength(1);
      expect(games[0].name).toBe('Kingpin');
      expect(JSON.stringify(graph())).not.toMatch(/cashmunk/i);
    });

    it('lists SVO Netz GmbH as the employer in Celle', () => {
      const person = graph().find((node) => node['@type'] === 'Person')!;
      expect(person.jobTitle).toBe('Senior Software Engineer');
      expect(person.worksFor).toMatchObject({ name: 'SVO Netz GmbH', parentOrganization: { name: 'SVO-Gruppe' } });
      expect(person.address).toMatchObject({ addressLocality: 'Celle' });
    });
  });

  describe('homepage projects', () => {
    it('features screengrab with its version and install command', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const projects = html.slice(html.indexOf('id="projects"'), html.indexOf('id="contact"'));
      expect(projects).toContain('v1.0.0');
      expect(projects).toContain('brew install --cask FlorianRiquelme/tap/screengrab');
    });

    it('captions the section with the two things on it and shows no repo counter', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const projects = html.slice(html.indexOf('id="projects"'), html.indexOf('id="contact"'));
      // Astro escapes the apostrophe in "i'm".
      expect(projects.replace(/&#39;|&#x27;/g, "'")).toContain("// one tool i use every day, one game i'm building");
      expect(projects).not.toMatch(/\d+\s+repos\b/);
    });

    it('describes kingpin as building a crime empire, and never as a game "for adults"', () => {
      const description = 'a single-player, first-person crime drama. you check in at a motel with $120 and build a crime empire from there. in development on unreal engine 5.9, built with a fleet of coding agents.';
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const projects = html.slice(html.indexOf('id="projects"'), html.indexOf('id="contact"'));
      expect(projects).toContain(`// ${description}`);
      expect(readFileSync(resolve(DIST, 'llms.txt'), 'utf-8')).toContain(`- kingpin: ${description}`);
      // The same text feeds the card, the JSON-LD VideoGame node and llms.txt.
      expect(html).not.toMatch(/for adults/i);
      expect(readFileSync(resolve(DIST, 'llms.txt'), 'utf-8')).not.toMatch(/for adults/i);
    });

    it('marks kingpin as in development in the card status, and gives no other card a status', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const projects = html.slice(html.indexOf('id="projects"'), html.indexOf('id="contact"'));
      const statuses = [...projects.matchAll(/<span data-card-status[^>]*>([^<]*)<\/span>/g)].map((match) => match[1].trim());
      expect(statuses).toEqual(['in development']);
    });

    it('keeps the hover treatment on the screengrab card and gives none to the kingpin card', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const projects = html.slice(html.indexOf('id="projects"'), html.indexOf('id="contact"'));
      const cards = projects.split('<h3').slice(0, 2).map((before) => before.slice(before.lastIndexOf('class="group ')));
      expect(cards).toHaveLength(2);
      expect(cards[0]).toContain('hover:-translate-y-1');
      expect(cards[1]).not.toContain('hover:');
    });

    it('shows screengrab and kingpin while omitting retired tools from the homepage and the llms.txt project list', () => {
      const html = readFileSync(resolve(DIST, 'index.html'), 'utf-8');
      const llms = readFileSync(resolve(DIST, 'llms.txt'), 'utf-8');
      const llmsProjects = llms.slice(llms.indexOf('## Projects'), llms.indexOf('## Blog posts'));
      for (const name of PROJECTS) {
        expect(html).toContain(name);
        expect(llmsProjects).toContain(name);
      }
      for (const name of RETIRED_PROJECTS) {
        expect(html).not.toContain(name);
        expect(llmsProjects).not.toContain(name);
      }
      expect(llmsProjects).toContain('- [screengrab](https://github.com/FlorianRiquelme/screengrab): ');
      expect(llmsProjects).toContain('- kingpin: ');
      expect(llmsProjects).not.toContain('- [kingpin]');
    });
  });

  describe('screengrab post', () => {
    it('embeds the demo as a self-hosted video', () => {
      const html = readFileSync(resolve(DIST, 'blog/screengrab-1-0/index.html'), 'utf-8');
      const video = html.match(/<video\b([^>]*)>([\s\S]*?)<\/video>/);
      expect(video).not.toBeNull();
      for (const attribute of ['autoplay', 'muted', 'loop', 'playsinline', 'controls']) {
        expect(video![1]).toMatch(new RegExp(`\\b${attribute}\\b`));
      }
      const sources = [...video![2].matchAll(/<source src="([^"]+)" type="([^"]+)"/g)].map(([, src, type]) => ({ src, type }));
      expect(sources.map(({ type }) => type)).toEqual(['video/webm', 'video/mp4']);
      for (const { src, type } of sources) {
        expect(src).toMatch(new RegExp(`^/_astro/screengrab-demo\\.[^/]+\\.${type.split('/')[1]}$`));
        expect(existsSync(resolve(DIST, src.slice(1)))).toBe(true);
      }
      expect(html).not.toContain('raw.githubusercontent.com');
    });
  });

  describe('scrolling screenshot post', () => {
    const html = () => readFileSync(resolve(DIST, 'blog/scrolling-screenshot-mac/index.html'), 'utf-8');

    it('is published with the title the search asks for', () => {
      expect(html()).toContain('<title>how to take a scrolling screenshot on a mac · friquelme.dev</title>');
    });

    it('shows the capture in progress as a self-hosted picture with alt text', () => {
      const picture = html().match(/<picture>[\s\S]*?<img\b([^>]*)>[\s\S]*?<\/picture>/);
      expect(picture).not.toBeNull();
      expect(picture![1]).toMatch(/\balt="screengrab scrolling capture in progress\./);
      const src = picture![1].match(/\bsrc="([^"]+)"/)![1];
      expect(src).toMatch(/^\/_astro\/screengrab-scroll-capture\.[^/]+\.png$/);
      expect(existsSync(resolve(DIST, src.slice(1)))).toBe(true);
    });

    it('gives the shortcut, the install line and a link back to the launch post', () => {
      const page = html();
      expect(page).toContain('<strong>Cmd+Shift+8</strong>');
      expect(page).toContain('brew install --cask FlorianRiquelme/tap/screengrab');
      // The related-posts card and post navigation link there too, so match the body's own anchor.
      expect(page).toContain('<a href="/blog/screengrab-1-0/">screengrab: screenshot to agent in three keystrokes</a>');
    });
  });

  describe('pasting screenshots on a Mac', () => {
    it('renders the built-in shortcuts before introducing screengrab and links to its source and related posts', async () => {
      const window = new Window();
      try {
        const document = window.document;
        document.body.innerHTML = readFileSync(
          resolve(DIST, 'blog/paste-screenshot-claude-code-mac/index.html'), 'utf-8',
        );

        expect(document.querySelector('h1')?.textContent?.trim()).toBe(
          'how to paste a screenshot into Claude Code and Codex on a Mac',
        );
        const callout = document.querySelector('article > div.border-green-primary\\/20:first-child');
        expect(Array.from(callout?.querySelectorAll('strong') ?? [], key => key.textContent))
          .toEqual(['Ctrl+Shift+Cmd+4', 'Ctrl+V']);
        expect(callout?.querySelector('a')).toBeNull();
        expect(callout?.textContent?.trim().replace(/^>\s*/, '')).toMatch(
          /^To paste a screenshot into Claude Code on a Mac, press Ctrl\+Shift\+Cmd\+4,/,
        );
        expect(document.querySelector('main time')?.getAttribute('datetime')).toBe('2027-01-01T00:00:00.000Z');

        expect(Array.from(document.querySelectorAll('article pre code'), code => code.textContent.trim()))
          .toEqual([
            'codex "Find the CSS that sets the gap below the Save button." --image "$HOME/Desktop/dialog.png"',
            'brew install --cask FlorianRiquelme/tap/screengrab',
          ]);
        const copyPath = document.querySelector('article ol li:nth-child(2)');
        expect(Array.from(copyPath?.querySelectorAll('strong') ?? [], key => key.textContent))
          .toEqual(['Cmd+C', 'Copy Path']);
        expect(copyPath?.querySelector('code')?.textContent).toBe('~/Library/Caches/Screengrab/');
        const repeatCapture = document.querySelector('article p a[href$="#the-core-loop"]')?.parentElement;
        expect(repeatCapture?.querySelector('strong')?.textContent).toBe('Cmd+Shift+1');
        expect(repeatCapture?.textContent).toMatch(/cleans up copied screenshots older than seven days\./);
        expect(document.querySelector('article a[href="https://github.com/FlorianRiquelme/screengrab"]')?.textContent)
          .toBe('screengrab repository');
        expect(document.querySelector('article a[href="/blog/screengrab-1-0/"]')?.textContent)
          .toBe('launch post');
        expect(document.querySelector('article a[href="/blog/scrolling-screenshot-mac/"]')?.textContent)
          .toBe('how to take a scrolling screenshot on a Mac');
      } finally {
        await window.happyDOM.abort();
      }
    });
  });

  describe('MDX rendering', () => {
    it('preserves reading time, heading links, code highlighting, and Astro components', async () => {
      const window = new Window();
      try {
        const document = window.document;
        document.body.innerHTML = readFileSync(
          resolve(DIST, 'blog/seo-for-astro-sites/index.html'), 'utf-8',
        );

        expect(document.body.textContent).toMatch(/\b[1-9]\d* min read\b/);
        const heading = document.querySelector('h2#the-goal');
        expect(heading).not.toBeNull();
        const anchor = heading?.querySelector('a.heading-anchor');
        expect(anchor?.getAttribute('href')).toBe('#the-goal');
        expect(anchor?.getAttribute('aria-hidden')).toBe('true');
        expect(anchor?.getAttribute('tabindex')).toBe('-1');
        expect(document.querySelector('pre.astro-code code span[style]')).not.toBeNull();
        const callout = document.querySelector('div.border-green-primary\\/20');
        expect(callout?.textContent).toContain('tldr:');
        expect(callout?.querySelector('strong')?.textContent).toBe('tldr:');
      } finally {
        await window.happyDOM.abort();
      }
    });
  });

  describe('og images', () => {
    it('emits dist/og/index.png for the homepage', () => {
      expect(existsSync(resolve(DIST, 'og/index.png'))).toBe(true);
    });

    it('homepage og:image is 1200×630 PNG', async () => {
      const meta = await sharp(resolve(DIST, 'og/index.png')).metadata();
      expect(meta.format).toBe('png');
      expect(meta.width).toBe(1200);
      expect(meta.height).toBe(630);
    });
  });
});
