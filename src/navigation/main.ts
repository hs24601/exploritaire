import './navigation.css';

const endpoints = [
  { id: 'portals', name: 'Portals', icon: '◈', note: 'Explore the world', href: '/portals.html' },
  { id: 'village', name: 'Village', icon: '⌂', note: 'Build a home in Hollow', href: '/village.html' },
  { id: 'idle', name: 'Idle', icon: '✦', note: 'Begin beneath the stars', href: '/idle.html' },
  { id: 'seamless-progression', name: 'Seamless Progression', icon: '∞', note: 'A world in the cards', href: '/seamless-progression.html' },
  { id: 'hollow', name: 'Hollow', icon: '☼', note: 'Tend the town, brave the Underroot', href: '/hollow.html' },
  { id: 'furrow', name: 'Furrow', icon: '❀', note: 'A farm that runs on golf', href: '/furrow.html' },
  { id: 'furrow3d', name: 'Furrow 3D', icon: '❁', note: 'The same farm, in the round', href: '/furrow3d.html' },
  { id: 'proto', name: 'Proto', icon: '◇', note: 'Play and experiment', href: '/proto.html' },
] as const;

const variants: Record<string, readonly string[]> = {
  "portals": [
    "combat",
    "combatv2",
    "tree",
    "valley",
    "cardpaintlab",
    "longs",
    "stellarcombat",
    "city",
    "handgrid"
  ],
  "village": [
    "iso",
    "iso=0",
    "book",
    "reveal"
  ],
  "idle": [
    "state=000",
    "state=001",
    "state=002",
    "resume",
    "combat",
    "combatv2"
  ],
  "seamless-progression": [
    "seed=42"
  ],
  "hollow": [
    "state=field",
    "state=delve",
    "state=village",
    "state=boss"
  ],
  "furrow": [
    "state=night",
    "state=duo",
    "state=late",
    "state=fair"
  ],
  "furrow3d": [
    "state=night",
    "state=duo",
    "state=late",
    "state=fair",
    "fx=low"
  ],
  "proto": [
    "scenario=ember-explore",
    "combatsbx",
    "bushsbx",
    "woodsbx",
    "khad-compare",
    "herosbx",
    "cirsbx",
    "ProtoEditor",
    "actorEditor",
    "combatAbilities",
    "motifsbx",
    "kerusbx",
    "demsbx",
    "momentumsbx",
    "khad-combat",
    "combatdemo",
    "scene=day01.opening",
    "scene=day01.find-quest",
    "scene=day01.leave-den",
    "scene=day01.navigate-den",
    "scene=day01.khad-roots-exposed",
    "scene=day01.sparse-patch",
    "scene=day01.patch",
    "scene=day01.budget",
    "scene=day01.home",
    "scene=day01.saved-light",
    "scene=day01.rest",
    "scene=day01.complete",
    "scene=day02.opening",
    "scene=day02.patch",
    "scene=day02.scarcity",
    "scene=day02.woods",
    "scene=day02.ambush",
    "scene=day03.opening"
  ]
};

const root = document.getElementById('root')!;
root.innerHTML = `
  <aside class="hub-sidebar" aria-label="Exploritaire navigation">
    <div class="hub-sidebar-header"><a class="hub-brand" href="/index.html" aria-label="Exploritaire home">Exploritaire</a><button class="hub-toggle" aria-expanded="true" aria-controls="hub-nav" title="Collapse navigation"><span class="hub-mark" aria-hidden="true">E</span><span class="hub-chevron" aria-hidden="true">‹</span></button></div>
    <nav id="hub-nav" aria-label="Main endpoints">
      ${endpoints.map(item => `<a href="${item.href}" data-endpoint="${item.id}" title="${item.name}"><span class="hub-icon" aria-hidden="true">${item.icon}</span><span class="hub-label">${item.name}</span></a>`).join('')}
    </nav>
    <p class="hub-hint">Choose your next adventure.</p>
  </aside>
  <main class="hub-main">
    <section class="hub-welcome" aria-labelledby="hub-heading">
      <span class="hub-eyebrow">EXPLORITAIRE</span>
      <h1 id="hub-heading">Where shall we go?</h1>
      <p>A world to explore, a village to grow, a new idea to try.</p>
      <div class="hub-destinations">${endpoints.map(item => `<article class="hub-destination"><a class="hub-destination-entry" href="${item.href}" data-endpoint="${item.id}"><span aria-hidden="true">${item.icon}</span><h2>${item.name}</h2><p>${item.note}</p><span class="hub-enter" aria-hidden="true">Enter →</span></a><nav class="hub-variants" aria-label="${item.name} variations">${variants[item.id].map(query => `<a href="${item.href}?${query}" data-endpoint="${item.id}" data-query="${query}"><code>?${query}</code></a>`).join('')}</nav></article>`).join('')}</div>
    </section>
    <iframe class="hub-frame" title="Exploritaire endpoint" hidden allow="autoplay; fullscreen; gamepad" allowfullscreen></iframe>
  </main>`;

