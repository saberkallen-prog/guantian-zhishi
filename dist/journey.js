// Only carry the selected solar term and farming region across chapters.
(() => {
  const params = new URLSearchParams(location.search);
  const north = params.get('region') === 'north';
  const links = document.querySelectorAll('a[data-route]');
  let previous;
  window.updateJourney = (term, region = north ? 'north' : 'south') => {
    const query = new URLSearchParams();
    if (Number.isInteger(term) && term >= 0 && term < 24) query.set('term', term);
    if (region === 'north') query.set('region', region);
    const suffix = query.size ? '?' + query : '';
    if (suffix === previous) return;
    previous = suffix;
    for (const link of links) link.href = link.dataset.route + '.html' + suffix + (link.dataset.anchor || '');
  };
  window.updateJourney(params.has('term') ? Number(params.get('term')) : -1);
})();
