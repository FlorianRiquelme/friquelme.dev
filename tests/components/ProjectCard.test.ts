import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, it, expect } from 'vitest';
import ProjectCard from '../../src/components/content/ProjectCard.astro';

const baseProps = {
  title: 'claudefuel',
  description: 'status bar',
  link: 'https://github.com/FlorianRiquelme/claudefuel',
};

describe('ProjectCard postLink', () => {
  it('renders an internal link to the companion blog post when postLink is provided', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { ...baseProps, postLink: '/blog/designing-for-the-operator/' },
    });

    expect(html).toContain('href="/blog/designing-for-the-operator/"');
    expect(html).toContain('read_post');
  });

  it('omits the post link when postLink is not provided', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, { props: baseProps });

    expect(html).not.toContain('read_post');
    expect(html).not.toContain('/blog/');
  });

  it('links to the post alone when there is no repo link', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { title: 'kingpin', description: 'crime drama', postLink: '/blog/some-post/' },
    });

    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/blog/some-post/"');
    expect(html).toContain('read_post');
    expect(html).not.toContain('view_repo');
  });

  it('keeps the hover treatment on a card with a post link and a repo link', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { ...baseProps, postLink: '/blog/designing-for-the-operator/' },
    });

    expect(html).toContain('hover:-translate-y-1');
  });
});

describe('ProjectCard without links', () => {
  it('renders the status text and no anchor', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: {
        title: 'kingpin',
        description: 'crime drama',
        tags: ['game'],
        status: 'in development',
      },
    });

    expect(html).toContain('in development');
    expect(html).not.toContain('<a');
  });

  it('puts the status in its own element, apart from the description', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { title: 'kingpin', description: 'in development on some engine', status: 'in development' },
    });

    expect(html).toMatch(/<span data-card-status[^>]*>in development<\/span>/);
  });

  it('renders no status element when no status is given', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { title: 'kingpin', description: 'in development on some engine' },
    });

    expect(html).not.toContain('data-card-status');
  });

  it('has no hover treatment, because it leads nowhere', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { title: 'kingpin', description: 'crime drama', status: 'in development' },
    });

    expect(html).not.toContain('hover:');
  });

  it('keeps the hover treatment on a card that links to its repo', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, {
      props: { title: 'screengrab', description: 'screenshots', link: 'https://github.com/FlorianRiquelme/screengrab' },
    });

    expect(html).toContain('hover:-translate-y-1');
  });
});

describe('ProjectCard content', () => {
  it('prefixes the description with a comment marker once', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProjectCard, { props: baseProps });

    expect(html).toContain('// status bar');
    expect(html).not.toContain('// // status bar');
  });

  for (const postLink of [undefined, '/blog/designing-for-the-operator/']) {
    it(`renders version and install command when given (postLink: ${postLink ?? 'none'})`, async () => {
      const container = await AstroContainer.create();
      const html = await container.renderToString(ProjectCard, {
        props: { ...baseProps, postLink, version: 'v1.0.0', install: 'brew install --cask FlorianRiquelme/tap/screengrab' },
      });

      expect(html).toContain('>v1.0.0</span>');
      expect(html).toContain('brew install --cask FlorianRiquelme/tap/screengrab</code>');
    });

    it(`omits version and install command when not given (postLink: ${postLink ?? 'none'})`, async () => {
      const container = await AstroContainer.create();
      const html = await container.renderToString(ProjectCard, { props: { ...baseProps, postLink } });

      expect(html).not.toContain('<code');
      expect(html).not.toContain('v1.0.0');
    });
  }
});
