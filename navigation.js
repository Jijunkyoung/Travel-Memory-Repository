const menuLinks = [...document.querySelectorAll('#feature-menu a')];
const pages = [...document.querySelectorAll('.journal-page')];
let currentPage;
let fallbackSheet;
let activeTurn;
let navigationRequest = 0;
function bendPage(height) {
  const bend = byId('page-warp-motion');
  if (typeof bend?.beginElement !== 'function') return;
  const scale = Math.min(192, Math.round(height * .22));
  bend.setAttribute('values', [0,scale,scale,0].join(';'));
  bend.beginElement();
}
function turnPage(page, backwards) {
  fallbackSheet?.remove();
  const bounds = page.getBoundingClientRect();
  const header = document.querySelector('.topbar').getBoundingClientRect();
  const top = Math.max(0,header.bottom + 6);
  if (top >= window.innerHeight) return;

  const layer = document.createElement('div');
  layer.className = 'page-turn-overlay';
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style, {
    top: top + 'px',
    left: bounds.left + 'px',
    width: bounds.width + 'px',
    height: window.innerHeight - top + 'px'
  });
  layer.classList.toggle('backwards',backwards);
  const paper = document.createElement('div');
  paper.className = 'page-turn-paper';
  layer.append(paper);
  document.body.append(layer);
  fallbackSheet = layer;
  bendPage(window.innerHeight - top);
  paper.addEventListener('animationend',() => {
    layer.remove();
    if (fallbackSheet === layer) fallbackSheet = null;
  },{once:true});
}
function renderPage(page) {
  const previous = currentPage;
  currentPage = page;
  for (const panel of pages) panel.hidden = panel !== page;
  for (const link of menuLinks) {
    if (link.hash === '#' + page.id) {
      link.setAttribute('aria-current','page');
      byId('page-heading').textContent = link.textContent;
    } else link.removeAttribute('aria-current');
  }
  if (previous) byId('page-heading').focus({preventScroll:true});
  if (page.id === 'planner' && map) {
    const Size = window.naver?.maps?.Size;
    if (openMap) map.invalidateSize({pan:false});
    else if (Size) map.setSize(new Size(ui('canvas').clientWidth,ui('canvas').clientHeight));
    if ((openMap || Size) && focusedStop < 0) renderPins();
    checkMapTiles();
  }
}
function showPage(id) {
  const page = pages.find(panel => panel.id === id) || byId('planner');
  byId('menu-toggle').setAttribute('aria-expanded','false');
  const request = ++navigationRequest;
  activeTurn?.skipTransition();
  fallbackSheet?.remove();
  if (page === currentPage) return;
  window.scrollTo({top:0,left:0,behavior:'instant'});
  if (!currentPage || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    renderPage(page);
    return;
  }

  const backwards = pages.indexOf(page) < pages.indexOf(currentPage);
  if (typeof document.startViewTransition !== 'function') {
    renderPage(page);
    turnPage(page,backwards);
    return;
  }

  const root = document.documentElement;
  root.dataset.pageTurn = backwards ? 'backward' : 'forward';
  const spread = document.querySelector('.journal-spread');
  const bounds = spread.getBoundingClientRect();
  const back = document.createElement('div');
  back.className = 'page-turn-back';
  back.setAttribute('aria-hidden','true');
  Object.assign(back.style, {
    left: bounds.left + 'px',
    top: bounds.top + 'px',
    width: bounds.width + 'px',
    height: bounds.height + 'px'
  });
  const turn = document.startViewTransition(() => {
    if (request !== navigationRequest) return;
    renderPage(page);
    document.body.append(back);
  });
  activeTurn = turn;
  turn.ready.then(() => {
    if (request === navigationRequest) bendPage(bounds.height);
  }).catch(() => {});
  const cleanup = () => {
    back.remove();
    if (activeTurn === turn) {
      delete root.dataset.pageTurn;
      activeTurn = null;
    }
  };
  turn.finished.then(cleanup,cleanup);
}
function navigatePage(id){
  if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
  showPage(id);
}
document.querySelectorAll('.side-menu a[href^="#"]').forEach(link=>link.addEventListener('click',e=>{
  if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
  e.preventDefault();navigatePage(link.hash.slice(1));
}));
window.addEventListener('hashchange',()=>showPage(location.hash.slice(1)));
byId('menu-toggle').onclick=e=>{
  const button=e.currentTarget;
  button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));
};
showPage(location.hash.slice(1));
