// Set the domain-restricted public Maps Client ID here for all visitors.
const siteMapClientId = '2c29xgnerl';
let map;
let markers = [];
let openMap = false;
let detailStops = [];
let detailRegion = '';
let tripView = false;
let pickLocation = null;
let focusedStop = -1;
const ui = id => document.getElementById(id);

function positionFor(item) {
  return item.coords || placeCoordinates[item.name];
}
function mapsLink(target, origin, transport) {
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  if (transport) url.searchParams.set('travelmode',transport);
  const query = p => positionFor(p)?.join(',') || p.name;
  url.searchParams.set('destination',query(target));
  if (origin?.name) url.searchParams.set('origin',query(origin));
  return url.href;
}
function setDetail(region, items, isTrip) {
  detailRegion = region;
  detailStops = items;
  tripView = isTrip;
  focusedStop = -1;
  pickLocation = null;
  ui('map-heading').textContent = isTrip ? '여행 일정 지도' : region + ' 여행지도';
  ui('map-region').textContent = region || '국내 여행';
  ui('map-region').href = 'https://map.naver.com/p/search/' + encodeURIComponent(region || '대한민국');
  renderPins();
}
function renderPins() {
  if (!map) return;
  markers.forEach(marker => openMap ? marker.remove() : marker.setMap(null));
  markers = [];
  const points = [];
  detailStops.forEach((item,i) => {
    const coords = positionFor(item);
    if (!coords) return;
    points.push(coords);
    const content = '<span class="pin">'+(i+1)+'</span>';
    if (openMap) {
      markers[i] = L.marker(coords,{title:item.name,icon:L.divIcon({html:content,className:'',iconSize:[32,32]})}).addTo(map);
      markers[i].on('click',()=>focusStop(i,true));
    } else {
      markers[i] = new naver.maps.Marker({map,position:new naver.maps.LatLng(...coords),title:item.name,icon:{content}});
      naver.maps.Event.addListener(markers[i],'click',()=>focusStop(i,true));
    }
  });
  if (points.length > 1) {
    if (openMap) map.fitBounds(points,{padding:[24,24],maxZoom:15});
    else {
      const bounds = new naver.maps.LatLngBounds();
      points.forEach(coords => bounds.extend(new naver.maps.LatLng(...coords)));
      map.fitBounds(bounds);
    }
  } else {
    const path = [...document.querySelectorAll('[data-region]')].find(p => p.dataset.region === detailRegion);
    const box = path?.getBBox();
    const center = points[0] || (box ? [38.75-(box.y+box.height/2)/102,124.5+(box.x+box.width/2)/86] : [36.3,127.8]);
    const zoom = points.length ? 14 : box ? 9 : 7;
    if (openMap) map.setView(center,zoom);
    else { map.setCenter(new naver.maps.LatLng(...center)); map.setZoom(zoom); }
  }
  ui('map-message').textContent = '지도에 표시한 장소 '+points.length+' / '+detailStops.length;
}
function focusStop(index, fromMarker=false) {
  focusedStop = index;
  const item = detailStops[index];
  if (!item) return;
  const marker = markers[index];
  if (marker) {
    if (openMap) map.setView(marker.getLatLng(),15);
    else { map.setCenter(marker.getPosition()); map.setZoom(15); }
    markers.forEach((m,i)=>openMap ? m.setZIndexOffset(i===index ? 100 : 0) : m.setZIndex(i===index ? 100 : 0));
  }
  ui('map-message').textContent = (index+1)+'. '+item.name + (marker ? '' : ' · '+(map ? '위치 지정 필요' : '네이버지도 연결 필요'));
  if (tripView) {
    const rows = [...document.querySelectorAll('#rows .row')];
    rows.forEach((row,i)=>row.classList.toggle('current-stop',i===index));
    if (fromMarker) {navigatePage('journeys'); rows[index]?.scrollIntoView({block:'center'});}
  }
  if (!fromMarker) navigatePage('detail');
}
function assignPosition(coords) {
  if (!pickLocation || !tripView) return;
  pickLocation.coords = coords;
  pickLocation = null;
  save(); draw();
}
function openBasicMap() {
  if (openMap) return;
  ui('canvas').hidden = false;
  openMap = true;
  markers = [];
  map = L.map('canvas');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  map.on('click',e => assignPosition([e.latlng.lat,e.latlng.lng]));
  renderPins();
}
function connectMap(clientId) {
  ui('map-message').textContent = '네이버지도 연결 중…';
  const failed = () => {
    if (!openMap) { ui('canvas').replaceChildren(); openBasicMap(); }
    ui('map-message').textContent = '지도 연결 실패 · Client ID와 등록한 웹 도메인을 확인하세요.';
  };
  window.navermap_authFailure = failed;
  const script = document.createElement('script');
  script.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId='+encodeURIComponent(clientId);
  script.onerror = failed;
  script.onload = () => {
    if (!window.naver?.maps?.Map) return failed();
    ui('canvas').hidden = false;
    map = new naver.maps.Map('canvas',{center:new naver.maps.LatLng(36.3,127.8),zoom:7});
    naver.maps.Event.addListener(map,'click',e => assignPosition([e.coord.lat(),e.coord.lng()]));
    renderPins();
  };
  document.head.append(script);
}
function startMaps() {
  let clientId = siteMapClientId;
  try { clientId ||= localStorage.getItem('naver-map-client-id'); } catch {}
  if (clientId) connectMap(clientId); else openBasicMap();
  ui('map-config').onsubmit = event => {
    event.preventDefault();
    const id = ui('client-id').value.trim();
    if (!id || id.includes('@')) { ui('map-message').textContent = '네이버클라우드 Maps 앱 인증 정보에 표시된 Client ID를 입력하세요.'; return; }
    try { localStorage.setItem('naver-map-client-id',id); }
    catch { ui('map-message').textContent = '브라우저 저장 설정을 확인하세요.'; return; }
    location.reload();
  };
}
