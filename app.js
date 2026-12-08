const byId = id => document.getElementById(id);
const key = 'travel-memory-v1';
let trips = [];
let usable = true;
try { trips = JSON.parse(localStorage.getItem(key) || '[]'); if (!Array.isArray(trips)) throw Error(); }
catch { usable = false; byId('status').textContent = '저장 자료를 열 수 없습니다. 브라우저 저장 설정을 확인하세요.'; }
let selected = trips[0];
let previousTrip;
let chosenCity='';
let manualTripMode = false;


const examples = { ...destinations, '밀양':['영남루','밀양아리랑대공원'], '경주':['대릉원','동궁과 월지'] };
for(const cities of Object.values(cityPlaces))Object.assign(examples,cities);
function save() {
  if (typeof memberMode !== 'undefined' && memberMode()) { byId('status').textContent='편집 중 · 여행 일정 저장을 눌러 계정에 저장하세요.'; return true; }
  try { if (!usable) throw Error(); localStorage.setItem(key, JSON.stringify(trips)); byId('status').textContent = '이 브라우저에 저장됨'; return true; }
  catch { byId('status').textContent = '저장 실패. 창을 닫으면 변경 사항이 사라질 수 있습니다.'; }
}
function stop(date, name='', time='09:00') { return {date,name,time,coords:placeCoordinates[name],locked:false,result:'미기록'}; }
function stopDuration(item) {
  return item.duration ?? (item.mealSearch ? 45 : item.mapAdded || !item.name ? 30 : 60);
}
function timeMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}
function stopEnd(item) {
  const total = timeMinutes(item.time) + stopDuration(item);
  const time = [Math.floor(total / 60) % 24, total % 60].map(value => String(value).padStart(2, '0')).join(':');
  return {time, nextDay: total >= 1440};
}
function timeRange(item) {
  const end = stopEnd(item);
  return item.time + ' ~ ' + (end.nextDay ? '다음 날 ' : '') + end.time;
}
async function deleteTrip(trip) {
  if (!confirm('“' + trip.title + '” 여행을 삭제할까요?')) return;
  const epoch = typeof accountEpoch === 'undefined' ? 0 : accountEpoch;
  const member = typeof memberMode !== 'undefined' && memberMode();
  const remaining = trips.filter(entry => entry !== trip);
  try {
    if (member) {
      if (!await hideMemberTrip(trip) || epoch !== accountEpoch) return;
      trips = trips.filter(entry => entry !== trip);
    } else {
      if (!usable) throw Error();
      localStorage.setItem(key, JSON.stringify(remaining));
      trips = remaining;
    }
  } catch {
    if (!member || epoch === accountEpoch) byId('status').textContent = '여행을 삭제하지 못했습니다. 저장 상태를 확인한 뒤 다시 시도하세요.';
    return;
  }
  if (selected === trip) {
    selected = trips[0];
    if (!selected) selectArea('');
  }
  draw();
  byId('status').textContent = '여행을 삭제했습니다.';
}
function tripListEntry(trip) {
  const entry = document.createElement('div');
  entry.className = 'trip-list-entry';
  const open = document.createElement('button');
  open.textContent = (trip.done ? '지난 여행 · ' : '계획 · ') + trip.title;
  open.onclick = () => { selected = trip; draw(); navigatePage('planner'); };
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'trip-delete-link';
  remove.textContent = '삭제';
  remove.setAttribute('aria-label', trip.title + ' 삭제');
  remove.onclick = () => deleteTrip(trip);
  entry.append(open, remove);
  return entry;
}
function draw(editingItem) {
  const list = byId('list');
  list.replaceChildren();
  const archive = byId('past-list');
  archive.replaceChildren();
  for (const trip of trips) {
    list.append(tripListEntry(trip));
    if (trip.done) archive.append(tripListEntry(trip));
  }
  if(!archive.children.length)archive.textContent='완료한 여행이 없습니다.';
  if (!trips.length) list.textContent = '저장된 여행이 없습니다.';
  byId('editor').hidden = !selected;
  byId('map-add').hidden=!selected;
  if (!selected){forecastRequest?.abort();return;}
  byId('heading').textContent = selected.title;
  byId('finish').textContent = selected.done ? '여행 계획으로 복원' : '지난 여행으로 이동';
  const rows = byId('rows');
  rows.replaceChildren();
  const preferences = [selected.date, selected.end,selected.city,selected.zone,selected.currency, selected.origin, selected.destination,
    {driving:'자동차',transit:'대중교통',walking:'도보'}[selected.transport],selected.solo && '혼밥 선호',selected.shortWalk && '짧은 도보 선호'];
  byId('trip-summary').textContent = preferences.filter(Boolean).join(' · ');
  const slots = selected.items.map(item=>item.date+' '+item.time);
  const conflicts = [...new Set(slots.filter((slot,i)=>slots.indexOf(slot)!==i))];
  byId('conflicts').textContent = conflicts.length ? '시간 중복 · '+conflicts.join(', ') : '';
  const day = byId('day');
  const sameTrip = selected === previousTrip;
  const before = sameTrip ? day.value : '';
  if (!sameTrip) {
    const form = byId('manual-stop-form');
    form.reset();
    form.elements.date.value = selected.date;
    byId('manual-stop').open = false;
  }
  previousTrip = selected;
  const dates = [...new Set(selected.items.map(item=>item.date).filter(Boolean))].sort();
  day.replaceChildren(new Option('전체 일정',''),...dates.map(date=>new Option(date,date)));
  day.value = dates.includes(before) ? before : '';
  const chronology = [...selected.items].sort((a,b) => (a.date+' '+a.time).localeCompare(b.date+' '+b.time));
  const numbers = new Map(chronology.map((item,index)=>[item,index+1]));
  const ordered = chronology.filter(item=>!day.value || item.date===day.value);
  setDetail(selected.region,ordered,true,numbers);
  addSegmentTools(ordered); bindForecast(ordered);
  for (const [index,item] of ordered.entries()) {
    const row = document.createElement('div');
    row.className = 'row';
    const focus = document.createElement('button');
    focus.textContent = numbers.get(item)+' · 지도 보기';
    focus.onclick = () => { setDetail(selected.region,ordered,true,numbers); focusStop(index); };
    row.append(focus);
    if (!item.locked) {
      const locate = document.createElement('button');
      locate.textContent = '지도에서 위치 지정';
      locate.onclick = () => {
        setDetail(selected.region,ordered,true,numbers);
        pickLocation = item;
        ui('map-message').textContent = map ? '이 장소의 위치를 지도에서 클릭하세요.' : '위치를 지정하려면 네이버지도를 연결하세요.';
        byId('canvas').scrollIntoView({block:'center'});
      };
      row.append(locate);
    }
    for (const [field, label, type] of [['date','방문일','date'],['time','시작 시각','time'],['name','장소','text'],['locked','고정','checkbox'],['result','방문 결과','select']]) {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const input = document.createElement(type === 'select' ? 'select' : 'input');
      if (type === 'select') for (const value of ['미기록','방문','건너뜀']) input.add(new Option(value,value));
      else input.type = type;
      if (field === 'locked') input.checked = item.locked; else input.value = item[field];
      input.required = type === 'date' || type === 'time';
      input.disabled = item.locked && ['date','time','name'].includes(field);
      input.onchange = () => { if (!input.reportValidity()) return; if (field === 'name' && !item.mapAdded) {delete item.coords; if (placeCoordinates[input.value]) item.coords = placeCoordinates[input.value];} item[field] = field === 'locked' ? input.checked : input.value; save(); draw(item); };
      wrapper.append(input);
      row.append(wrapper);
    }
    const endLabel = document.createElement('label');
    endLabel.textContent = '종료 시각';
    const endInput = document.createElement('input');
    endInput.type = 'time';
    endInput.required = true;
    endInput.disabled = item.locked;
    endInput.value = stopEnd(item).time;
    endInput.onchange = () => {
      endInput.setCustomValidity(endInput.value === item.time ? '시작 시각과 다른 종료 시각을 선택하세요.' : '');
      if (!endInput.reportValidity()) return;
      item.duration = (timeMinutes(endInput.value) - timeMinutes(item.time) + 1440) % 1440;
      save(); draw(item);
    };
    endLabel.append(endInput);
    row.insertBefore(endLabel, [...row.children].find(child => child.querySelector('input[type="time"]'))?.nextSibling || null);
    const transportLabel = document.createElement('label');
    transportLabel.textContent = '교통수단';
    const transportInput = document.createElement('select');
    transportInput.add(new Option('여행 기본값',''));
    for (const [value,label] of Object.entries({driving:'자동차',transit:'대중교통',walking:'도보'})) {
      transportInput.add(new Option(label,value));
    }
    transportInput.value = item.transport || '';
    transportInput.disabled = item.locked;
    transportInput.onchange = () => {
      item.transport = transportInput.value;
      save(); draw(item);
    };
    transportLabel.append(transportInput);
    row.append(transportLabel);
    const remove = document.createElement('button');
    remove.textContent = '장소 삭제';
    remove.disabled = item.locked;
    remove.onclick = () => { selected.items.splice(selected.items.indexOf(item),1); save(); draw(); };
    const alternatives = (examples[selected.region] || []).filter(name =>
      !selected.items.some(entry => entry.name === name) && !(selected.excluded || []).includes(name));
    if (!item.locked && alternatives.length) {
      const choices = document.createElement('select');
      choices.setAttribute('aria-label','교체 후보');
      alternatives.forEach(name => choices.add(new Option(name,name)));
      const apply = document.createElement('button');
      apply.textContent = '선택한 장소로 교체';
      apply.onclick = () => { item.name = choices.value; item.coords = placeCoordinates[item.name]; item.result = '미기록'; delete item.photo; delete item.driveFile; save(); draw(); };
      row.append(choices,apply);
    }
    if (item.name) {
      const link = document.createElement('a');
      link.href = 'https://map.naver.com/p/search/' + encodeURIComponent(item.name);
      link.textContent = '장소 지도'; link.target = '_blank'; link.rel = 'noopener';
      const transport = item.transport || selected.transport;
      const directions = document.createElement('a');
      directions.href = mapsLink(item,ordered[index-1] || (selected.origin && {name:selected.origin}),transport);
      directions.target = '_blank'; directions.rel = 'noopener';
      directions.textContent = '구글 길찾기';
      row.append(link,directions);
      const prior=ordered[index-1];
      if(prior?.date===item.date) addTravelTime(row,prior,item,transport);
      if(item===ordered.at(-1) && selected.destination){
        const onward=document.createElement('a');onward.textContent='최종 도착지 길찾기';
        onward.href=mapsLink({name:selected.destination},item,selected.transport);onward.target='_blank';onward.rel='noopener';row.append(onward);
      }
    }
    const photoLabel = document.createElement('label');
    photoLabel.textContent = '여행 사진';
    const upload = document.createElement('input');
    upload.type = 'file'; upload.accept = 'image/*';
    upload.onchange = async () => {
      const file = upload.files[0];
      if (!file) return;
      try {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 800 / Math.max(bitmap.width,bitmap.height));
        canvas.width = Math.max(1,Math.round(bitmap.width * scale));
        canvas.height = Math.max(1,Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
        bitmap.close();
        const previous = item.photo;
        item.photo = canvas.toDataURL('image/jpeg',0.72);
        if (!save()) { if (previous) item.photo = previous; else delete item.photo; }
        draw();
      } catch { byId('status').textContent = '사진을 읽을 수 없습니다. 다른 사진을 선택하세요.'; }
    };
    photoLabel.append(upload); row.append(photoLabel);
    if (item.photo) {
      const image = document.createElement('img');
      image.src = item.photo; image.alt = item.name + ' 여행 사진'; row.append(image);
    }
    if(item.mealSearch){
      const meal=document.createElement('a');meal.textContent='주변 혼밥 식당 찾기';meal.target='_blank';meal.rel='noopener';
      meal.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((selected.city || selected.region || selected.destination || '')+' 혼밥 식당');
      row.append(meal);
    }
    driveControls(row,item);
    row.append(remove);
    const summary=document.createElement('tr');
    summary.className='schedule-stop';
    const expand=document.createElement('button');expand.textContent='수정';
    const editRow=document.createElement('tr');editRow.hidden=editingItem!==item;
    editRow.insertCell().colSpan=7;editRow.cells[0].append(row);
    expand.setAttribute('aria-expanded',String(!editRow.hidden));
    expand.textContent=editRow.hidden?'수정':'닫기';
    expand.onclick=()=>{editRow.hidden=!editRow.hidden;expand.setAttribute('aria-expanded',String(!editRow.hidden));expand.textContent=editRow.hidden?'수정':'닫기';};
    summary.insertCell().append(expand);
    for(const value of [numbers.get(item),item.date,timeRange(item)])summary.insertCell().textContent=value;
    const place=document.createElement('button');place.className='place-link';place.textContent=item.name || '장소 입력';
    place.onclick=focus.onclick;summary.insertCell().append(place);
    summary.insertCell().textContent=({driving:'자동차',walking:'도보',transit:'대중교통'})[item.transport || selected.transport] || '미지정';
    summary.insertCell().textContent=item.result;
    rows.append(summary,editRow);
  }
}
byId('create').onsubmit = event => {
  event.preventDefault();
  const data = new FormData(event.target);
  const date = data.get('date');
  const foreign=data.get('scope')==='overseas';
  const region=foreign ? data.get('city').trim() : manualTripMode ? data.get('manualRegion').trim() : chosenCity;
  if(!manualTripMode && !foreign && !region){byId('map-message').textContent='시·도와 세부 도시를 먼저 선택하세요.';byId('province').focus();return;}
  if(foreign){try{new Intl.DateTimeFormat('ko',{timeZone:data.get('zone').trim()});}catch{byId('status').textContent='현지 시간대를 확인하세요. 예: Asia/Tokyo';return;}}
  if(data.get('end') && (Date.parse(data.get('end'))-Date.parse(date))/86400000>365){
    byId('status').textContent='한 여행은 최대 366일로 나누어 등록하세요.';return;
  }
  const excluded = new Set(String(data.get('omit') || '').split(',').map(s => s.trim()).filter(Boolean));
  if (data.has('skip')) for (const trip of trips) for (const item of trip.items) {
    if (item.result === '방문') excluded.add(item.name);
  }
  const candidates = (examples[region] || []).filter(name => !excluded.has(name));
  if (data.get('end') && data.get('end') < date) { byId('status').textContent='도착일은 출발일 이후로 선택하세요.'; return; }
  selected = {city:foreign?region:'',zone:foreign?data.get('zone').trim():'Asia/Seoul',currency:foreign?data.get('currency').toUpperCase():'KRW',id:crypto.randomUUID(),title:data.get('title'),date,region,end:data.get('end'),
    origin:data.get('origin'),destination:data.get('destination'),transport:data.get('transport'),solo:data.has('solo'),shortWalk:data.has('shortWalk'),excluded:[...excluded],done:false,
    items:manualTripMode ? [] : buildStops(data,candidates,excluded)};
  if (!manualTripMode && !selected.items.length) selected.items.push(stop(date));
  trips.unshift(selected); save(); draw(); byId('trip-options').open=false; navigatePage('planner');
  if (manualTripMode) {
    byId('manual-stop').open = true;
    byId('manual-stop-form').elements.place.focus();
  }
};
byId('add').onclick = () => { openPlaceSearch(); byId('add-place-panel').scrollIntoView({block:'center'}); };
byId('finish').onclick = () => { selected.done = !selected.done; save(); draw(); };
draw();


