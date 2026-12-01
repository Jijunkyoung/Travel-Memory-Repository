const menuLinks = [...document.querySelectorAll('#feature-menu a')];
const pages = [...document.querySelectorAll('.journal-page')];
let currentPage;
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
  if(previous && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const backwards=pages.indexOf(page)<pages.indexOf(previous);
    page.getAnimations().forEach(animation=>animation.cancel());
    page.animate([
      {transform:'perspective(1200px) rotateY('+(backwards?24:-24)+'deg)',filter:'brightness(.89)',transformOrigin:backwards?'right center':'left center'},
      {transform:'perspective(1200px) rotateY(0)',filter:'brightness(1)',transformOrigin:backwards?'right center':'left center'}
    ],{duration:420,easing:'cubic-bezier(.19,.72,.2,1)'});
  }
  if(page.id==='planner' && map){
    if(openMap) map.invalidateSize({pan:false});
    else map.setSize(new naver.maps.Size(ui('canvas').clientWidth,ui('canvas').clientHeight));
    if(focusedStop<0)renderPins();
  }
  window.scrollTo(0,0);
  if(previous)byId('page-heading').focus({preventScroll:true});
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
