import React, { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import usePointerMotion from '../hooks/usePointerMotion';
import useScrollMotion from '../hooks/useScrollMotion';
import filterTransition from '../hooks/filterTransition';
import Engineering from '../components/Engineering';
import useSwipe from '../hooks/useSwipe';
import Projects from '../components/Projects';
import { figuresFor, liveLinkFor } from '../data/contentShape';
import ArchivePage from '../components/ArchivePage';
import Experience from '../components/Experience';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Skills from '../components/Skills';
import { projectsUsing } from '../data/skillEvidence';
import Contact from '../components/Contact';
import ProjectCasePage from '../components/ProjectCasePage';
import SystemDiagram from '../components/SystemDiagram';
import { ContentContext } from '../hooks/usePortfolio';
import { DIAGRAM_TYPES } from '../data/contentShape';
import { CONTENT, FEATURED_PROJECTS } from './fixture';

vi.mock('../services/api', () => ({ sendContact: vi.fn(), warmUp: vi.fn() }));

let host;
let root;
let observers;
const setReducedMotion = matches => vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {}, removeEventListener() {} }));
const SCREEN = { url: '/images/screens/sonara.webp', alt: 'Reading view', caption: '' };
const withScreen = id => ({ ...CONTENT, featured: FEATURED_PROJECTS.map(project => (project.id === id ? { ...project, screen: SCREEN } : project)) });
const render = element => act(async () => { root.render(element); });

beforeEach(() => {
  observers = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback; this.targets = new Set(); observers.push(this); }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); }
  });
  setReducedMotion(false);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  delete document.startViewTransition;
  vi.unstubAllGlobals();
});

function Pad() {
  const ref = useRef(null);
  usePointerMotion(ref);
  return <div ref={ref} />;
}
const movePointer = pointerType => {
  const pad = host.firstChild;
  pad.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  const event = new Event('pointermove');
  Object.assign(event, { pointerType, clientX: 90, clientY: 20 });
  pad.dispatchEvent(event);
  return pad;
};

describe('pointer motion', () => {
  it('follows a mouse and lets go when it leaves', async () => {
    await render(<Pad />);
    const pad = movePointer('mouse');
    expect(pad.hasAttribute('data-pointer')).toBe(true);
    pad.dispatchEvent(new Event('pointerleave'));
    expect(pad.hasAttribute('data-pointer')).toBe(false);
  });
  it('ignores touch', async () => {
    await render(<Pad />);
    expect(movePointer('touch').hasAttribute('data-pointer')).toBe(false);
  });
  it('ignores the mouse with reduced motion', async () => {
    setReducedMotion(true);
    await render(<Pad />);
    expect(movePointer('mouse').hasAttribute('data-pointer')).toBe(false);
  });
});

describe('scroll motion', () => {
  function Page() {
    const ref = useScrollMotion();
    return <main ref={ref}><ul data-motion="stagger" /></main>;
  }
  const below = () => vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 99999 });
  afterEach(() => vi.restoreAllMocks());
  it('hides content below the fold only until it is reached', async () => {
    below();
    await render(<Page />);
    const list = host.querySelector('ul');
    expect(list.dataset.motionState).toBe('waiting');
    observers.find(observer => observer.targets.has(list)).callback([{ target: list, isIntersecting: true }]);
    expect(list.dataset.motionState).toBe('entered');
  });
  it('never hides content with reduced motion', async () => {
    below();
    setReducedMotion(true);
    await render(<Page />);
    expect(host.querySelector('ul').dataset.motionState).toBe('complete');
  });
});

describe('archive filter transition', () => {
  it('updates directly without browser support', () => {
    const update = vi.fn();
    filterTransition(update);
    expect(update).toHaveBeenCalledOnce();
  });
  it('keeps the filtering state until the latest transition finishes', async () => {
    const finish = [];
    document.startViewTransition = callback => {
      callback();
      return { ready: Promise.resolve(), finished: new Promise(resolve => finish.push(resolve)) };
    };
    filterTransition(() => {});
    filterTransition(() => {});
    finish[0](); await Promise.resolve(); await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-filtering')).toBe(true);
    finish[1](); await Promise.resolve(); await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-filtering')).toBe(false);
  });
});

