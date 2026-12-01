const menuLinks = [...document.querySelectorAll('#feature-menu a')];
const pages = [...document.querySelectorAll('.journal-page')];
let currentPage;
let pageTurn;
function turnPage(page, backwards) {
  pageTurn?.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bounds = page.getBoundingClientRect();
  if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;

  const layer = document.createElement('div');
  layer.className = 'page-turn-overlay';
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style, {
    top: Math.max(0,bounds.top) + 'px',
    left: bounds.left + 'px',
    width: bounds.width + 'px',
    height: Math.min(window.innerHeight,bounds.bottom) - Math.max(0,bounds.top) + 'px'
  });
  layer.classList.toggle('backwards',backwards);
  const paper = document.createElement('div');
  paper.className = 'page-turn-paper';
  layer.append(paper);
  document.body.append(layer);
  pageTurn = layer;
  const direction = backwards ? -1 : 1;
  const motion = paper.animate([
    {transform:'translateX(' + 108 * direction + '%) scaleX(.16)',opacity:0},
    {transform:'translateX(' + 64 * direction + '%) scaleX(.86)',opacity:.96,offset:.22},
    {transform:'translateX(' + -13 * direction + '%) scaleX(1)',opacity:.93,offset:.60},
    {transform:'translateX(' + -163 * direction + '%) scaleX(.20)',opacity:0}
  ],{duration:1120,easing:'cubic-bezier(.38,.05,.28,1)'});
  motion.onfinish = () => layer.remove();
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
  if(page.id==='planner' && map){
    if(openMap) map.invalidateSize({pan:false});
    else map.setSize(new naver.maps.Size(ui('canvas').clientWidth,ui('canvas').clientHeight));
    if(focusedStop<0)renderPins();
  }
  window.scrollTo(0,0);
  if(previous){
    turnPage(page,pages.indexOf(page)<pages.indexOf(previous));
    byId('page-heading').focus({preventScroll:true});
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
