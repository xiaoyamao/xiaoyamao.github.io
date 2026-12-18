/* Bridge the existing live iframe to a viewport-level text-only lyric view. */
(()=>{'use strict';
const frame=document.querySelector('[data-live-music] iframe');if(!frame||location.pathname!='/weiqi/live/')return;
const origin=location.origin;let session=null,latest=null;
const view=createLyricsView(action=>{if(!session)return;if(action==='close'){view.hide();if(latest)latest.visible=false;}frame.contentWindow.postMessage({type:'music-lyrics-action',version:2,session,action},origin);},'music-lyrics-host-position-v2');
window.addEventListener('message',event=>{
 if(event.origin!==origin||event.source!==frame.contentWindow)return;
 const d=event.data;if(!d||d.version!==2||typeof d.session!=='string'||!/^[\w-]{20,80}$/.test(d.session))return;
 if(d.type==='music-lyrics-hello'){session=d.session;latest=null;view.hide();frame.contentWindow.postMessage({type:'music-lyrics-ack',version:2,session},origin);return;}
 if(d.session!==session)return;
 if(d.type==='music-lyrics-bye'){view.hide();session=null;latest=null;return;}
 if(d.type!=='music-lyrics-state'||typeof d.visible!=='boolean'||!Number.isFinite(d.font)||d.font<18||d.font>40)return;
 if(!['title','artist','current','next','status'].every(k=>typeof d[k]==='string'&&d[k].length<=4000))return;
 latest=d;view.render(d);
});
frame.addEventListener('load',()=>{view.hide();session=null;latest=null;frame.contentWindow.postMessage({type:'music-lyrics-discover',version:2},origin);});
window.addEventListener('pagehide',()=>{view.hide();session=null;});
})();
