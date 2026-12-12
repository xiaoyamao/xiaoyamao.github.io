'use strict';
let uiLanguage='zh';
try{const saved=localStorage.getItem('ui_language');if(['zh','ja','en'].includes(saved))uiLanguage=saved}catch{}
const uiLocale=()=>({zh:'zh-CN',ja:'ja-JP',en:'en-US'}[uiLanguage]);
function t(key,vars={}){let s=UI_CATALOG[key]?.[uiLanguage]||key;for(const [k,v] of Object.entries(vars))s=s.replaceAll('{'+k+'}',String(v));return s}
function roleName(lang){return {zh:'糖糖',ja:'あめ',en:'Ame'}[lang]||'糖糖'}
const staticUI=[];
function captureStaticUI(){
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=walker.nextNode())){const key=n.nodeValue.trim();if(UI_CATALOG[key])staticUI.push({node:n,key,prefix:n.nodeValue.match(/^\s*/)[0],suffix:n.nodeValue.match(/\s*$/)[0]})}
 document.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(node=>{for(const attr of ['placeholder','title','aria-label','alt']){const key=node.getAttribute(attr);if(UI_CATALOG[key])staticUI.push({node,key,attr})}})
}
function translateStaticUI(){document.documentElement.lang=uiLocale();document.title=t('page_title');for(const item of staticUI){if(item.attr)item.node.setAttribute(item.attr,t(item.key));else item.node.nodeValue=item.prefix+t(item.key)+(item.key==='我已阅读'&&uiLanguage==='en'?' ':'')+item.suffix}document.querySelectorAll('.ui-language').forEach(s=>s.value=uiLanguage)}
function applyUILanguage(lang,rerender=true){
 if(!['zh','ja','en'].includes(lang))return;uiLanguage=lang;try{localStorage.setItem('ui_language',lang)}catch{}
 translateStaticUI();$('toast')?.classList.add('hidden');if(!rerender)return;
 const input=$('message-input'),focus=document.activeElement,start=input.selectionStart,end=input.selectionEnd;
 renderAccount();renderList();renderHeader();renderRequests();
 if(!state.busy)renderMessages(false);else{const b=document.querySelector('.pending .bubble');if(b)b.textContent=t('对方正在输入…')}
 $('auth-submit').textContent=t(state.authMode==='register'?'创建账号':'登录');$('auth-title').textContent=t(state.authMode==='register'?'从一句你好开始。':'欢迎回到你的小空间。');updateConfirmTitles();
 if(focus===input){input.focus();input.setSelectionRange(start,end)}
}
async function changeUILanguage(lang){
 const old=uiLanguage;
 if(state.user){try{const data=await api('/preferences',{method:'POST',body:JSON.stringify({ui_language:lang})});applyUILanguage(data.ui_language)}catch(e){applyUILanguage(old);toast(localizeError(e.message,e.status))}}
 else applyUILanguage(lang);
}
function localizeError(message,status){if(UI_CATALOG[message])return t(message);if(uiLanguage==='zh')return message||t('请求失败');return t(status===401?'请先登录':status===429?'请求过快，请稍后再试':status===403?'安全令牌无效，请刷新':status===400?'请求无效':'服务暂不可用')}
function updateConfirmTitles(){const name=isAI()?roleName(currentLanguage()):display(state.friends.find(x=>String(x.id)===state.peer));document.querySelector('#confirm-dialog h2').textContent=t('clear_title',{name});document.querySelector('#delete-conversation-dialog h2').textContent=t('delete_confirm')}
