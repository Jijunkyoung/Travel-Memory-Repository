// Indoor alternatives by area. Users select the weather scenario explicitly.
const indoorPlaces = {
  서울:['국립중앙박물관','국립고궁박물관'],부산:['부산박물관','국립해양박물관'],
  대구:['국립대구박물관','대구미술관'],인천:['인천시립박물관','짜장면박물관'],
  광주:['국립광주박물관','광주시립미술관'],대전:['국립중앙과학관','대전시립미술관'],
  울산:['울산박물관','장생포고래박물관'],세종:['국립조세박물관','국립어린이박물관'],
  경기:['경기도박물관','수원화성박물관'],강원:['국립춘천박물관','국립산악박물관'],
  충북:['국립청주박물관','청주고인쇄박물관'],충남:['국립공주박물관','국립부여박물관'],
  전북:['국립전주박물관','국립익산박물관'],전남:['국립나주박물관','국립해양유물전시관'],
  경북:['국립경주박물관','경주솔거미술관'],경남:['밀양시립박물관','국립김해박물관'],
  제주:['국립제주박물관','제주민속자연사박물관'],밀양:['밀양시립박물관'],경주:['국립경주박물관','경주솔거미술관']
};
function addSegmentTools(ordered) {
  const first = byId('range-first'), last = byId('range-last');
  for (const select of [first,last]) {
    select.replaceChildren(...ordered.map((item,i)=>new Option((i+1)+'. '+item.time+' '+item.name,String(i))));
  }
  last.selectedIndex=ordered.length-1;
  const view=byId('proposal');
  function clear(){view.replaceChildren();}
  clear();
  first.onchange=last.onchange=byId('rain-mode').onchange=clear;
  byId('preview-range').onclick=()=>{
    clear();
    if (!ordered.length || first.selectedIndex>last.selectedIndex) {
      view.textContent='시작과 끝 장소를 순서대로 선택하세요.'; return;
    }
    const indoor=indoorPlaces[selected.region] || [];
    const pool=byId('rain-mode').checked ? indoor : [...(examples[selected.region] || []),...indoor];
    const used=new Set([...selected.items.map(i=>i.name),...(selected.excluded || [])]);
    const changes=[];
    for(const item of ordered.slice(first.selectedIndex,last.selectedIndex+1)){
      const candidate=pool.find(name=>!used.has(name));
      const preserve=item.mealSearch || item.locked || item.photo || item.driveFile || item.result==='방문';
      const row=document.createElement('p');
      if(preserve || !candidate) row.textContent=item.date+' '+item.time+' · '+item.name+(preserve?' (기존 기록 유지)':' (남은 후보 없음)');
      else {
        row.textContent=item.date+' '+item.time+' · '+item.name+' → '+candidate;
        used.add(candidate); changes.push({item,candidate});
      }
      view.append(row);
    }
    if(changes.length){
      const apply=document.createElement('button'); apply.textContent='변경 적용';
      apply.onclick=()=>{
        for(const {item,candidate} of changes){
          item.name=candidate; item.coords=placeCoordinates[candidate]; item.result='미기록';
        }
        save();draw();
      };
      view.append(apply);
    }
    const cancel=document.createElement('button');cancel.textContent='취소';cancel.onclick=clear;view.append(cancel);
  };
}

let nextRequestTime=0;
function addTravelTime(row,start,end,transport){
  if(!start || !positionFor(start) || !positionFor(end) || transport==='transit')return;
  const lookup=document.createElement('button');
  lookup.textContent='이전 장소에서 이동시간 조회';
  const result=document.createElement('span');
  result.setAttribute('role','status');
  lookup.onclick=async()=>{
    if(Date.now()<nextRequestTime){result.textContent='잠시 후 다시 조회하세요.';return;}
    nextRequestTime=Date.now()+1100;
    lookup.disabled=true;result.textContent='경로 조회 중…';
    const walk=transport==='walking';
    const pair=[start,end].map(item=>positionFor(item).slice().reverse().join(',')).join(';');
    const endpoint='https://routing.openstreetmap.de/routed-'+(walk?'foot':'car')+'/route/v1/'+(walk?'foot':'driving')+'/'+pair;
    try{
      const response=await fetch(endpoint+'?overview=false',{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error();
      const data=await response.json();const route=data.routes?.[0];
      if(data.code!=='Ok' || !Number.isFinite(route?.duration) || !Number.isFinite(route.distance))throw Error();
      result.textContent=(walk?'도보':'자동차')+' 약 '+Math.ceil(route.duration/60)+'분 · '+(route.distance/1000).toFixed(1)+' km · OSRM / OpenStreetMap';
    } catch {result.textContent='경로 조회 실패 · 구글 길찾기로 확인하세요.';}
    finally{lookup.disabled=false;}
  };
  row.append(lookup,result);
}
