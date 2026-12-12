'use strict';
const $=s=>document.querySelector(s);
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={plane:0xe122,plus:0xe710,search:0xe721,moon:0xe708,switch:0xe8ab,chat:0xe8bd,docs:0xe8b7,dashboard:0xe9ec,menu:0xe700,help:0xe897,send:0xe74a,copy:0xe8c8,close:0xe711,clock:0xe823,upload:0xe898,refresh:0xe72c,back:0xe72b,arrow:0xe76c,save:0xe74e,user:0xe77b,book:0xe736,chart:0xe9d2};
function icon(k){return '<span aria-hidden="true" class="ico">'+String.fromCharCode(icons[k])+'</span>'}
function btn(text,action,cls='outline',ico=''){return `<button class="${cls}" data-do="${action}">${ico?icon(ico):''}${escapeHtml(text)}</button>`}
function ib(text,action,k,cls=''){return `<button class="iconbtn ${cls}" data-do="${action}" title="${text}" aria-label="${text}">${icon(k)}</button>`}
function read(key,init){const raw=localStorage.getItem('asp.demo.'+key);return raw?JSON.parse(raw):init()}
function write(key,value){localStorage.setItem('asp.demo.'+key,JSON.stringify(value))}
function chats(){return read('chats',seedChats)}
function libs(){return read('libs',seedLibraries)}
if(!localStorage.getItem('asp.demo.chats'))write('chats',seedChats());
if(!localStorage.getItem('asp.demo.libs'))write('libs',seedLibraries());
let selected=read('selected',()=>chats()[0].id), libId=null, filters={robot:'',from:'',to:'',q:''}, sidebar=false;
let toastTimer;
const dialog=$('#dialog');
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;toastTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function modal(title,html){$('#dialog-content').innerHTML='<div class="sectionHead"><h2>'+escapeHtml(title)+'</h2>'+ib('关闭','close','close')+'</div>'+html;if(!dialog.open)dialog.showModal()}
function route(){const p=location.hash.slice(1);return ['dashboard','records','knowledge'].includes(p)?p:'chat'}
function go(p){sidebar=false;if(location.hash==='#'+p)render();else location.hash=p}
const pageNames={dashboard:'数据看板',knowledge:'知识库',records:'对话记录'};
function getSession(){return chats().find(c=>c.id===selected)}
function hh(t){return new Date(t).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})}
function dayLabel(t){const key=dayKey(new Date(t));if(key===dayKey())return '今天';if(key===dayKey(new Date(Date.now()-86400000)))return '昨天';return key}
function navItem(label,p,ico){return btn(label,'nav:'+p,'navbtn '+(route()===p?'active':''),ico)}
function historyList(all){let last='';return all.filter(c=>c.own).sort((a,b)=>b.updated-a.updated).map(c=>{const d=dayLabel(c.updated);const out=(last!==d?'<div class="group">'+d+'</div>':'')+btn(c.title,'select:'+c.id,'history '+(c.id===selected?'active':''));last=d;return out}).join('')}
function renderSide(p,all){const chat=p==='chat';return `<aside class="side"><div class="brand"><span class="logo">${icon('plane')}</span>After_sales_Pilot</div>${chat?btn('新对话','new','navbtn primary','plus')+btn('搜索对话','search','navbtn','search')+'<div class="historyList">'+historyList(all)+'</div>':'<small class="group">工作台导航</small>'+navItem('数据看板','dashboard','dashboard')+navItem('知识库','knowledge','docs')+navItem('对话记录','records','chat')}<div class="sidefoot">${btn(document.body.classList.contains('dark')?'浅色模式':'深色模式','theme','footbtn','moon')}${btn('切换演示端','switch','footbtn','switch')}<div class="account"><span class="avatar">${chat?'U':'A'}</span><div><b>${chat?'演示用户':'演示商家'}</b><small>${chat?'消费者端':'商家端'} · 本地演示</small></div></div></div></aside>`}
function formatText(t){return escapeHtml(t).split('\n\n').map(p=>'<p>'+p.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replaceAll('\n','<br>')+'</p>').join('')}
function turn(m,i){return m.role==='user'?`<div class="turn user"><span class="bubble">${escapeHtml(m.text)}</span></div>`:`<div class="turn assistant"><span class="bot">${icon('plane')}</span><div><div class="speaker">售后客服 <span class="meta"> · ${hh(m.at)}</span></div><div class="msgText">${formatText(m.text)}</div>${m.refs?.length?'<div class="refs">参考来源 '+m.refs.map((id,n)=>'<button class="chip" data-do="source:'+id+'"><em>'+(n+1)+'</em>'+escapeHtml(sources[id][0])+'</button>').join('')+'</div>':''}${ib('复制回答','copy:'+i,'copy')}</div></div>`}
function chatPage(){const s=getSession();const list=s?.messages||[];return `<div class="scroll" id="feed"><article class="conversation">${list.length?'<div class="stamp">'+dayLabel(list[0].at)+' · '+hh(list[0].at)+'</div>'+list.map(turn).join(''):'<div class="empty"><h2>有什么售后问题？</h2>你可以咨询退换货政策、物流进度或订单状态。</div>'}<div class="quick">${(list.length?['需要准备哪些凭证？','退货运费由谁承担？']:['查询物流进度','了解退换货条件']).map((q,i)=>btn(q,'suggest:'+i,'chip')).join('')}</div></article></div><div class="composeWrap"><form id="composer" class="composer"><textarea id="question" rows="1" maxlength="3000" placeholder="输入你的售后问题…" aria-label="输入你的售后问题"></textarea><div class="composeBar"><span class="meta">Enter 发送 · Shift + Enter 换行</span><button class="send" aria-label="发送消息" disabled>${icon('send')}</button></div></form><p class="fine">回答基于演示知识库，请核对重要信息。</p></div>`}
function send(text){text=text.trim();if(!text)return;const all=chats();let s=all.find(c=>c.id===selected);const now=Date.now();
 if(!s){s={id:'SID-'+crypto.randomUUID(),title:text.slice(0,22),own:true,user:'User_1024',robot:'售后客服',tags:['演示用户'],created:now,messages:[]};all.unshift(s)}
 const reply=respond(text,s);s.messages.push({role:'user',text,at:now},{role:'assistant',text:reply.text,refs:reply.refs||[],at:now+1});s.type=reply.type;s.handoff=Boolean(s.handoff||reply.handoff);s.updated=now+1;selected=s.id;write('chats',all);write('selected',selected);render();$('#feed').scrollTop=$('#feed').scrollHeight;$('#question').focus()}