const sidebar = root.querySelector<HTMLElement>('.hub-sidebar')!;
const toggle = root.querySelector<HTMLButtonElement>('.hub-toggle')!;
const welcome = root.querySelector<HTMLElement>('.hub-welcome')!;
const frame = root.querySelector<HTMLIFrameElement>('.hub-frame')!;
let collapsed = false;
function setCollapsed(value: boolean) {
  collapsed = value;
  root.classList.toggle('is-collapsed', value);
  toggle.setAttribute('aria-expanded', String(!value));
  toggle.title = value ? 'Expand navigation' : 'Collapse navigation';
  toggle.setAttribute('aria-label', toggle.title);
  // The compact rail is one generous target; hidden entries leave the tab order.
  sidebar.querySelectorAll<HTMLAnchorElement>('nav a').forEach(link => link.tabIndex = value ? -1 : 0);
}
function showEndpoint(id: string | null, query = '') {
  const endpoint = endpoints.find(item => item.id === id);
  welcome.hidden = !!endpoint;
  frame.hidden = !endpoint;
  if (endpoint) {
    const selectedQuery = variants[endpoint.id].includes(query) ? query : '';
    const href = endpoint.href + (selectedQuery ? `?${selectedQuery}` : '');
    if (frame.dataset.href !== href) {
      // Replace the child history entry; the hub owns Back/Forward navigation.
      frame.contentWindow!.location.replace(href);
      frame.dataset.endpoint = endpoint.id;
      frame.dataset.href = href;
    }
    frame.title = `${endpoint.name} · Exploritaire`;
  } else {
    frame.contentWindow!.location.replace('about:blank');
    delete frame.dataset.endpoint;
    delete frame.dataset.href;
  }
  document.title = endpoint ? `${endpoint.name} · Exploritaire` : 'Exploritaire';
  sidebar.querySelectorAll<HTMLAnchorElement>('nav a').forEach(link => {
    if (link.dataset.endpoint === endpoint?.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  setCollapsed(!!endpoint);
}
root.addEventListener('click', event => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-endpoint]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || (event as MouseEvent).button !== 0) return;
  event.preventDefault();
  const url = new URL(location.href);
  url.searchParams.set('page', link.dataset.endpoint!);
  if (link.dataset.query) url.searchParams.set('variant', link.dataset.query);
  else url.searchParams.delete('variant');
  history.pushState(null, '', url);
  showEndpoint(link.dataset.endpoint!, link.dataset.query);
  toggle.focus();
});
toggle.addEventListener('click', () => setCollapsed(!collapsed));
sidebar.addEventListener('click', event => {
  if (collapsed && !(event.target as Element).closest('button, a')) setCollapsed(false);
});
sidebar.addEventListener('keydown', event => {
  if (event.key === 'Escape') { setCollapsed(true); toggle.focus(); }
});
window.addEventListener('popstate', () => showEndpoint(new URLSearchParams(location.search).get('page'), new URLSearchParams(location.search).get('variant') ?? ''));
showEndpoint(new URLSearchParams(location.search).get('page'), new URLSearchParams(location.search).get('variant') ?? '');
