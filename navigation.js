const menuLinks = [...document.querySelectorAll('#feature-menu a')];
const pages = [...document.querySelectorAll('.journal-page')];
let currentPage;
let pageTurn;
function turnPage(page, backwards) {
  pageTurn?.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
  pageTurn = layer;
  paper.addEventListener('animationend',() => {
    layer.remove();
    if (pageTurn === layer) pageTurn = null;
  },{once:true});
}
function showPage(id) {
  const page=pages.find(panel=>panel.id===id) || byId('planner');
  byId('menu-toggle').setAttribute('aria-expanded','false');
  if(page===currentPage)return;
  const previous=currentPage;
  currentPage=page;
  for(const panel of pages)panel.hidden=panel!==page;
  for(const link of menuLinks){
    if(link.hash==='#'+page.id){
      link.setAttribute('aria-current','page');
      byId('page-heading').textContent=link.textContent;
    }else link.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
  if(previous){
    turnPage(page,pages.indexOf(page)<pages.indexOf(previous));
    byId('page-heading').focus({preventScroll:true});
  }
  if(page.id==='planner' && map){
    if(openMap) map.invalidateSize({pan:false});
    else map.setSize(new naver.maps.Size(ui('canvas').clientWidth,ui('canvas').clientHeight));
    if(focusedStop<0)renderPins();
  }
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