const province=byId('province'),cityChoice=byId('city-choice');
for(const region of Object.keys(cityPlaces))province.add(new Option(region,region));
function showRegion(region){
  byId('editor').hidden=true;
  byId('map-add').hidden=true;
  setDetail(region,[],false);
}
function selectArea(region){
  chosenCity='';
  province.value=region;
  cityChoice.replaceChildren(new Option('도시 선택',''));
  for(const city of Object.keys(cityPlaces[region] || {}))cityChoice.add(new Option(city,city));
  cityChoice.disabled=!region;
  byId('create').elements.scope.value='KR';
  byId('foreign-fields').disabled=true;byId('foreign-fields').hidden=true;
  setTripFormMode(manualTripMode);
  byId('recommend').disabled=true;
  byId('trip-options').open=false;
  showRegion(region);
}
function chooseCity(city){
  if(!city){selectArea(province.value);return;}
  chosenCity=city;cityChoice.value=city;
  byId('recommend').disabled=false;
  byId('trip-options').open=false;
  byId('map-add').hidden=true;byId('editor').hidden=true;
  setDetail(city,cityPlaces[province.value][city].map(name=>({name})),false);
  byId('map-message').textContent=city+' 선택됨 · 일정 추천을 눌러 여행 날짜를 선택하세요.';
}
function setTripFormMode(manual) {
  manualTripMode = manual;
  const form = byId('create');
  byId('trip-form-title').textContent = manual ? '여행 직접 만들기' : '여행 날짜 및 옵션';
  byId('create-trip-submit').textContent = manual ? '여행 만들기' : '추천 일정 보기';
  for (const label of form.querySelectorAll('[data-recommendation-option]')) {
    label.hidden = manual;
    label.querySelector('input').disabled = manual;
  }
  const showRegionInput = manual && form.elements.scope.value === 'KR';
  byId('manual-region-label').hidden = !showRegionInput;
  form.elements.manualRegion.disabled = !showRegionInput;
}
byId('create-manual').onclick = () => {
  const form = byId('create');
  if (!manualTripMode || !byId('trip-options').open) {
    form.elements.title.value = '';
    form.elements.manualRegion.value = chosenCity || province.value;
  }
  setTripFormMode(true);
  byId('trip-options').open = true;
  form.elements.title.focus();
};
byId('recommend').onclick = () => {
  const form = byId('create');
  setTripFormMode(false);
  byId('trip-options').open = true;
  form.elements.title.value = chosenCity + ' 여행';
  form.elements.date.focus();
};
const manualStopForm = byId('manual-stop-form');
manualStopForm.oninput = () => {
  manualStopForm.elements.end.setCustomValidity('');
  manualStopForm.elements.place.setCustomValidity('');
};
manualStopForm.onsubmit = event => {
  event.preventDefault();
  if (!selected) return;
  const fields = manualStopForm.elements;
  const name = fields.place.value.trim();
  const duration = (timeMinutes(fields.end.value) - timeMinutes(fields.start.value) + 1440) % 1440;
  fields.end.setCustomValidity(duration ? '' : '시작 시각과 다른 종료 시각을 선택하세요.');
  fields.place.setCustomValidity(name ? '' : '방문 장소를 입력하세요.');
  if (!manualStopForm.reportValidity()) return;
  const item = stop(fields.date.value,name,fields.start.value);
  item.duration = duration;
  if (fields.transport.value) item.transport = fields.transport.value;
  selected.items.push(item);
  byId('day').value = '';
  save();
  draw();
  fields.place.value = '';
  fields.place.focus();
};
province.onchange=()=>selectArea(province.value);
cityChoice.onchange=()=>chooseCity(cityChoice.value);
byId('nation').onclick=()=>selectArea('');
function appendMapStop(coords, name = '추가 장소 '+(selected.items.length+1)){
  const last=[...selected.items].sort((a,b)=>(a.date+' '+a.time).localeCompare(b.date+' '+b.time)).at(-1);
  const when=new Date((last?.date || selected.date)+'T'+(last?.time || '09:00')+':00Z');
  when.setUTCMinutes(when.getUTCMinutes() + (last ? stopDuration(last) : 0));
  const stamp=when.toISOString();
  selected.items.push({...stop(stamp.slice(0,10),name,stamp.slice(11,16)),coords,mapAdded:true});
  if(selected.end && stamp.slice(0,10)>selected.end)selected.end=stamp.slice(0,10);
  byId('day').value='';
  save();draw();
}
function openPlaceSearch() {
  closePlaceSearch();
  byId('add-place-panel').hidden = false;
  byId('add-place-query').focus();
}
byId('map-add').onclick = openPlaceSearch;
byId('add-place-close').onclick = closePlaceSearch;
byId('add-place-pin').onclick = () => {
  if (!map) {
    byId('add-place-status').textContent = '지도가 준비된 후 다시 눌러주세요.';
    return;
  }
  closePlaceSearch();
  pickLocation = 'append';
  byId('map-message').textContent = '추가할 위치를 지도에서 클릭하세요.';
};
byId('add-place-search').onsubmit = async event => {
  event.preventDefault();
  const trip = selected;
  const query = byId('add-place-query').value.trim();
  const status = byId('add-place-status');
  const list = byId('add-place-results');
  placeSearchRequest?.abort();
  list.replaceChildren();
  if (!query) return;
  const controller = new AbortController();
  placeSearchRequest = controller;
  status.textContent = '장소 검색 중…';
  try {
    const {places, limited} = await searchPlaces(query, trip, controller.signal);
    if (controller.signal.aborted || selected !== trip) return;
    for (const {name, address, coords} of places) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name + ' 추가';
      button.onclick = () => {
        if (selected === trip && tripView) appendMapStop(coords,name);
      };
      row.append(button);
      if (address) {
        const detail = document.createElement('span');
        detail.textContent = address;
        row.append(detail);
      }
      list.append(row);
    }
    status.textContent = limited
      ? (places.length ? '등록된 장소를 표시합니다. 외부 장소 검색에 연결하지 못했습니다.' : '장소 검색에 연결하지 못했습니다. 잠시 후 다시 검색하거나 지도에 직접 찍으세요.')
      : (places.length ? '추가할 장소를 선택하세요.' : '검색 결과가 없습니다. 시·군 이름이나 주소를 함께 입력해 보세요.');
  } finally {
    if (placeSearchRequest === controller) placeSearchRequest = null;
  }
};
selectArea('');
if (selected) draw();
startMaps();
byId('offline').onclick = () => {
  const lines = [selected.title,byId('trip-summary').textContent,'',...[...selected.items]
    .sort((a,b)=>(a.date+' '+a.time).localeCompare(b.date+' '+b.time))
    .map(item=>[item.date,timeRange(item),item.name,item.locked?'고정':'',item.result].filter(Boolean).join(' · '))];
  const url = URL.createObjectURL(new Blob(['\ufeff'+lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a'); link.href=url; link.download=selected.title+'-일정표.txt'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
};
byId('day').onchange = draw;
byId('search-open').onclick = () => {
  const place = byId('search-place').value.trim() || selected?.region || '';
  window.open('https://map.naver.com/p/search/'+encodeURIComponent(place+' '+byId('place-kind').value),'_blank','noopener');
};
byId('create').elements.scope.onchange=e=>{
  const foreign=e.target.value==='overseas';
  byId('foreign-fields').disabled=!foreign;byId('foreign-fields').hidden=!foreign;
  setTripFormMode(manualTripMode);
  if(foreign){showRegion('');return;}
  const city=chosenCity;
  selectArea(province.value);
  if(city) chooseCity(city);
  if(city || manualTripMode) byId('trip-options').open=true;
};