function newChat(){selected='';write('selected',selected);sidebar=false;go('chat');$('#question')?.focus()}
function showRecord(s){modal('会话详情','<p class="meta">'+escapeHtml(s.id)+' · '+escapeHtml(s.user)+'</p>'+s.messages.map(m=>'<p><strong>'+(m.role==='user'?'消费者':'售后客服')+'</strong> <small>'+hh(m.at)+'</small></p><div class="msgText">'+formatText(m.text)+'</div>').join(''))}
function filterRows(all){return all.filter(c=>{const d=dayKey(new Date(c.created)),q=filters.q.toLowerCase();return (!filters.robot||c.robot===filters.robot)&&(!filters.from||d>=filters.from)&&(!filters.to||d<=filters.to)&&(!q||[c.title,c.user,c.id,...c.messages.map(m=>m.text)].some(x=>x.toLowerCase().includes(q)))}).sort((a,b)=>b.updated-a.updated)}
function timeSpan(c){const secs=Math.round((c.updated-c.created)/1000);return String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')}
function table(list){return '<div class="tableWrap"><table><thead><tr>'+['会话 ID','用户标识','用户画像','对话时长','消息数','操作'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+list.map(c=>`<tr><td title="${c.id}">${escapeHtml(c.id.startsWith('SID-')&&c.id.length>24?'SID-'+c.id.slice(-12):c.id)}</td><td>${escapeHtml(c.user)}</td><td>${c.tags.map(t=>'<span class="tag">'+escapeHtml(t)+'</span>').join(' ')}</td><td>${timeSpan(c)}</td><td>${c.messages.length}</td><td>${btn('查看详情','record:'+c.id,'link')}</td></tr>`).join('')+'</tbody></table></div>'+(!list.length?'<p class="empty">没有匹配的会话</p>':'')}
function records(all){return `<section class="page"><div class="sectionHead"><h2>对话记录</h2>${btn('导出记录','export','outline','save')}</div><form class="filters" id="filters"><label>机器人 <select name="robot">${['','售后客服','产品咨询助手'].map(r=>'<option value="'+r+'" '+(filters.robot===r?'selected':'')+'>'+(r||'全部机器人')+'</option>').join('')}</select></label><label>起始日期 <input type="date" name="from" value="${filters.from}"></label><label>截止日期 <input type="date" name="to" value="${filters.to}"></label><input name="q" aria-label="关键词" placeholder="搜索对话内容…" value="${escapeHtml(filters.q)}"><button class="solid">查询</button></form><div class="box">${table(filterRows(all))}</div></section>`}
function trend(values){const W=560,H=200,left=42,top=15,bottom=166,max=Math.ceil(Math.max(...values)/100)*100;
 const pts=values.map((v,i)=>[left+i*(W-left-14)/6,bottom-(bottom-top)*v/max]);
 const labels=pts.map(([x,y],i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return `<circle cx="${x}" cy="${y}" r="3.6" fill="var(--bg)" stroke="var(--accent)" stroke-width="2"><title>${dayKey(d)} · ${values[i]} 次</title></circle><text x="${x}" y="190" text-anchor="middle">${d.getMonth()+1}/${d.getDate()}</text>`}).join('');
 const grid=[0,.25,.5,.75,1].map(t=>`<path d="M${left} ${bottom-t*(bottom-top)}H${W-10}" stroke="var(--line)"/><text x="0" y="${bottom-t*(bottom-top)+4}">${Math.round(max*t)}</text>`).join('');
 const line=pts.map(([x,y])=>x+','+y).join(' ');return `<svg role="img" aria-label="近七天会话量 ${values.join('、')}" class="chart" viewBox="0 0 ${W} ${H}" fill="var(--muted)" font-size="12">${grid}<polygon points="${left},${bottom} ${line} ${W-14},${bottom}" fill="var(--mint)"/><polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="3"/>${labels}</svg>` }
function dashboard(all){const today=dayKey(),todays=all.filter(c=>dayKey(new Date(c.created))===today);
 const counts={'退换货':427,'物流查询':369,'订单查询':243,'退款':127,'其他':77};for(const c of todays){const k=c.type in counts?c.type:'其他';counts[k]++}
 const total=Object.values(counts).reduce((a,b)=>a+b,0);const handed=143+todays.filter(c=>c.handoff).length;
 const values=[912,1054,1021,1137,1086,1184,total];const palette=['#17755a','#5b9e88','#91beaa','#d1ad73','#a7b5be'];let sum=0;
 const stops=Object.values(counts).map((v,i)=>{const start=sum;sum+=v/total*100;return palette[i]+' '+start+'% '+sum+'%'}).join(',');
 const completed=todays.filter(c=>c.messages.some(m=>m.role==='assistant'));
 const replies=todays.flatMap(c=>c.messages.flatMap((m,i)=>m.role==='assistant'&&i>0&&c.messages[i-1].role==='user'?[Math.max(0,m.at-c.messages[i-1].at)]:[]));
 const avg=((1243*1240+replies.reduce((sum,ms)=>sum+ms,0))/(1243+replies.length)/1000);
 const ai=(1070+completed.filter(c=>!c.handoff).length)/total*100,rate=handed/total*100;
 function delta(value,unit){return '较昨日 '+(value>=0?'+':'')+value.toFixed(1)+unit}
 const metrics=[['今日累计会话量',total.toLocaleString(),'chat',delta((total/1184-1)*100,'%')],['AI 独立解决率',ai.toFixed(1)+'%','chart',delta(ai-85.3,' 个百分点')],['转人工率',rate.toFixed(1)+'%','user',delta(rate-12.1,' 个百分点')],['平均响应时长',avg.toFixed(2)+' 秒','clock',delta(avg-1.4,' 秒')]];
 return `<section class="page"><div class="sectionHead"><h2>数据看板</h2><span class="sub">${today} · 本地演示数据</span></div><div class="cards">${metrics.map(([l,v,i,n])=>'<div class="card"><div class="row">'+l+icon(i)+'</div><b>'+v+'</b><span class="mini">'+n+'</span></div>').join('')}</div><div class="charts"><div class="box"><h3>近 7 日会话趋势</h3>${trend(values)}</div><div class="box"><h3>咨询类型分布</h3><div class="donutRow"><div class="ring" style="background:conic-gradient(${stops})"><span>今日咨询</span></div><div class="legend">${Object.entries(counts).map(([k,v],i)=>'<div><i style="background:'+palette[i]+'"></i>'+k+' <b>'+Math.round(v/total*100)+'%</b></div>').join('')}</div></div></div></div><div class="box"><div class="sectionHead"><h3>最近会话</h3>${btn('查看全部','nav:records','link')}</div>${table([...all].sort((a,b)=>b.updated-a.updated).slice(0,4))}</div></section>`}
function knowledge(){const list=libs(),l=list.find(x=>x.id===libId);
 if(l)return `<section class="page">${btn('全部知识库','allLibs','link','back')}<div class="sectionHead"><div><h2>${escapeHtml(l.name)}</h2><span class="sub">${escapeHtml(l.desc)}</span></div>${btn('上传文档','upload','solid','upload')}</div><div class="box"><div class="tableWrap"><table><thead><tr><th>文档名称</th><th>版本</th><th>最近更新</th><th>操作</th></tr></thead><tbody>${l.docs.map(d=>'<tr><td>'+escapeHtml(d.name)+'</td><td>v'+d.version+'</td><td>'+dayKey(new Date(d.updated))+'</td><td>'+btn('查看','doc:'+d.id,'link')+btn('更新','replace:'+d.id,'link')+'</td></tr>').join('')}</tbody></table></div>${!l.docs.length?'<p class="empty">尚无文档，可上传第一份资料。</p>':''}</div></section>`;
 return `<section class="page"><div class="sectionHead"><h2>知识库</h2>${btn('新增知识库','createLib','solid','plus')}</div><div class="libs">${list.map(l=>`<button class="lib" data-do="lib:${l.id}"><div class="row" style="justify-content:space-between"><span class="folder">${icon(l.type==='产品'?'book':'docs')}</span><span class="tag">${escapeHtml(l.type)}</span></div><h3>${escapeHtml(l.name)}</h3><p class="sub">${escapeHtml(l.desc)}</p><small class="meta">${l.docs.length} 份文档${l.docs.length?' · 更新于 '+dayKey(new Date(Math.max(...l.docs.map(d=>d.updated)))):''}</small></button>`).join('')}</div></section>`}
function render(){const p=route(),chat=p==='chat',all=chats();document.body.classList.toggle('dark',read('dark',()=>false));document.title=(chat?'售后客服':'商家工作台')+' · After_sales_Pilot';
 $('#app').innerHTML=`<div class="shell ${sidebar?'open':''}">${renderSide(p,all)}<button class="veil" aria-label="关闭导航" data-do="menu"></button><main class="stage"><header class="top"><div class="headleft">${ib('菜单','menu','menu','mobile')}<h1>${chat?'售后客服':'商家工作台'}</h1></div><div class="actions"><span class="status"><i class="dot"></i>本地演示</span>${ib('使用说明','help','help')}</div></header>${chat?chatPage():'<div class="scroll">'+(p==='dashboard'?dashboard(all):p==='records'?records(all):knowledge())+'</div>'}</main></div>`}
function searchDialog(){modal('搜索对话','<input id="historyQuery" placeholder="输入关键词搜索历史消息" aria-label="搜索历史"><div id="hits"></div>');showHits('');$('#historyQuery').focus()}
function showHits(q){const list=chats().filter(c=>c.own&&[c.title,...c.messages.map(m=>m.text)].some(t=>t.toLowerCase().includes(q.toLowerCase())));$('#hits').innerHTML=list.map(c=>btn(c.title,'select:'+c.id,'history','chat')).join('')||'<p class="empty">没有匹配的对话</p>'}
function uploadDialog(id){modal(id?'更新文档':'上传文档',`<form id="uploadForm" data-id="${id||''}"><p class="sub">选择本地文件。单个文件最大 1 MB，保存在此浏览器。</p><input type="file" name="files" required ${id?'':'multiple'} accept=".txt,.md,.pdf,.doc,.docx,.csv"><p id="fileError" role="alert"></p><button class="solid">保存文档</button></form>`)}
function readFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}
async function saveUpload(form){const id=form.dataset.id,files=[...form.elements.files.files];if(!files.length)return;
 const dest=libId;form.querySelector('button').disabled=true;
 try{if(files.some(f=>f.size>1024*1024))throw Error('单个文件不能超过 1 MB。');
 const added=await Promise.all(files.map(async f=>({id:crypto.randomUUID(),name:f.name,data:await readFile(f),text:/\.(md|txt|csv)$/i.test(f.name)?(await f.text()).slice(0,30000):'',updated:Date.now(),version:1})));
 const list=libs(),l=list.find(x=>x.id===dest);if(id){const i=l.docs.findIndex(x=>x.id===id);l.docs[i]={...added[0],id,version:l.docs[i].version+1}}else l.docs.push(...added);
 write('libs',list);dialog.close();render();toast(id?'文档已更新':'文档已上传')
 }catch(error){$('#fileError').textContent=error.name==='QuotaExceededError'?'浏览器存储空间不足，请选择较小的文件。':error.message}finally{form.querySelector('button').disabled=false}}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
function exportRows(){const list=filterRows(chats());const url=URL.createObjectURL(new Blob([JSON.stringify(list,null,2)],{type:'application/json'}));download(url,'对话记录-'+dayKey()+'.json');setTimeout(()=>URL.revokeObjectURL(url),1000)}
function selectedDoc(id){return libs().find(l=>l.id===libId)?.docs.find(d=>d.id===id)}
async function act(action){const [k,id]=action.split(':');
 switch(k){
 case 'theme':write('dark',!document.body.classList.contains('dark'));return render();
 case 'menu':sidebar=!sidebar;return render();
 case 'nav':libId=null;return go(id);
 case 'switch':return go(route()==='chat'?'dashboard':'chat');
 case 'new':return newChat();
 case 'select':selected=id;write('selected',id);sidebar=false;dialog.close();return render();
 case 'search':return searchDialog();
 case 'close':return dialog.close();
 case 'help':return modal('使用说明','<p>消费者端可以体验退换货、物流和订单咨询。商家端可以查看会话、指标及知识文档。</p><p>侧栏底部可切换演示端。数据保存在当前浏览器；回复、指标和业务状态使用本地演示数据。</p>');
 case 'record':return showRecord(chats().find(c=>c.id===id));
 case 'source':return modal(sources[id][0],'<span class="tag">'+sources[id][1]+'</span><p>'+escapeHtml(sources[id][2])+'</p>');
 case 'suggest':return send(document.querySelector('[data-do="suggest:'+id+'"]').textContent);
 case 'copy':try{await navigator.clipboard.writeText(getSession().messages[Number(id)].text);toast('回答已复制')}catch{toast('请选中回答文字复制')}return;
 case 'lib':libId=id;return render();
 case 'allLibs':libId=null;return render();
 case 'createLib':return modal('新增知识库','<form id="libForm"><label>知识库名称<input name="name" required maxlength="40" placeholder="输入知识库名称"></label><label>用途说明<textarea name="desc" maxlength="160" placeholder="此知识库收录哪些资料？"></textarea></label><button class="solid">创建知识库</button></form>');
 case 'doc':{const d=selectedDoc(id);return modal(d.name,'<span class="tag">v'+d.version+'</span><p>'+escapeHtml(d.text||'此文档可下载后查看。')+'</p>'+(d.data?btn('下载原文件','download:'+id,'outline','save'):''))}
 case 'download':{const d=selectedDoc(id);return download(d.data,d.name)}
 case 'upload':return uploadDialog('');
 case 'replace':return uploadDialog(id);
 case 'export':return exportRows();
 }}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b){e.preventDefault();act(b.dataset.do)}else if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
document.addEventListener('input',e=>{if(e.target.id==='question')$('.send').disabled=!e.target.value.trim();if(e.target.id==='historyQuery')showHits(e.target.value)});
document.addEventListener('keydown',e=>{if(e.target.id==='question'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send(e.target.value)}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;
 if(f.id==='composer')return send($('#question').value);
 if(f.id==='filters'){const obj=Object.fromEntries(new FormData(f));if(obj.from&&obj.to&&obj.from>obj.to)return toast('起始日期不能晚于截止日期');filters=obj;return render()}
 if(f.id==='uploadForm')return saveUpload(f);
 if(f.id==='libForm'){const data=new FormData(f),name=data.get('name').trim();if(!name)return;const list=libs();if(list.some(l=>l.name===name))return toast('已存在同名知识库');list.push({id:crypto.randomUUID(),name,desc:data.get('desc').trim(),type:'自定义',docs:[]});write('libs',list);dialog.close();render();toast('知识库已创建')}
});
window.addEventListener('hashchange',render);
window.addEventListener('storage',e=>{if(!e.key?.startsWith('asp.demo.'))return;const draft=$('#question')?.value;render();if(draft&&$('#question')){$('#question').value=draft;$('.send').disabled=false}});
render();
