const memberMode = () => !!accountId;
let client;
let accountId = null;
let accountEpoch = 0;
let writing = false;
const deletedTripIds = new Set();
let mode = 'login';
let ready = false;
const accountNote = text => { byId('account-note').textContent = text; };
const redirect = location.origin + location.pathname;
function enterMode(nextMode) {
  mode = nextMode;
  byId('account-dialog').showModal();
  byId('auth-title').textContent = mode === 'signup' ? '회원가입' : '로그인';
  byId('auth-submit').textContent = byId('auth-title').textContent;
  byId('password').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  byId('auth-info').textContent = client ? '' : '회원 서비스 연결 준비 중입니다. 현재 일정은 이 브라우저에 저장할 수 있습니다.';
  byId('auth-submit').disabled = !client;
  byId('google-login').disabled = byId('naver-login').disabled = !client;
}
function guestTrips() {
  return JSON.parse(localStorage.getItem(key) || '[]');
}
async function changeAccount(session) {
  const id = session?.user.id || null;
  if (id === accountId && ready) return;
  ready = false;
  const epoch = ++accountEpoch;
  clearDrive();
  accountId = id;
  deletedTripIds.clear();
  trips = []; selected = undefined; draw(); selectArea('');
  byId('logout').hidden = !id;
  byId('signup').hidden = byId('login').hidden = !!id;
  byId('import-trips').hidden = !id;
  byId('create').inert = true;
  try {
    let loaded;
    if (id) {
      const {data,error} = await client.from('travel_journals').select('id,body,revision').eq('owner',id);
      if (error) throw error;
      loaded = data.map(row=>({...row.body,id:row.id,revision:row.revision}));
    } else loaded = guestTrips();
    if (epoch !== accountEpoch) return;
    for (const trip of loaded) if (trip.deleted) deletedTripIds.add(trip.id);
    trips = loaded.filter(trip => !trip.deleted); selected = trips[0]; ready = true; draw();
    accountNote(id ? session.user.email+' · 회원 일정' : '비회원 · 이 브라우저에 저장');
  } catch {
    if (epoch === accountEpoch) accountNote('일정을 불러오지 못했습니다. 연결을 확인한 뒤 새로고침하세요.');
  } finally {
    if (epoch === accountEpoch) byId('create').inert = !ready;
  }
}
async function persistTrip(trip) {
  const {id,revision,...body} = trip;
  const query = revision
    ? client.from('travel_journals').update({body,revision:revision+1}).eq('owner',accountId).eq('id',id).eq('revision',revision)
    : client.from('travel_journals').insert({id,body});
  const {data,error} = await query.select('revision').single();
  if (error || !data) throw Error('저장 실패 · 연결 상태 또는 다른 기기에서 수정한 내역을 확인하세요.');
  trip.revision = data.revision;
}
async function hideMemberTrip(trip) {
  if (!ready || writing) {
    byId('status').textContent = '진행 중인 저장이 끝난 뒤 다시 삭제하세요.';
    return false;
  }
  if (!trip.revision) return true;
  const epoch = accountEpoch;
  writing = true;
  try {
    // Keep a tombstone so stale editors and imports cannot recreate this record.
    const {error, data} = await client.from('travel_journals')
      .update({body:{deleted:true},revision:trip.revision+1})
      .eq('owner',accountId).eq('id',trip.id).eq('revision',trip.revision)
      .select('id').single();
    if (error || !data) throw Error();
    if (epoch === accountEpoch) deletedTripIds.add(trip.id);
    return true;
  } finally {
    writing = false;
  }
}
async function saveCurrent() {
  if (!selected || writing) return;
  selected.id ||= crypto.randomUUID();
  if (!accountId) {
    if (save()) byId('status').textContent = selected.title+' · 여행 일정을 이 브라우저에 저장했습니다.';
    return;
  }
  if (!ready) return;
  const epoch = accountEpoch;
  writing = true;
  byId('editor').inert = true;
  try { await persistTrip(selected); if (epoch===accountEpoch) byId('status').textContent = '회원 계정에 저장했습니다.'; }
  catch(e) { if (epoch===accountEpoch) byId('status').textContent = e.message; }
  finally { writing = false; byId('editor').inert = false; }
}
byId('save-trip').onclick = saveCurrent;
byId('signup').onclick = ()=>enterMode('signup');
byId('login').onclick = ()=>enterMode('login');
byId('auth-close').onclick = ()=>byId('account-dialog').close();
byId('account-dialog').onclose = ()=>{ byId('password').value=''; };
byId('auth-form').onsubmit = async e => {
  e.preventDefault();
  if (!client) return;
  const credentials = {email:byId('email').value.trim(),password:byId('password').value};
  byId('auth-submit').disabled = true;
  try {
    const result = mode==='signup' ? await client.auth.signUp({...credentials,options:{emailRedirectTo:redirect}}) : await client.auth.signInWithPassword(credentials);
    if (result.error) throw result.error;
    byId('password').value='';
    if (result.data.session) byId('account-dialog').close();
    else byId('auth-info').textContent='받은편지함이나 스팸함에서 가입 확인 메일을 확인하세요.';
  } catch (error) {
    const messages = {
      email_address_not_authorized: '현재 이 주소로 확인 메일을 보낼 수 없습니다. 설정할 일에서 이메일 발송 설정을 확인하세요.',
      over_email_send_rate_limit: '메일 발송 제한에 걸렸습니다. 잠시 후 다시 시도하세요.',
      email_not_confirmed: '가입 확인 메일의 링크를 먼저 열어 주세요.',
      signup_disabled: '현재 회원가입이 닫혀 있습니다.',
      validation_failed: '이메일 주소와 입력값을 확인하세요.'
    };
    byId('auth-info').textContent = messages[error.code] || error.message || '회원 서비스에 연결하지 못했습니다.';
  }
  finally { byId('auth-submit').disabled=false; }
};
async function socialLogin(provider) {
  const {error} = await client.auth.signInWithOAuth({provider,options:{redirectTo:redirect}});
  if (error) byId('auth-info').textContent=error.message;
};
byId('google-login').onclick=()=>socialLogin('google');
byId('naver-login').onclick = () => {
  if (accountConfig.naverLoginEnabled === true) return socialLogin('custom:naver');
  const link = document.createElement('a');
  link.href = '#setup';
  link.textContent = '설정할 일';
  link.onclick = () => {
    byId('account-dialog').close();
    navigatePage('setup');
  };
  byId('auth-info').replaceChildren('네이버 로그인을 사용하려면 인증 제공자 연결이 필요합니다. ',link);
};
byId('logout').onclick = async () => {
  const {error} = await client.auth.signOut({scope:'local'});
  if (error) accountNote('로그아웃 실패 · 다시 시도하세요.');
};
byId('import-trips').onclick = async () => {
  if (!ready || writing || !accountId) return;
  const epoch = accountEpoch;
  writing = true;
  try {
    const drafts = guestTrips();
    drafts.forEach(t => { t.id ||= crypto.randomUUID(); });
    localStorage.setItem(key,JSON.stringify(drafts));
    let count = 0;
    for (const draft of drafts) {
      if (epoch!==accountEpoch) return;
      if (deletedTripIds.has(draft.id) || trips.some(t=>t.id===draft.id)) continue;
      const copy=structuredClone(draft); delete copy.revision;
      await persistTrip(copy);
      if (epoch!==accountEpoch) return;
      trips.push(copy); count++;
    }
    selected ||= trips[0]; draw(); accountNote(count+'개 기기 일정 가져옴');
  } catch { if (epoch===accountEpoch) accountNote('가져오기 실패 · 다시 시도하세요.'); }
  finally { writing=false; }
};
async function initAccount() {
  if (!accountConfig.url || !accountConfig.publishableKey) { ready=true; return; }
  try {
    const {createClient} = await import('https://esm.sh/@supabase/supabase-js@2.49.8');
    client = createClient(accountConfig.url,accountConfig.publishableKey,{auth:{storageKey:'travel-member-session',flowType:'pkce'}});
    client.auth.onAuthStateChange((_event,session)=>setTimeout(()=>changeAccount(session),0));
  } catch { accountNote('회원 서비스 연결 실패 · 기기 저장 가능'); }
}
initAccount();
byId('drive-connect').onclick=connectDrive;
byId('drive-disconnect').onclick=()=>{
  const token=driveToken;
  clearDrive();
  if(token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token,()=>{});
};
