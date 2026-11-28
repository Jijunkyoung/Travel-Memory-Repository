let driveToken = '';
let driveExpiry = 0;
let driveEpoch = 0;
let loadingIdentity;
const driveActive = () => !!driveToken && Date.now()<driveExpiry;
function clearDrive(){
  driveEpoch++;
  driveToken='';driveExpiry=0;
  byId('drive-status').textContent='연결 해제됨';
  byId('drive-disconnect').hidden=true;
}
async function connectDrive(){
  if(!accountConfig.driveClientId){byId('drive-status').textContent='운영자 Google Drive OAuth 설정 대기';return;}
  const epoch=driveEpoch;
  try{
    if(!window.google?.accounts?.oauth2){
      loadingIdentity ||= new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';
        script.onload=resolve;script.onerror=reject;document.head.append(script);
      });
      await loadingIdentity;
    }
    if(epoch!==driveEpoch)return;
    const auth=google.accounts.oauth2.initTokenClient({
      client_id:accountConfig.driveClientId,scope:'https://www.googleapis.com/auth/drive.file',
      callback:result=>{
        if(epoch!==driveEpoch)return;
        if(!result.access_token){byId('drive-status').textContent='권한 승인이 필요합니다.';return;}
        driveToken=result.access_token;driveExpiry=Date.now()+Number(result.expires_in)*1000;
        byId('drive-status').textContent='연결됨 · 업로드할 원본 사진을 선택하세요.';
        byId('drive-disconnect').hidden=false;
      },
      error_callback:()=>{if(epoch===driveEpoch)byId('drive-status').textContent='연결을 완료하지 못했습니다. 다시 시도하세요.';}
    });
    auth.requestAccessToken();
  }catch{loadingIdentity=null;byId('drive-status').textContent='Google 연결 실패 · 다시 시도하세요.';}
}
function driveControls(row,item){
  const trip=selected;
  const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/*';
  const details=document.createElement('details');
  const summary=document.createElement('summary');summary.textContent='Drive 원본 사진';
  const upload=document.createElement('button');upload.textContent='선택한 원본 업로드';
  const progress=document.createElement('span');progress.setAttribute('role','status');
  details.append(summary,fileInput,upload,progress);
  if(item.driveFile?.id){
    const link=document.createElement('a');link.textContent='저장한 원본 열기';
    link.href='https://drive.google.com/open?id='+encodeURIComponent(item.driveFile.id);
    link.target='_blank';link.rel='noopener';details.append(link);
  }
  upload.onclick=async()=>{
    if(!driveActive()){progress.textContent='먼저 Google Drive 연결을 선택하세요.';return;}
    const file=fileInput.files[0];
    if(!file || !file.type.startsWith('image/')){progress.textContent='이미지 파일을 선택하세요.';return;}
    const epoch=driveEpoch;
    upload.disabled=true;progress.textContent='업로드 중…';
    try{
      // Reserve a Drive ID so a retry after a lost response cannot create a duplicate.
      if(!upload.dataset.fileId){
        const r=await fetch('https://www.googleapis.com/drive/v3/files/generateIds?count=1',{headers:{Authorization:'Bearer '+driveToken}});
        if(!r.ok)throw Error();
        upload.dataset.fileId=(await r.json()).ids[0];
      }
      if(epoch!==driveEpoch)return;
      const id=upload.dataset.fileId;
      const boundary='travel-'+crypto.randomUUID();
      const payload=new Blob([
        '--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',
        JSON.stringify({id,name:file.name}),
        '\r\n--'+boundary+'\r\nContent-Type: '+file.type+'\r\n\r\n',file,'\r\n--'+boundary+'--'
      ],{type:'multipart/related; boundary='+boundary});
      const response=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{
        method:'POST',headers:{Authorization:'Bearer '+driveToken},body:payload
      });
      if(!response.ok && response.status!==409)throw Error();
      if(epoch!==driveEpoch || !trips.includes(trip) || !trip.items.includes(item))return;
      item.driveFile={id,name:file.name};save();draw();
    }catch{progress.textContent='업로드 실패 · 연결을 확인하고 같은 파일로 다시 시도하세요.';}
    finally{upload.disabled=false;}
  };
  fileInput.onchange=()=>{delete upload.dataset.fileId;};
  row.append(details);
}
