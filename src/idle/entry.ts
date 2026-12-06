async function start() {
  if (['combat', 'combatv2'].some(key => new URLSearchParams(location.search).has(key))) {
    // Reuse the authored Portals shell so both URLs run the same combat scene.
    const { default: shell } = await import('../../portals.html?raw');
    const page = new DOMParser().parseFromString(shell.split('%BASE_URL%').join(import.meta.env.BASE_URL), 'text/html');
    page.querySelectorAll('script').forEach(script => script.remove());
    document.documentElement.setAttribute('data-book-boot', 'loading');
    document.head.replaceChildren(...page.head.childNodes);
    document.body.replaceChildren(...page.body.childNodes);
    await import('../book/portals');
  } else {
    await import('./main');
  }
}

void start();

export {};
