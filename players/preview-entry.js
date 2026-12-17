import Plyr from 'plyr';
import 'plyr/dist/plyr.css';
import APlayer from 'aplayer';
import 'aplayer/dist/APlayer.min.css';
import {Player} from 'shikwasa';
import 'shikwasa/dist/style.css';
import WaveSurfer from 'wavesurfer.js';
import Amplitude from 'amplitudejs';
import 'mediaelement/build/mediaelement-and-player.js';
import 'mediaelement/build/mediaelementplayer.min.css';
import React from 'react';
import {createRoot} from 'react-dom/client';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
const type=new URLSearchParams(location.search).get('type');
const src='./assets/studio.wav',cover='./assets/cover.svg',root=document.getElementById('player');
const audio={title:'Small hours',artist:'PLAYER STUDIO · 原创合成试听',cover,src};
let pause=()=>{};
function native(){root.innerHTML='<audio controls preload="metadata" src="'+src+'"></audio>';return root.firstChild;}
try{
 switch(type){
 case 'aplayer': {const p=new APlayer({container:root,theme:'#698773',audio:[{name:audio.title,artist:audio.artist,url:src,cover},{name:'Small hours · reprise',artist:audio.artist,url:src,cover}],autoplay:false});pause=()=>p.pause();break;}
 case 'plyr':{const p=new Plyr(native(),{iconUrl:'./assets/plyr.svg',controls:['play','progress','current-time','mute','volume','settings'],settings:['speed']});pause=()=>p.pause();break;}
 case 'shikwasa':{const p=new Player({container:()=>root,audio,theme:'light',themeColor:'#54776b',fixed:{type:'static'},autoplay:false});pause=()=>p.pause();break;}
 case 'wavesurfer':{root.innerHTML='<div id="wave"></div><div class="wave-footer"><button id="toggle">播放 / 暂停</button><span>点击波形跳转 · 0:12</span></div>';const p=WaveSurfer.create({container:'#wave',url:src,waveColor:'#b9c9c0',progressColor:'#507864',cursorColor:'#254c36',height:96,barWidth:3,barGap:2,barRadius:2});document.getElementById('toggle').onclick=()=>p.playPause();pause=()=>p.pause();break;}
 case 'amplitude':{root.innerHTML='<div class="amp"><img src="'+cover+'" width="64" height="64" alt="原创几何封面"><div><b>Small hours</b><p>自定义布局 · AmplitudeJS</p></div><button class="amplitude-play-pause" aria-label="播放或暂停">▶ / Ⅱ</button></div><input aria-label="播放进度" type="range" class="amplitude-song-slider" value="0" step=".1"><p class="amp-note">这是本站设计的皮肤 · 控件由 AmplitudeJS 驱动</p>';Amplitude.init({songs:[{name:audio.title,artist:audio.artist,url:src,cover_art_url:cover}]});pause=()=>Amplitude.pause();break;}
 case 'mediaelement':{const el=native();el.id='media';const p=new window.MediaElementPlayer(el,{stretching:'responsive',features:['playpause','current','progress','duration','volume']});pause=()=>p.pause();break;}
 case 'react':{createRoot(root).render(React.createElement(AudioPlayer,{src,autoPlay:false,autoPlayAfterSrcChange:false,header:'Small hours',onPlay:()=>parent.postMessage({studio:'playing',type},location.origin)}));pause=()=>root.querySelector('audio')?.pause();break;}
 default:throw Error('Unknown player');
 }
 document.addEventListener('play',()=>parent.postMessage({studio:'playing',type},location.origin),true);
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.studio==='pause')pause();});
 document.body.dataset.ready='true';
}catch(e){root.textContent='预览暂时不可用，请打开官方演示。';document.body.dataset.error=e.message;console.error(e);}
