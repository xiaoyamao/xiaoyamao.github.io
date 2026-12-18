/* Locally authored room control plane; APlayer owns all native traversal. */
'use strict';
(function(){
 const ENDPOINT='https://154.40.58.98:8452';
 const invite=new URLSearchParams(location.hash.slice(1));
 let credentials=invite.has('room')?{roomId:invite.get('room'),cap:invite.get('join'),memberId:''}:null;
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#room='))location.reload();});
let shareInvite=credentials?location.origin+'/music/#room='+encodeURIComponent(credentials.roomId)+'&join='+encodeURIComponent(credentials.cap):'';
 if(invite.has('room'))history.replaceState(null,'',location.pathname+location.search);
 function attach(){
 const music=window.liveMusic;if(!music){setTimeout(attach,50);return;}
 const ap=music.ap,a=ap.audio,$=s=>document.querySelector(s);
 const panel=document.createElement('details');panel.className='together-room';panel.id='together-panel';
 panel.innerHTML='<summary>一起听</summary><p>双人权限平等；多人房由房主控制。邀请链接持有者可加入，请私下分享。</p><div class="music-tools"><select id="room-type" aria-label="房间类型"><option value="pair">双人一起听</option><option value="group">多人房 · 房主控制</option></select><button id="room-create">创建一起听</button><button id="room-join" hidden>点击加入并开始收听</button><button id="room-share" hidden>复制邀请链接</button><button id="room-leave" hidden>退出一起听</button><button id="room-close" hidden>结束一起听</button></div><input id="room-invite" aria-label="邀请链接（复制失败时手动复制）" readonly hidden><p id="room-status" role="status">独自收听 · 不自动播放</p>';
 $('.now-card').after(panel);
 let ws=null,state=null,role=null,solo=null,offset=0,samples=[],pings=new Map(),timer=null,suppress=false,leaving=false,reconnect=null,commitTimer=null,lastSeek=0,share=shareInvite,pending=false,blocked=false,blockedDisconnects=0;
 const api=window.listenTogether={active:false,canControl:false,get state(){return state;},get offset(){return offset;},get rtt(){return samples[0]?.rtt||0;}};
 const report=text=>{$('#room-status').textContent=text;};
 function send(data){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data));}
 function serverNow(){return performance.now()+offset;}
 function target(s=state){return s.positionAtAnchor+(s.paused?0:Math.max(0,serverNow()-s.anchorServerMonoMs)/1000);}
 function guard(fn){suppress=true;try{fn();}finally{setTimeout(()=>{suppress=false;},100);}}
 function controls(){
 const readonly=api.active&&!api.canControl;
 for(const selector of ['#sound','#next-track','#mode','#rebuild','#queue button','#stations input','#stations button'])for(const el of document.querySelectorAll(selector))el.disabled=readonly;
 // Native volume remains available; native seek, list, next, pause are readonly for group followers.
 for(const el of document.querySelectorAll('.aplayer-pic,.aplayer-bar-wrap,.aplayer-icon-back,.aplayer-icon-play,.aplayer-icon-forward,.aplayer-list li,.aplayer-icon-loop,.aplayer-icon-order'))el.style.pointerEvents=readonly?'none':'';
 $('#room-create').hidden=api.active;$('#room-type').hidden=api.active;$('#room-join').hidden=(api.active&&!blocked)||!credentials;
 for(const id of ['share','leave'])$('#room-'+id).hidden=!api.active;
 $('#room-close').hidden=!api.active||!api.canControl;
 }
 let intentUntil=0;
 function sync(force=false){
 if(performance.now()<intentUntil)return;
 if(!state||!api.active||samples.length<3||serverNow()<state.executeAtServerMs)return;
 const t=target();
 guard(()=>{
  if(music.current()!==state.trackId||JSON.stringify(music.roomSnapshot().queueIDs)!==JSON.stringify(state.queueIDs))music.roomInstall(state);
  const drift=t-a.currentTime;
  if(a.readyState>=1&&(force||Math.abs(drift)>.9&&performance.now()-lastSeek>=5000)){
   ap.seek(Math.min(t,Number.isFinite(a.duration)?Math.max(0,a.duration-.02):t));lastSeek=performance.now();
  }
  a.preservesPitch=true;
  a.playbackRate=!state.paused&&Math.abs(drift)>.15?Math.max(.98,Math.min(1.02,1+drift*.02)):1;
  if(state.paused){if(!a.paused)ap.pause();}
  else if(a.paused&&!blocked)a.play().catch(()=>{blocked=true;controls();report('需要点击“点击加入并开始收听”允许声音');});
 });
 controls();
 }
 function receive(s,force=false){
 if(state&&s.epoch===state.epoch&&s.revision<state.revision)return;
 const changed=!state||s.revision!==state.revision||s.epoch!==state.epoch;
 state=s;api.canControl=role==='host'||s.roomType==='pair';
 if(changed||force){clearTimeout(timer);guard(()=>music.roomInstall(s));timer=setTimeout(()=>sync(true),Math.max(0,s.executeAtServerMs-serverNow()));}
 controls();
 }
 function ping(){const id=crypto.randomUUID();pings.set(id,performance.now());if(pings.size>10)pings.delete(pings.keys().next().value);send({type:'ping',id});}
 function connect(){
 leaving=false;clearTimeout(reconnect);clearTimeout(timer);samples=[];pings.clear();
 ws=new WebSocket(ENDPOINT.replace('https:','wss:')+'/ws');
 ws.onopen=()=>send({type:'auth',...credentials});
 ws.onmessage=event=>{
 const msg=JSON.parse(event.data);
 if(msg.type==='ready'){
  role=msg.role;credentials.memberId=msg.memberId;sessionStorage.setItem('music-room-session',JSON.stringify({...credentials,share}));
  api.active=true;for(let i=0;i<5;i++)setTimeout(ping,i*100);controls();
 }else if(msg.type==='clockProbe'){send({type:'clockEcho',id:msg.id});
 }else if(msg.type==='pong'){
  const start=pings.get(msg.id);if(start===undefined)return;pings.delete(msg.id);const end=performance.now(),rtt=end-start;
  samples.push({rtt,offset:msg.serverMonoMs-(start+end)/2});samples.sort((x,y)=>x.rtt-y.rtt);samples=samples.slice(0,5);
  const values=samples.slice(0,3).map(x=>x.offset).sort((x,y)=>x-y);offset=values[Math.floor(values.length/2)];if(samples.length===3)sync(true);
 }else if(msg.type==='state'){
  pending=false;receive(msg.state);report((msg.state.roomType==='pair'?'双人 · 权限平等':role==='host'?'多人房 · 房主':'多人房 · 跟随收听')+' · '+msg.members+' 人 · 缓冲 '+msg.buffering+' · RTT '+Math.round(samples[0]?.rtt||0)+'ms');
 }else if(msg.type==='error'){
  pending=false;receive(msg.state,true);report('操作冲突或无权限，已恢复服务器状态；请重试。');
 }else if(msg.type==='ended'){leave();report('一起听已结束 · 已恢复本地队列，暂停播放');}
 };
 ws.onclose=()=>{if(leaving)return;a.pause();blockedDisconnects++;if(blockedDisconnects>=4){leave();report('房间已结束、席位已占用或权限失效 · 本地队列暂停');return;}report('连接断开 · 暂停等待重连');reconnect=setTimeout(connect,2500);};
 }
 function leave(){
 leaving=true;clearTimeout(reconnect);clearTimeout(timer);clearTimeout(commitTimer);ws?.close();ws=null;
 api.active=false;api.canControl=false;state=null;role=null;pending=false;a.playbackRate=1;sessionStorage.removeItem('music-room-session');
 if(solo)guard(()=>{music.roomInstall({...solo,paused:true});ap.pause();ap.seek(solo.positionAtAnchor);});
 credentials=null;controls();report('已退出 · 本地队列暂停');
 }
 function commit(){
 if(!api.active||!api.canControl||!state)return;
 intentUntil=performance.now()+300;
 const baseRevision=state.revision;
 clearTimeout(commitTimer);commitTimer=setTimeout(()=>{
  if(pending||!state)return;
  const local=music.roomSnapshot();
  // Present state is a user intent; server projects it onto a future shared anchor.
  pending=true;send({type:'command',commandId:crypto.randomUUID(),revision:baseRevision,state:local});
 },80);
 }
 // Capture user intent, not media feedback (seeks/rate correction/canplay never rebroadcast).
 document.addEventListener('click',event=>{
  if(!api.active||!api.canControl)return;
  if(event.target.closest('#sound,#next-track,#rebuild,#queue button,.aplayer-pic,.aplayer-icon-play,.aplayer-icon-forward,.aplayer-icon-back,.aplayer-list li,.aplayer-bar-wrap'))setTimeout(commit,0);
 },true);
 document.addEventListener('drop',event=>{if(api.active&&!api.canControl&&event.target.closest('#queue')){event.preventDefault();event.stopImmediatePropagation();}else if(api.active)setTimeout(commit,0);},true);
 document.addEventListener('change',event=>{if(event.target.closest('#mode,#stations'))setTimeout(commit,0);},true);
 document.addEventListener('mouseup',event=>{if(event.target.closest('.aplayer-bar-wrap'))setTimeout(commit,0);},true);
 // Capture before native ended handlers. Pair/group controller uses APlayer's own next,
 // expected revision serializes simultaneous pair transitions; followers never advance.
 let lastEndedRevision=-1;
 api.onEnded=event=>{
  if(!api.canControl||!state||pending||lastEndedRevision===state.revision){event.stopImmediatePropagation();ap.pause();return true;}
  lastEndedRevision=state.revision;intentUntil=performance.now()+300;setTimeout(commit,0);return false;
 };
 for(const event of ['canplay','loadedmetadata'])a.addEventListener(event,()=>{if(api.active)sync(false);});
 a.addEventListener('waiting',()=>{if(api.active)send({type:'status',buffering:true});});
 a.addEventListener('playing',()=>{if(api.active)send({type:'status',buffering:false});});
 setInterval(()=>{if(api.active){ping();sync();}},10000);
 setInterval(()=>{if(api.active)sync();},1000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&api.active){ping();sync(true);}});
 $('#room-create').onclick=async()=>{
  if(!music.current()){report('请先选择歌曲');return;}
  solo=music.roomSnapshot();
  try{
   const response=await fetch(ENDPOINT+'/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roomType:$('#room-type').value,state:solo})});
   if(!response.ok)throw Error('创建失败（频率/容量/网络）');
   const room=await response.json();credentials={roomId:room.roomId,cap:room.hostCap,memberId:''};share=location.origin+'/music/#room='+room.roomId+'&join='+room.joinCap;
   connect();panel.open=true;
  }catch(error){report(error.message);}
 };
 $('#room-join').onclick=()=>{if(api.active){blocked=false;a.play().then(()=>sync(true)).catch(()=>{blocked=true;controls();});return;}solo=music.roomSnapshot();a.play().then(()=>a.pause()).catch(()=>{});connect();};
 $('#room-leave').onclick=leave;
 $('#room-close').onclick=()=>{if(confirm('结束这个房间的一起听？所有人将恢复本地队列并暂停。'))send({type:'close'});};
 $('#room-share').onclick=async()=>{const input=$('#room-invite');input.value=share;input.hidden=false;try{await navigator.clipboard.writeText(share);report('邀请链接已复制；请私下分享');}catch(_){input.select();report('请手动复制邀请链接');}};
 if(!credentials){try{const previous=JSON.parse(sessionStorage.getItem('music-room-session'));if(previous){credentials={roomId:previous.roomId,cap:previous.cap,memberId:previous.memberId};share=previous.share;}}catch(_){}}
 if(credentials){panel.open=true;report('邀请已就绪 · 点击加入并开始收听');}
 controls();
 new MutationObserver(()=>{if(api.active&&!api.canControl)controls();}).observe($('#queue'),{childList:true});
 }
 attach();
})();