describe('animated content', () => {
  it('takes the introduction and habits from the CMS and hides what is empty', async () => {
    const show = (content, element) => render(<ContentContext.Provider value={{ ...CONTENT, ...content }}>{element}</ContentContext.Provider>);
    await show({ intro: { ...CONTENT.intro, hero: 'A new introduction', focus: ['Robotics'] } }, <Hero />);
    expect(host.textContent).toContain('A new introduction');
    expect(host.textContent).toContain('FocusRobotics');
    const empty = { intro: { hero: '', focus: [], workSubtitle: '', workStatement: '' }, habits: [] };
    await show(empty, <Hero />);
    expect(host.textContent).not.toContain('Focus');
    await show(empty, <><Header /><Engineering /></>);
    expect(host.querySelector('#about')).toBeNull();
    expect(host.querySelector('a[href="/#about"]')).toBeNull();
    await show({ habits: [{ title: 'Test early', detail: 'Before it is big.' }] }, <><Header /><Engineering /></>);
    expect(host.querySelector('#about').textContent).toContain('Test earlyBefore it is big.');
    expect(host.querySelector('a[href="/#about"]')).toBeTruthy();
  });
  it('keeps the statement readable as one sentence', async () => {
    await render(<Engineering />);
    expect(host.textContent).toContain('From a model in a notebook to software someone can use.');
  });
  it('returns from a case study to its project, and names titles for the page transition', async () => {
    const [project, next] = FEATURED_PROJECTS;
    await render(<ProjectCasePage project={project} />);
    expect(host.querySelector(`a[href="/#${project.id}"]`)).toBeTruthy();
    expect(host.querySelector('h1').style.getPropertyValue('--vt')).toBe(`project-${project.id}`);
    expect(host.querySelector('a > strong').style.getPropertyValue('--vt')).toBe(`project-${next.id}`);
  });
  it('copies the email address, and says so when it cannot', async () => {
    const writeText = vi.fn().mockResolvedValueOnce().mockRejectedValueOnce(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await render(<Contact />);
    const button = [...host.querySelectorAll('button')].find(item => item.textContent === 'Copy email');
    await act(async () => { button.click(); });
    expect(button.textContent).toBe('Copied');
    await act(async () => { button.click(); });
    expect(button.textContent).toContain('Select the address');
  });
});

describe('home projects', () => {
  const layOut = () => {
    const rail = host.querySelector('[data-rail]');
    [...rail.children].forEach((panel, index) => Object.defineProperty(panel, 'offsetLeft', { value: 40 + index * 1000 }));
    return rail;
  };
  const press = (target, key) => act(async () => { target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
  const shown = () => host.querySelector('article[data-current]').id;

  it('lists every project in one row, in the CMS order', async () => {
    await render(<Projects />);
    const ids = [...host.querySelectorAll('[data-rail] > article')].map(item => item.id);
    expect(ids).toEqual(FEATURED_PROJECTS.map(project => project.id));
    for (const id of ids) {
      expect(host.querySelector(`#${id} a[href="/systems/${id}"]`)).toBeTruthy();
      expect(host.querySelector(`nav a[href="#${id}"]`)).toBeTruthy();
    }
  });
  it('leads each project with a key note from the CMS and nothing else', async () => {
    await render(<Projects />);
    expect(host.querySelector('#fake-review-system').textContent).toContain('94.75% recorded test accuracy0.945 recorded macro-F1 / 1,142 held-out reviews');
    for (const project of FEATURED_PROJECTS) expect(host.querySelector(`#${project.id}`).textContent, project.id).toContain(project.notes[0]);
  });
  it('draws every kind of diagram from the stored steps only', async () => {
    const project = { title: 'Test', flow: ['Alpha', 'Beta', 'Gamma'], detail: '' };
    for (const visual of DIAGRAM_TYPES) {
      await render(<SystemDiagram project={{ ...project, visual }} />);
      expect(host.textContent.replace(/[\d↓↕]/g, ''), visual).toBe('AlphaBetaGamma');
      expect(host.querySelector('img'), visual).toBeNull();
    }
  });
  it('shows the figures chosen in the CMS, and never an empty screenshot', () => {
    const screen = { url: '/a.webp', alt: '', caption: '' };
    expect(figuresFor({ flow: ['a'], screen, figures: 'screen' })).toEqual(['screen', 'diagram']);
    expect(figuresFor({ flow: ['a'], screen, figures: 'diagram' })).toEqual(['diagram', 'screen']);
    expect(figuresFor({ flow: ['a'], screen, figures: 'screen-only' })).toEqual(['screen']);
    expect(figuresFor({ flow: ['a'], screen, figures: 'diagram-only' })).toEqual(['diagram']);
    expect(figuresFor({ flow: ['a'], screen: null, figures: 'screen-only' })).toEqual(['diagram']);
    expect(figuresFor({ flow: [], screen: null, figures: 'diagram-only' })).toEqual([]);
  });
  it('shows a role and only the chosen figure on the case study', async () => {
    const project = { ...FEATURED_PROJECTS.find(item => item.id === 'sonara'), role: 'Team of 4: I built the reader', figures: 'screen-only', screen: SCREEN };
    await render(<ProjectCasePage project={project} />);
    expect(host.textContent).toContain('My roleTeam of 4: I built the reader');
    expect(host.querySelector('#architecture button')).toBeNull();
    expect(host.querySelector('figure img')).toBeTruthy();
    await render(<ProjectCasePage project={{ ...project, role: '', figures: 'diagram-only' }} />);
    expect(host.textContent).not.toContain('My role');
    expect(host.querySelector('figure img')).toBeNull();
    expect(host.querySelector('[data-visual]')).toBeTruthy();
  });
  it('switches between the real screen and the diagram', async () => {
    await render(<ContentContext.Provider value={withScreen('sonara')}><Projects /></ContentContext.Provider>);
    const panel = host.querySelector('#sonara');
    expect(panel.querySelector('img').getAttribute('src')).toBe('/images/screens/sonara.webp');
    await act(async () => { [...panel.querySelectorAll('button')].find(button => button.textContent === 'Diagram').click(); });
    expect(panel.querySelector('[data-visual="reader"]')).toBeTruthy();
    expect(panel.querySelector('img')).toBeNull();
    expect(host.querySelector('#ledger [aria-pressed]')).toBeNull();
  });
  it('moves with the buttons, names and arrow keys, and stops at both ends', async () => {
    setReducedMotion(true);
    await render(<Projects />);
    const rail = layOut();
    const [previous, next] = ['Previous', 'Next'].map(name => host.querySelector(`[aria-label="${name} system"]`));
    expect(previous.getAttribute('aria-disabled')).toBe('true');
    await act(async () => { next.click(); });
    expect([shown(), rail.scrollLeft]).toEqual(['sonara', 1000]);
    await act(async () => { host.querySelector('nav a[href="#ledger"]').click(); });
    expect(shown()).toBe('ledger');
    expect(host.querySelector('nav [aria-current] strong').textContent).toBe('Ledger');
    await press(rail, 'End');
    expect(next.getAttribute('aria-disabled')).toBe('true');
    await press(rail, 'ArrowRight');
    expect(rail.scrollLeft).toBe((FEATURED_PROJECTS.length - 1) * 1000);
    await press(rail, 'Home');
    await press(rail, 'ArrowLeft');
    expect(rail.scrollLeft).toBe(0);
  });
  it('moves one project per sideways swipe and leaves vertical scrolling alone', async () => {
    setReducedMotion(true);
    await render(<Projects />);
    const rail = layOut();
    const wheel = (deltaX, deltaY) => { const event = Object.assign(new Event('wheel', { cancelable: true }), { deltaX, deltaY, deltaMode: 0 }); rail.dispatchEvent(event); return event.defaultPrevented; };
    await act(async () => { for (let i = 0; i < 30; i++) wheel(18, 1); });
    expect(shown()).toBe('sonara');
    expect(wheel(2, 90)).toBe(false);
    expect(shown()).toBe('sonara');
  });
  it('returns to the open project when going back', async () => {
    window.history.replaceState({ project: 'cognate' }, '');
    const offsets = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function () { return this.matches('article') ? [...this.parentElement.children].indexOf(this) * 1000 : 0; });
    await render(<Projects />);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 60)); });
    expect(shown()).toBe('cognate');
    offsets.mockRestore();
    window.history.replaceState(null, '');
  });
  it('follows the row when it is scrolled by hand', async () => {
    await render(<Projects />);
    const rail = layOut();
    rail.scrollLeft = 2080;
    rail.dispatchEvent(new Event('scroll'));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 60)); });
    expect(shown()).toBe(FEATURED_PROJECTS[2].id);
    expect(host.textContent).toContain(`3 / ${FEATURED_PROJECTS.length}`);
  });
});

