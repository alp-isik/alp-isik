// An address of an app that has its own domain now leads there, with the rest of the address: /meanwhile/?x=1#y goes to
// meanwhile.isik.no/?x=1#y. The forward pages and 404.html load it, so a deep address such as /chef-sloth/bbq-ribs/ works too.
// What the browser kept here for the app goes along behind the "#", which no server sees. The app takes it in once and cleans the
// address (the script "move-in" in its index.html). The copy here stays.
(() => {
  const APPS = {
    meanwhile: { home: 'https://meanwhile.isik.no/', keys: 'meanwhile-' },
    'chef-sloth': { home: 'https://chef-sloth.isik.no/', keys: 'recipes.' },
  };
  const [, name, ...rest] = location.pathname.split('/');
  if (!Object.hasOwn(APPS, name)) return;
  const { home, keys } = APPS[name];

  let kept = '';
  try {
    const mine = Object.entries(localStorage).filter(([key]) => key.startsWith(keys));
    if (mine.length > 0) kept = `~kept=${encodeURIComponent(JSON.stringify(Object.fromEntries(mine)))}`;
  } catch {
    // The browser blocks site data, so it kept nothing.
  }
  const hash = kept && !location.hash ? '#' : location.hash;
  location.replace(home + rest.join('/') + location.search + hash + kept);
})();
