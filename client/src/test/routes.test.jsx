import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEATURED_PROJECTS } from '../data/projectData.js';
import ArchivePage from '../components/ArchivePage';
import ProjectCasePage from '../components/ProjectCasePage';
import Header from '../components/Header';
import { pageLastModified } from '../data/seo';

vi.mock('../components/SystemDiagram', () => ({ default: ({ project }) => <div>{project.title} architecture</div> }));

let host;
let root;
async function render(element) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(element); });
}
afterEach(async () => {
  if (root) await act(async () => { root.unmount(); });
  host?.remove();
  host = null;
  root = null;
});

describe('project routes', () => {
  it('shows a sourced case study with its architecture, flow, and next project', async () => {
    await render(<ProjectCasePage project={FEATURED_PROJECTS[0]} />);
    expect(host.querySelector('h1').textContent).toBe('Amadeus AI');
    expect(host.textContent).toContain('Permission-gated tools');
    expect(host.textContent).toContain('Sonara');
    expect(host.querySelector('a[href="/systems/sonara"]')).toBeTruthy();
  });
  it('filters the archive by project name and provides a case-study route', async () => {
    await render(<ArchivePage />);
    const input = host.querySelector('#archive-search');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'LunaMatch');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain('LunaMatch');
    expect(host.textContent).toContain('Showing 1 of 25 projects');
    expect(host.textContent).not.toContain('Amadeus AI');
    expect(host.querySelector('a[href="/systems/lunamatch"]')).toBeTruthy();
  });
  it('links a case study to its blog post only when one is set', async () => {
    await render(<ProjectCasePage project={{ ...FEATURED_PROJECTS[0], blogLink: 'https://coffeenme.vercel.app/posts/amadeus' }} />);
    const blog = host.querySelector('a[href="https://coffeenme.vercel.app/posts/amadeus"]');
    expect(blog?.textContent).toContain('Read the blog post');
    expect(blog?.getAttribute('target')).toBe('_blank');
  });
  it('shows no blog link for a project without one', async () => {
    await render(<ProjectCasePage project={{ ...FEATURED_PROJECTS[0], blogLink: null }} />);
    expect(host.textContent).not.toContain('Read the blog post');
  });
  it('puts the blog in the main navigation, opening in a new tab', async () => {
    await render(<Header />);
    const blog = host.querySelector('nav a[href="https://coffeenme.vercel.app/"]');
    expect(blog?.textContent).toContain('Blog');
    expect(blog?.getAttribute('target')).toBe('_blank');
    expect(blog?.getAttribute('rel')).toContain('noopener');
  });
  it('gives no sitemap lastmod for bundled content without edit dates', () => {
    expect(pageLastModified('/')).toBeNull();
    expect(pageLastModified(`/systems/${FEATURED_PROJECTS[0].id}`)).toBeNull();
  });
});