describe('shorter home sections', () => {
  it('opens and closes the full certificate list', async () => {
    await render(<Experience />);
    const button = host.querySelector('button');
    const list = host.querySelector('#certificate-list');
    expect(list.children.length).toBe(18);
    expect([list.dataset.list, button.textContent]).toEqual(['first', 'Show all 18']);
    await act(async () => { button.click(); });
    expect([list.dataset.list, button.getAttribute('aria-expanded'), button.textContent]).toEqual(['all', 'true', 'Show fewer']);
    await act(async () => { button.click(); });
    expect(list.dataset.list).toBe('first');
  });
  it('marks the projects being worked on in the index and names what is being learned', async () => {
    await render(<Projects />);
    const status = id => host.querySelector(`nav a[href="#${id}"] > span:last-child`);
    expect(status('sonara').textContent).toBe('Released, working on now');
    expect(status('indus').textContent).toBe('Evaluated');
    expect(host.querySelector('#building').textContent).toContain('Learning nowPyTorch / Transformers');
  });
  it('keeps the profile facts in the hero', async () => {
    await render(<Hero />);
    for (const fact of ['B.Tech AI', 'JNEC, MGM University', 'Chh. Sambhajinagar, India', 'June 2024 – present', 'IBM Generative AI Engineering']) expect(host.textContent).toContain(fact);
  });
});

