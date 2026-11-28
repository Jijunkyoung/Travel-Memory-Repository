function buildStops(data,candidates,excluded) {
  const start=data.get('date');
  const finish=data.get('end') || start;
  const places=[...new Set(candidates)].filter(name=>!excluded.has(name));
  // Compare only places with known coordinates. Preserve catalog order for ties.
  if(data.has('shortWalk') && places.length>1){
    for(let i=1;i<places.length;i++){
      const anchor=placeCoordinates[places[i-1]];
      if(!anchor)continue;
      const distance=name=>{
        const point=placeCoordinates[name];
        if(!point)return Infinity;
        const x=(point[1]-anchor[1])*Math.cos(anchor[0]*Math.PI/180);
        return x*x+(point[0]-anchor[0])**2;
      };
      let nearest=i;
      for(let j=i+1;j<places.length;j++)if(distance(places[j])<distance(places[nearest]))nearest=j;
      [places[i],places[nearest]]=[places[nearest],places[i]];
    }
  }
  const items=[];
  const dailyLimit=data.has('shortWalk') ? 1 : 2;
  let cursor=0;
  for(let date=start;date<=finish;){
    for(let n=0;n<dailyLimit && cursor<places.length;n++)items.push(stop(date,places[cursor++],n?'14:00':'09:00'));
    if(data.has('solo'))items.push({...stop(date,'혼밥 식당 선택','12:00'),mealSearch:true});
    if(date===finish)break;
    const next=new Date(date+'T00:00:00Z');
    next.setUTCDate(next.getUTCDate()+1);
    date=next.toISOString().slice(0,10);
    if(cursor>=places.length && !data.has('solo'))break;
  }
  return items;
}
let forecastRequest;
function bindForecast(ordered){
  forecastRequest?.abort();
  const label=byId('forecast-result');label.textContent='';
  const button=byId('forecast');button.disabled=false;
  button.onclick=async()=>{
    const item=ordered.find(i=>positionFor(i));
    if(!item){label.textContent='이 날짜의 장소에 지도 위치를 먼저 지정하세요.';return;}
    const [latitude,longitude]=positionFor(item);
    const day=item.date;
    const controller=new AbortController();forecastRequest=controller;
    button.disabled=true;
    label.textContent='예보 확인 중…';
    const timer=setTimeout(()=>controller.abort(),10000);
    try{
      const params=new URLSearchParams({latitude,longitude,timezone:'auto',daily:'precipitation_probability_max',forecast_days:'16'});
      const response=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal:controller.signal});
      if(!response.ok)throw Error();
      const {daily}=await response.json();
      if(controller.signal.aborted)return;
      const chance=daily.precipitation_probability_max[daily.time.indexOf(day)];
      if(!Number.isFinite(chance)){label.textContent=day+' · 제공되는 예보 기간 밖이거나 자료가 없습니다.';return;}
      label.textContent=day+' '+item.name+' · 일 최고 강수확률 '+chance+'% · Open-Meteo';
      if(chance>=60){
        const sameDay=ordered.map((stop,i)=>stop.date===day?i:-1).filter(i=>i>=0);
        byId('range-first').selectedIndex=sameDay[0];byId('range-last').selectedIndex=sameDay.at(-1);
        byId('rain-mode').checked=true;
        byId('preview-range').click();
        label.textContent+=' · 실내 변경안을 확인하세요.';
      }
    }catch{if(forecastRequest===controller)label.textContent='예보 조회 실패 · 실내 후보를 직접 선택할 수 있습니다.';}
    finally{clearTimeout(timer);if(forecastRequest===controller)button.disabled=false;}
  };
}
