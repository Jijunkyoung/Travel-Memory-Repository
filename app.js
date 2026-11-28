const byId = id => document.getElementById(id);
const key = 'travel-memory-v1';
let trips = [];
let usable = true;
try { trips = JSON.parse(localStorage.getItem(key) || '[]'); if (!Array.isArray(trips)) throw Error(); }
catch { usable = false; byId('status').textContent = '저장 자료를 열 수 없습니다. 브라우저 저장 설정을 확인하세요.'; }
let selected = trips[0];
const examples = { '밀양':['영남루','밀양아리랑대공원'], '경주':['대릉원','동궁과 월지'] };
function save() {
  try { if (!usable) throw Error(); localStorage.setItem(key, JSON.stringify(trips)); byId('status').textContent = '이 브라우저에 저장됨'; }
  catch { byId('status').textContent = '저장 실패. 창을 닫으면 변경 사항이 사라질 수 있습니다.'; }
}
function stop(date, name='', time='09:00') { return {date,name,time,locked:false,result:'미기록'}; }
function draw() {
  const list = byId('list');
  list.replaceChildren();
  for (const trip of trips) {
    const button = document.createElement('button');
    button.textContent = (trip.done ? '지난 여행 · ' : '계획 · ') + trip.title;
    button.onclick = () => { selected = trip; draw(); };
    list.append(button);
  }
  if (!trips.length) list.textContent = '저장된 여행이 없습니다.';
  byId('editor').hidden = !selected;
  if (!selected) return;
  byId('heading').textContent = selected.title;
  byId('finish').textContent = selected.done ? '여행 계획으로 복원' : '지난 여행으로 이동';
  const rows = byId('rows');
  rows.replaceChildren();
  for (const item of selected.items) {
    const row = document.createElement('div');
    row.className = 'row';
    for (const [field, label, type] of [['date','방문일','date'],['time','시각','time'],['name','장소','text'],['locked','고정','checkbox'],['result','방문 결과','select']]) {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const input = document.createElement(type === 'select' ? 'select' : 'input');
      if (type === 'select') for (const value of ['미기록','방문','건너뜀']) input.add(new Option(value,value));
      else input.type = type;
      if (field === 'locked') input.checked = item.locked; else input.value = item[field];
      input.disabled = item.locked && ['date','time','name'].includes(field);
      input.onchange = () => { item[field] = field === 'locked' ? input.checked : input.value; save(); if (field === 'locked') draw(); };
      wrapper.append(input);
      row.append(wrapper);
    }
    const remove = document.createElement('button');
    remove.textContent = '장소 삭제';
    remove.disabled = item.locked;
    remove.onclick = () => { selected.items.splice(selected.items.indexOf(item),1); save(); draw(); };
    row.append(remove);
    rows.append(row);
  }
}
byId('create').onsubmit = event => {
  event.preventDefault();
  const data = new FormData(event.target);
  const date = data.get('date');
  selected = {title:data.get('title'),date,done:false,items:(examples[data.get('region')] || ['']).map((name,i) => stop(date,name,i ? '14:00':'09:00'))};
  trips.unshift(selected); save(); draw();
};
byId('add').onclick = () => { selected.items.push(stop(selected.items.at(-1)?.date || selected.date)); save(); draw(); };
byId('finish').onclick = () => { selected.done = !selected.done; save(); draw(); };
draw();
