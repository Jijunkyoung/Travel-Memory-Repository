const menuLinks = [...document.querySelectorAll('#feature-menu a')];
function selectMenu(hash) {
  for (const link of menuLinks) {
    if(link.hash===hash) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
function revealFeature(hash) {
  const target = document.getElementById(hash.slice(1));
  if(!target)return;
  if(target.tagName==='DETAILS')target.open=true;
  selectMenu(hash);
  target.scrollIntoView({block:'start'});
}
for(const link of menuLinks)link.addEventListener('click',()=>{
  revealFeature(link.hash);
  byId('menu-toggle').setAttribute('aria-expanded','false');
});
window.addEventListener('hashchange',()=>revealFeature(location.hash));
byId('menu-toggle').onclick=e=>{
  const button=e.currentTarget;
  button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));
};
if(location.hash)revealFeature(location.hash);else selectMenu('#explore');
const visibleSections = new IntersectionObserver(entries=>{
  for (const entry of entries) if(entry.isIntersecting)selectMenu('#'+entry.target.id);
},{rootMargin:'-8% 0px -68% 0px'});
for(const link of menuLinks)visibleSections.observe(document.querySelector(link.hash));
byId('plan').addEventListener('click',()=>revealFeature('#new-trip'));
