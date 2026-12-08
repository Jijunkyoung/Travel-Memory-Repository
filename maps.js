// Set the domain-restricted public Maps Client ID here for all visitors.
const siteMapClientId = '2c29xgnerl';
let map;
let checkMapTiles = () => {};
let markers = [];
let routeLines = [];
// Regional label positions for the national overview.
const regionLabels={서울:[37.57,126.98],부산:[35.18,129.08],대구:[35.87,128.6],인천:[37.45,126.7],광주:[35.16,126.85],대전:[36.35,127.38],울산:[35.54,129.31],세종:[36.5,127.27],경기:[37.27,127.01],강원:[37.88,127.73],충북:[36.64,127.49],충남:[36.66,126.67],전북:[35.82,127.11],전남:[34.82,126.46],경북:[36.58,128.5],경남:[35.24,128.69],제주:[33.49,126.5]};
let openMap = false;
let detailStops = [];
let stopNumbers = new Map();
let detailRegion = '';
let tripView = false;
let pickLocation = null;
let focusedStop = -1;
let placeSearchRequest;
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
function setDetail(region, items, isTrip, numbers = new Map()) {
  closePlaceSearch();
  stopNumbers = numbers;
  detailRegion = region;
  detailStops = items;
  tripView = isTrip;
  focusedStop = -1;
  pickLocation = null;
  ui('map-heading').textContent = isTrip ? '여행 일정 지도' : (region || '전국') + ' 여행지도';
  ui('map-region').textContent = '외부 지도에서 열기';
  ui('map-region').href = 'https://map.naver.com/p/search/' + encodeURIComponent(region || '대한민국');
  renderPins();
}
function renderPins() {
  if (!map) return;
  markers.forEach(marker => openMap ? marker.remove() : marker.setMap(null));
  markers = [];
  routeLines.forEach(line=>openMap ? line.remove() : line.setMap(null));
  routeLines=[];
  const points = [];
  detailStops.forEach((item,i) => {
    const coords = positionFor(item);
    if (!coords) return;
    const prior=detailStops[i-1];
    if(tripView && prior && positionFor(prior)){
      const leg=[positionFor(prior),coords];
      routeLines.push(openMap ? L.polyline(leg,{color:'#216466',weight:3,dashArray:'6 6'}).addTo(map) :
        new naver.maps.Polyline({map,path:leg.map(p=>new naver.maps.LatLng(...p)),strokeColor:'#216466',strokeWeight:3,strokeStyle:'shortdash'}));
    }
    points.push(coords);
    const content = '<span class="pin">'+(stopNumbers.get(item) ?? i+1)+'</span>';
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
    const center = points[0] || regionLabels[detailRegion] || [36.1,127.8];
    const zoom = points.length ? 14 : regionLabels[detailRegion] ? 9 : 7;
    if (openMap) map.setView(center,zoom);
    else { map.setCenter(new naver.maps.LatLng(...center)); map.setZoom(zoom); }
  }
  if(!tripView && (!detailRegion || !chosenCity)){
    const labels=detailRegion ? Object.fromEntries(Object.entries(cityPlaces[detailRegion] || {}).map(([name,places])=>[name,placeCoordinates[places[0]]])) : regionLabels;
    for(const [name,coords] of Object.entries(labels)){
      const content='<span class="region-tag">'+name+'</span>';
      if(openMap){
        const marker=L.marker(coords,{title:name,icon:L.divIcon({html:content,className:'',iconSize:[40,22]})}).addTo(map);
        marker.on('click',()=>detailRegion ? chooseCity(name) : selectArea(name));markers.push(marker);
      }else{
        const marker=new naver.maps.Marker({map,title:name,position:new naver.maps.LatLng(...coords),icon:{content}});
        naver.maps.Event.addListener(marker,'click',()=>detailRegion ? chooseCity(name) : selectArea(name));markers.push(marker);
      }
    }
    if(detailRegion){
      const centers=Object.values(labels);
      if(centers.length>1){
        if(openMap)map.fitBounds(centers,{padding:[45,45],maxZoom:11});
        else {const bounds=new naver.maps.LatLngBounds();centers.forEach(p=>bounds.extend(new naver.maps.LatLng(...p)));map.fitBounds(bounds);}
      }else if(centers.length){if(openMap)map.setView(centers[0],10);else map.setCenter(new naver.maps.LatLng(...centers[0]));}
    }
    ui('map-message').textContent=detailRegion?'지도에서 여행할 도시를 선택하세요.':'지도에서 시·도를 선택하세요.';return;
  }
  ui('map-message').textContent = '지도에 표시한 장소 '+points.length+' / '+detailStops.length+(routeLines.length?' · 점선은 방문 순서':'');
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
  ui('map-message').textContent = (stopNumbers.get(item) ?? index+1)+'. '+item.name + (marker ? '' : ' · '+(map ? '위치 지정 필요' : '네이버지도 연결 필요'));
  if (tripView) {
    const rows = [...document.querySelectorAll('#rows .schedule-stop')];
    rows.forEach((row,i)=>row.classList.toggle('current-stop',i===index));
    if (fromMarker) {rows[index]?.scrollIntoView({block:'center'});}
  }
  if (!fromMarker) ui('canvas').scrollIntoView({block:'center'});
}
function assignPosition(coords) {
  if (!pickLocation || !tripView) return;
  if(pickLocation==='append'){appendMapStop(coords);return;}
  pickLocation.coords = coords;
  pickLocation = null;
  save(); draw();
}
function openBasicMap() {
  if (openMap) return;
  ui('canvas').hidden = false;
  openMap = true;
  markers = []; routeLines=[];
  map = L.map('canvas');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  map.on('click',e => assignPosition([e.latlng.lat,e.latlng.lng]));
  renderPins();
}
function connectMap(clientId) {
  const canvas = ui('canvas');
  const notice = ui('map-connection');
  let confirmed = false;
  let fallback = false;
  let tileTimer;
  const failed = () => {
    if (fallback) return;
    fallback = true;
    clearTimeout(scriptTimer);
    clearTimeout(tileTimer);
    if (map) window.naver?.maps?.Event?.clearInstanceListeners(map);
    canvas.replaceChildren();
    openBasicMap();
    notice.hidden = false;
    const settings = document.createElement('a');
    settings.href = '#setup';
    settings.textContent = '지도 연결 확인';
    notice.replaceChildren('기본 지도를 표시 중입니다. ', settings);
    ui('map-setup').hidden = false;
    ui('map-setup').open = true;
  };
  const scriptTimer = setTimeout(failed,10000);
  checkMapTiles = () => {
    if (!confirmed && !fallback && !tileTimer && canvas.clientWidth) {
      tileTimer = setTimeout(failed,12000);
    }
  };
  window.navermap_authFailure = failed;
  const script = document.createElement('script');
  script.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId='+encodeURIComponent(clientId);
  script.onerror = failed;
  script.onload = () => {
    if (fallback) return;
    clearTimeout(scriptTimer);
    if (!window.naver?.maps?.Map) return failed();
    canvas.hidden = false;
    map = new naver.maps.Map(canvas,{center:new naver.maps.LatLng(36.3,127.8),zoom:7});
    naver.maps.Event.once(map,'tilesloaded',() => {
      if (fallback) return;
      confirmed = true;
      clearTimeout(tileTimer);
      notice.hidden = true;
      ui('map-setup').hidden = true;
    });
    naver.maps.Event.addListener(map,'click',e => assignPosition([e.coord.lat(),e.coord.lng()]));
    renderPins();
    checkMapTiles();
  };
  document.head.append(script);
}
function startMaps() {
  let clientId = siteMapClientId;
  try { clientId = localStorage.getItem('naver-map-client-id') || clientId; } catch {}
  if (clientId) connectMap(clientId); else openBasicMap();
  ui('map-config').onsubmit = event => {
    event.preventDefault();
    const id = ui('client-id').value.trim();
    if (!id || id.includes('@')) { ui('map-config-status').textContent = '네이버클라우드 Maps 앱 인증 정보에 표시된 Client ID를 입력하세요.'; return; }
    try { localStorage.setItem('naver-map-client-id',id); }
    catch { ui('map-config-status').textContent = '브라우저 저장 설정을 확인하세요.'; return; }
    location.reload();
  };
}

function closePlaceSearch() {
  placeSearchRequest?.abort();
  placeSearchRequest = null;
  if (pickLocation === 'append') pickLocation = null;
  ui('add-place-panel').hidden = true;
  ui('add-place-results').replaceChildren();
  ui('add-place-status').textContent = '';
}
async function searchPlaces(query, trip, signal) {
  const normalized = value => value.normalize('NFC').toLowerCase().replace(/\s/g,'');
  const match = normalized(query);
  const local = Object.entries(placeCoordinates)
    .filter(([name]) => normalized(name).includes(match))
    .map(([name,coords]) => ({name,coords,address:'여행수첩 등록 장소'}));
  const params = new URLSearchParams({q:query,limit:'8'});
  if (trip.currency === 'KRW') params.set('countrycode','KR');
  const center = trip.items.find(item=>positionFor(item));
  if (center) {
    const [lat,lon] = positionFor(center);
    params.set('lat',String(lat));
    params.set('lon',String(lon));
  }
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const timeout = setTimeout(cancel,7000);
  try {
    const response = await fetch('https://photon.komoot.io/api/?'+params,{signal:controller.signal});
    if (!response.ok) throw Error();
    const {features} = await response.json();
    const places = [...local];
    for (const feature of features) {
      if (feature.geometry?.type !== 'Point') continue;
      const [lon,lat] = feature.geometry.coordinates;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const {name, street, housenumber, district, city, county, state} = feature.properties;
      const streetAddress = [street,housenumber].filter(Boolean).join(' ');
      const address = [...new Set([state,county,city,district,streetAddress].filter(Boolean))].join(' ');
      const label = name || streetAddress || city || county || state;
      if (!label || places.some(place => place.name === label && Math.abs(place.coords[0]-lat)<.001 && Math.abs(place.coords[1]-lon)<.001)) continue;
      places.push({name:label,address,coords:[lat,lon]});
    }
    return {places:places.slice(0,8),limited:false};
  } catch {
    return {places:local.slice(0,8),limited:true};
  } finally {
    signal.removeEventListener('abort',cancel);
    clearTimeout(timeout);
  }
}
