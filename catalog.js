(function (root) {
  'use strict';
  const categories = {ttt:'board',four:'board',rps:'arcade',dots:'board',fleet:'strategy',memory:'memory',words:'word'};
  function matches(game, query, category) {
    const text = String(game.text || '').toLowerCase();
    return (category === 'all' || game.category === category) && text.includes(String(query || '').trim().toLowerCase());
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {categories, matches};
  if (!root || !root.document) return;
  const search = root.document.querySelector('#gameSearch');
  const filters = [...root.document.querySelectorAll('[data-filter]')];
  const cards = [...root.document.querySelectorAll('.game[data-game]')];
  const empty = root.document.querySelector('#noGames');
  if (!search || !filters.length || !empty) return;
  let category = 'all';
  function update() {
    let count = 0;
    cards.forEach(card => { const visible = matches({text:card.textContent,category:categories[card.dataset.game]}, search.value, category); card.hidden = !visible; if (visible) count++; });
    empty.hidden = count > 0;
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
  }
  search.addEventListener('input',update);
  filters.forEach(button => button.addEventListener('click',() => {category=button.dataset.filter;update();}));
  update();
})(typeof window === 'undefined' ? null : window);