describe('case study page', () => {
  const study = id => FEATURED_PROJECTS.find(project => project.id === id);
  const IMAGE = { url: '/images/a.webp', kind: 'screenshot', alt: 'The library', caption: 'Four documents.', place: 'wide' };
  const full = {
    ...study('sonara'), statement: 'It reads to you.', accent: 'amber', overview: 'First.\r\n\r\nSecond.',
    features: [{ text: 'Read-along', state: 'built' }, { text: 'Windows', state: 'progress' }],
    results: [{ value: '2.3×', label: 'faster', method: 'On two CPUs.' }, { value: '9', label: 'formats', method: '' }],
    challenges: [{ problem: 'No sound', tried: 'A custom address', fix: 'A local server' }, { problem: 'Loudness', tried: '', fix: 'Match by ear' }],
    lessons: ['Test small.'], future: [{ text: 'Listening study', state: 'planned' }, { text: 'Emphasis', state: 'research' }],
    flowDetails: [{ step: 'Document', text: 'You import a file.' }, { step: 'Narration plan', text: 'Plans the words.' }],
    gallery: [IMAGE, { ...IMAGE, url: '/images/b.webp', kind: 'concept', alt: 'An idea', caption: '', place: 'before' }], code: { text: 'let x = 1;', caption: 'Example' },
  };
  const titles = () => [...host.querySelectorAll('section h2')].map(item => item.textContent);

  it('tells the whole story in order, and says how far along everything is', async () => {
    await render(<ProjectCasePage project={full} />);
    expect(titles()).toEqual(['Overview', 'The problem', 'The approach', 'System architecture', 'Implementation', 'Challenges & solutions', 'Results & evaluation', 'What I learned', 'Future direction']);
    expect([...host.querySelectorAll('nav[aria-label="Case study sections"] a')].map(item => item.textContent)).toEqual(titles());
    expect(host.querySelector('header').textContent).toContain('It reads to you.');
    expect(host.querySelectorAll('#overview p')).toHaveLength(2);
    expect(host.querySelector('#implementation').textContent).toContain('Read-along BuiltWindows In progress');
    expect(host.querySelector('#future').textContent).toContain('Listening study PlannedEmphasis Research idea');
    expect(host.querySelector('#challenges').textContent.match(/What failed first/g)).toHaveLength(1);
    expect(host.querySelector('article').dataset.accent).toBe('amber');
  });
  it('marks a result as measured only when it says how', async () => {
    await render(<ProjectCasePage project={full} />);
    const [measured, plain] = host.querySelectorAll('#results li');
    expect(measured.textContent).toBe('2.3× fasterMeasured On two CPUs.');
    expect(plain.textContent).not.toContain('Measured');
  });
  it('shows only what is stored when the new fields are empty', async () => {
    const project = study('indus');
    await render(<ProjectCasePage project={project} />);
    for (const text of [project.problem, 'StatusEvaluated', '85.29%', '0.894', '2,000', project.subtitle]) expect(host.textContent).toContain(text);
    expect(host.querySelector('#results').textContent).not.toContain('Measured');
    for (const id of ['challenges', 'future']) expect(host.querySelector(`#${id}`), id).toBeNull();
    expect(titles()).toContain('Limits & status');
    expect(host.querySelector('dialog')).toBeNull();
    await render(<ProjectCasePage project={{ ...project, notes: [], built: '', caseStudy: {} }} />);
    expect(titles()).toEqual(['The problem', 'System architecture']);
  });
  it('explains one step of the architecture at a time, and keeps the rest in the page', async () => {
    await render(<ProjectCasePage project={full} />);
    const buttons = [...host.querySelectorAll('#architecture button')];
    expect(buttons).toHaveLength(full.flow.length);
    await act(async () => { buttons[2].click(); });
    expect(buttons.map(button => button.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true', 'false', 'false', 'false']);
    const open = host.querySelector('#architecture [data-open]');
    expect(open.textContent).toBe('Narration planPlans the words.Receives fromExtraction / OCRPasses toPiper / Kokoro');
    expect(host.querySelector('#architecture').textContent).toContain('You import a file.');
  });
  it('follows the figure choice from the CMS', async () => {
    const lead = () => host.querySelector('header + div');
    await render(<ProjectCasePage project={{ ...full, screen: SCREEN }} />);
    expect(lead().querySelector('img').getAttribute('src')).toBe(SCREEN.url);
    expect(lead().textContent).toContain('Screenshot');
    await render(<ProjectCasePage project={{ ...full, screen: SCREEN, figures: 'diagram' }} />);
    expect(lead().querySelector('[data-visual="reader"]')).toBeTruthy();
    expect(host.querySelector('#implementation img').getAttribute('src')).toBe(SCREEN.url);
    await render(<ProjectCasePage project={{ ...full, screen: SCREEN, figures: 'screen-only' }} />);
    expect(host.querySelector('#architecture button')).toBeNull();
    expect(host.querySelectorAll('#architecture ol li')).toHaveLength(full.flow.length);
  });
  it('labels every picture and enlarges it, moving between pictures and closing again', async () => {
    await render(<ProjectCasePage project={full} />);
    const dialog = host.querySelector('dialog');
    const press = name => act(async () => { [...dialog.querySelectorAll('button')].find(button => button.textContent === name).click(); });
    expect([...host.querySelectorAll('#implementation figcaption b')].map(item => item.textContent)).toEqual(['Screenshot', 'Before / Concept']);
    await act(async () => { host.querySelector('#implementation a').click(); });
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('img').getAttribute('src')).toBe('/images/a.webp');
    await press('Next');
    expect(dialog.textContent).toContain('2 of 2');
    expect(dialog.querySelector('img').getAttribute('src')).toBe('/images/b.webp');
    await press('Next');
    expect(dialog.textContent).toContain('1 of 2');
    await press('Close');
    expect(dialog.open).toBe(false);
    expect(dialog.querySelector('img')).toBeNull();
  });
});

describe('live links', () => {
  it('says when a demo needs an account and hides one that is down', async () => {
    expect(liveLinkFor({ liveLink: 'https://a.test', liveAccess: 'open' }).label).toBe('Demo');
    expect(liveLinkFor({ liveLink: null, liveAccess: 'open' })).toBeNull();
    await render(<Projects />);
    expect(host.querySelector('#ledger').textContent).toContain('Demo (sign-in needed)');
    expect(host.querySelector('#neurox').textContent).not.toContain('Demo');
    expect(host.querySelector('#climax').textContent).not.toContain('sign-in needed');
    await render(<ArchivePage />);
    expect(host.querySelector('a[href*="neuroxcare"]')).toBeNull();
    expect(host.querySelector('a[href*="ledger-beta"]').textContent).toContain('Site (sign-in needed)');
  });
});

describe('skills and their projects', () => {
  const press = name => act(async () => { [...host.querySelectorAll('button')].find(button => button.textContent === name).click(); });
  const used = () => [...host.querySelectorAll('[data-used]')].map(item => item.textContent);
  it('highlights the projects that use the chosen skill, and clears it again', async () => {
    await render(<Skills />);
    expect(used()).toEqual([]);
    await press('Rust');
    expect(used().sort()).toEqual(['Cognate', 'Sonara']);
    await press('NetworkX');
    expect(used()).toEqual([]);
    expect(host.textContent).toContain('In the archive: SwarmGuard');
    await press('NetworkX');
    expect(host.textContent).not.toContain('In the archive');
  });
  it('matches whole names only', () => {
    const project = (id, text) => ({ id, techStack: [text] });
    const ids = (skill, ...projects) => projectsUsing(skill, projects).map(item => item.id);
    expect(ids('Room', project('a', 'seeing room IDs'), project('b', 'Room'))).toEqual(['b']);
    expect(ids('SQL', project('a', 'NoSQL'), project('b', 'SQLite'))).toEqual(['b']);
    expect(ids('Git', project('a', 'Git help'))).toEqual([]);
  });
});

describe('swipe between case studies', () => {
  function Pane() {
    const ref = useRef(null);
    useSwipe(ref, { left: '/next', right: '/previous' });
    return <div ref={ref} />;
  }
  const swipe = async (from, to, y = 0, pointerType = 'touch') => {
    await render(<Pane />);
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    const send = (type, clientX, clientY) => host.firstChild.dispatchEvent(Object.assign(new Event(type), { pointerType, isPrimary: true, clientX, clientY }));
    send('pointerdown', from, 0); send('pointermove', to, y); send('pointerup', to, y);
    const calls = assign.mock.calls.flat();
    assign.mockRestore();
    return calls;
  };
  it('goes to the next and previous study', async () => {
    expect(await swipe(300, 150)).toEqual(['/next']);
    expect(await swipe(150, 300)).toEqual(['/previous']);
  });
  it('ignores scrolling, short drags, screen edges and the mouse', async () => {
    expect(await swipe(300, 180, 200)).toEqual([]);
    expect(await swipe(300, 250)).toEqual([]);
    expect(await swipe(10, 200)).toEqual([]);
    expect(await swipe(300, 150, 0, 'mouse')).toEqual([]);
  });
});

describe('archive preview', () => {
  it('shows a diagram for featured projects only', async () => {
    await render(<ArchivePage />);
    const rows = [...host.querySelectorAll('article')];
    const enter = row => act(async () => { row.dispatchEvent(Object.assign(new Event('pointerover', { bubbles: true }), { pointerType: 'mouse' })); });
    await enter(rows.at(-1));
    expect(host.querySelector('figure')).toBeNull();
    await enter(rows[0]);
    expect(host.querySelector('[inert] figure')).toBeTruthy();
  });
});
