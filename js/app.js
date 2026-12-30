/* ============================================================
   页面与交互（路由 / 渲染 / 刷题引擎 / 成绩 / 管理后台）
   ============================================================ */

/* ---------- 顶层初始化（必须在各模块函数定义之后执行） ---------- */
let S = load();

/* 确保内置管理员存在（本题库不预置账号，管理员靠固定账号进入后台） */
(function ensureAdmin(){
  S.users=S.users||[];
  if(!S.users.some(u=>String(u.account||'').toLowerCase()==='admin')){
    S.users.unshift({id:'u_admin',name:'管理员',account:'admin',pwd:'admin123',role:'admin',status:'active',createdAt:today()});
    save();
  }
})();

/* 记录归属迁移：旧版本按随机账号 id 存记录，改成按姓名归属，两端同名即可对上同一份 */
(function migrateOwner(){
  try{
    const fixKey=k=>{
      const str=String(k||''); const i=str.indexOf('|');
      if(i<0) return k;
      const pre=str.slice(0,i);
      if(pre==='anon'||pre.indexOf('n:')===0) return k;
      const u=(S.users||[]).find(x=>x.id===pre);
      if(!u) return k;
      return 'n:'+normName(u.name)+str.slice(i);
    };
    let ch=false;
    if(S.prog){
      const np={};
      Object.keys(S.prog).forEach(k=>{
        const v=S.prog[k]||{}; const nk=fixKey(k);
        if(nk!==k) ch=true;
        if(!np[nk]){ np[nk]=v; return; }
        const pm=Object.assign({},np[nk].pmarks||{});
        Object.keys(v.pmarks||{}).forEach(pid=>{ pm[pid]=Object.assign({},pm[pid]||{},v.pmarks[pid]||{}); });
        np[nk]={
          marked:Object.assign({},np[nk].marked||{},v.marked||{}),
          pmarks:pm,
          last:Math.max(Number(np[nk].last)||0,Number(v.last)||0)
        };
      });
      S.prog=np;
    }
    if(S.favs){ const o=[]; S.favs.map(fixKey).forEach(k=>{ if(o.indexOf(k)<0) o.push(k); }); S.favs=o; }
    if(S.qfavs){ const o=[]; S.qfavs.map(fixKey).forEach(k=>{ if(o.indexOf(k)<0) o.push(k); }); S.qfavs=o; }
    (S.records||[]).forEach(r=>{
      if(!r.owner){ const u=(S.users||[]).find(x=>x.id===r.userId); if(u){ r.owner='n:'+normName(u.name); ch=true; } }
    });
    if(ch) save();
  }catch(e){}
})();

/* 按 C 语言期末复习题答案解析原文校正题库（题面/答案/解析/参考代码） */
(function(){
  let n=0;
  const F=C_DOC_FIX;
  S.subjects.forEach(s=>(s.materials||[]).forEach(m=>((m.paper&&m.paper.questions)||[]).forEach(q=>{
    const f=F[q.stem]; if(!f) return;
    if(f.a!=null&&q.answer!==f.a){q.answer=f.a;n++;}
    if(f.an!=null&&q.analysis!==f.an){q.analysis=f.an;n++;}
    if(f.rf!=null&&q.ref!==f.rf){q.ref=f.rf;n++;}
  })));
  if(n) save();
})();

/* 保留内置管理员：后台需要固定账号 admin / admin123 进入 */
/* 只保留名单内姓名：清掉此前按任意姓名自动建出来的名单外账号（游客账号不受影响） */
(function purgeOutsiderAccounts(){
  try{
    let n=0;
    S.users=(S.users||[]).filter(u=>{
      if(!u) return false;
      if(u.id==='u_guest'||u.guest) return true;
      if(u.role==='admin') return true;
      const outsider=String(u.via||'').indexOf('name:')===0 && !nameAllowed(u.name);
      if(outsider) n++;
      return !outsider;
    });
    if(n){ save(); }
    if(session && !S.users.some(u=>u.id===session.id)){ setSession(null); }
  }catch(e){}
})();
/* 内置通用邀请码：任何设备打开都可用，缺失时自动补上 */
(function healPubInvites(){
  S.invites=S.invites||[];
  let changed=false;
  PUB_INVITES.forEach(c=>{
    if(!S.invites.some(v=>String(v.code||'').toUpperCase()===c)){
      S.invites.push({code:c,createdAt:today(),usedBy:null}); changed=true;
    }
  });
  if(changed) save();
})();
/* 本机题库若比内置数据少题（历史版本未同步），用两套全真卷把缺失题目补回章节题库 */
(function healMissing(){
  try{
    const cur=S.subjects.find(s=>s.id==='s_c'); if(!cur) return;
    const m2=cur.materials.find(m=>m.id==='m_c2'); if(!m2||!m2.paper||!m2.paper.questions) return;
    const TARGET=89;
    const norm=t=>String(t||'').replace(/[\s\u3000（）()【】\[\]“”"'`，,。．.、：:；;？?！!—\-_~]/g,'');
    let qs=m2.paper.questions;
    /* 1) 清掉此前自动补进来的重复题 */
    const seen=new Set(); const keep=[];
    qs.forEach(q=>{ const k=norm(q.stem);
      if(seen.has(k)&&String(q.id).indexOf('_hb')>=0) return;
      seen.add(k); keep.push(q); });
    if(keep.length!==qs.length) qs=m2.paper.questions=keep;
    /* 2) 题量不足时用两套全真卷补齐 */
    if(qs.length>=TARGET) return;
    const have=new Set(qs.map(q=>norm(q.stem)));
    let added=0;
    ['m_c3','m_c4'].forEach(id=>{
      const m=cur.materials.find(x=>x.id===id);
      ((m&&m.paper&&m.paper.questions)||[]).forEach(q=>{
        if(qs.length>=TARGET) return;
        const k=norm(q.stem); if(have.has(k)) return;
        const cq=JSON.parse(JSON.stringify(q));
        cq.id=(cq.id||'q')+'_hb'+added;
        qs.push(cq); have.add(k); added++;
      });
    });
    if(added){ save(); toast('已补齐 '+added+' 道缺失题目'); }
  }catch(e){}
})();


try{ wipeProgress(S); }catch(e){}
try{ ensureMeta(); }catch(e){}
/* 边缘宽度：只有从屏幕左/右 28px 以内往里滑，才算“返回上一级” */
const EDGE_W=28;
function viewW(){ return window.innerWidth||document.documentElement.clientWidth||390; }
function edgeStart(x){ return x<=EDGE_W || x>=viewW()-EDGE_W; }

(function bindSwipeBack(){
  let sx=0,sy=0,st=0,ok=false;
  const skip=el=>!!(el&&el.closest&&el.closest('input,textarea,select,pre,code,[data-noswipe],.sheet-mask,.swipe-item,.sw-act'));
  const atHome=()=>(location.hash||'#/home')==='#/home';
  document.addEventListener('touchstart',function(e){
    ok=false;
    if(!e.touches||e.touches.length!==1) return;
    if(skip(e.target)) return;
    const t=e.touches[0]; sx=t.clientX; sy=t.clientY; st=Date.now();
    // 起点不在边缘 → 不当作返回，交给页面自己的左右滑（如切题）
    ok=edgeStart(sx) && !atHome();
  },{passive:true});
  document.addEventListener('touchend',function(e){
    if(!ok) return; ok=false;
    const t=e.changedTouches&&e.changedTouches[0]; if(!t) return;
    const dx=t.clientX-sx, dy=t.clientY-sy, dt=Date.now()-st;
    if(dt>700) return;
    if(Math.abs(dy)>Math.abs(dx)*0.85) return;
    // 必须是由边缘向屏幕中间的方向
    const inward=(sx<=EDGE_W)?dx>0:dx<0;
    if(!inward) return;
    if(Math.abs(dx)<70) return;
    goBack();
  },{passive:true});
})();
try{
  /* 从免登录版本升级过来时，强制显示一次登录界面 */
  if(localStorage.getItem(KEY+'_loginv')!=='3'){
    localStorage.setItem(KEY+'_loginv','3');
    if(session && session.id==='u_guest'){ setSession(null); }
  }
}catch(e){}

/* ---------- 通用 ---------- */
const $=s=>document.querySelector(s);
let toastTimer=null;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),1900); }
function go(h){ closeModal(); if(location.hash===h){ render(); } else { location.hash=h; } }
function closeModal(){ $('#modal-root').innerHTML=''; }
function modal(html){ $('#modal-root').innerHTML='<div class="sheet-mask" onclick="if(event.target===this)closeModal()"><div class="sheet">'+html+'</div></div>'; }
function fallbackCopy(text){ const ta=document.createElement('textarea'); ta.value=text; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy');toast('已复制');}catch(e){toast('复制失败');} document.body.removeChild(ta); }
function copyText(t){ if(navigator.clipboard) navigator.clipboard.writeText(t).then(()=>toast('已复制')).catch(()=>fallbackCopy(t)); else fallbackCopy(t); }
function findSubject(id){ return S.subjects.find(x=>x.id===id); }
function findMat(sid,mid){ const s=findSubject(sid); return s?(s.materials.find(m=>m.id===mid)||null):null; }

/* ---------- 学期 / 题库 ---------- */
const TERMS=['大三上','大三下','大四上'];
function curTerm(){ const t=localStorage.getItem(KEY+'_term'); return TERMS.indexOf(t)>=0?t:TERMS[0]; }
function setTerm(t){ localStorage.setItem(KEY+'_term',t); render(); }
function termSubjects(){ return S.subjects.filter(s=>(s.term||TERMS[0])===curTerm()); }
function termNames(){
  try{ const j=JSON.parse(localStorage.getItem(KEY+'_termnames')||'{}'); return TERMS.map(t=>(j&&j[t])||t); }
  catch(e){ return TERMS.slice(); }
}
function termName(t){ const i=TERMS.indexOf(t); return i<0?t:termNames()[i]; }
function editTerms(){
  const me=currentUser(); if(!me||me.role!=='admin'){ toast('只有管理员可以修改学期名称'); return; }
  const n=termNames();
  modal(`<h3>学期名称</h3>
    <div class="hint" style="margin:-6px 0 12px;">只改显示名，题库归属不变；三个学期最多各 8 个字。</div>
    <div class="field"><label>第一学期</label><input id="tn0" value="${esc(n[0])}" maxlength="8"></div>
    <div class="field"><label>第二学期</label><input id="tn1" value="${esc(n[1])}" maxlength="8"></div>
    <div class="field"><label>第三学期</label><input id="tn2" value="${esc(n[2])}" maxlength="8"></div>
    <button class="btn" onclick="saveTermNames()">保存</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="closeModal()">取消</button>`);
}
function saveTermNames(){
  const j={};
  [0,1,2].forEach(i=>{ const v=($('#tn'+i).value||'').trim(); j[TERMS[i]]=v||TERMS[i]; });
  localStorage.setItem(KEY+'_termnames',JSON.stringify(j));
  closeModal(); render(); toast('学期名称已更新');
}
const SUB_COLORS=['#0B57D0','#7A3DD0','#B26A00','#146C2E','#0E7490','#B3261E'];
function subjectColor(s,i){
  if(!s) return SUB_COLORS[(i||0)%SUB_COLORS.length];
  if(s.color && /^#[0-9a-fA-F]{6}$/.test(s.color)) return s.color;
  return SUB_COLORS[(i||0)%SUB_COLORS.length];
}
let _swBound=false;
function backTarget(){
  const h=location.hash||'#/home';
  const seg=h.replace(/^#\//,'').split('/');
  const k=seg[0];
  if(k==='subject') return '#/home';
  if(k==='types'||k==='papers'||k==='doc'||k==='edit'||k==='wrong'||k==='paper') return '#/subject/'+seg[1];
  if(k==='practice'){ const pr=loadPR(); return '#/subject/'+((pr&&pr.sid)||seg[1]||'s_c'); }
  if(k==='me'||k==='library'||k==='fav'||k==='bank'||k==='result') return '#/home';
  if(k==='admin'||k==='records') return '#/me';
  if(k==='register') return '#/login';
  return '#/home';
}
function goBack(){
  if(document.querySelector('#modal-root .sheet-mask')){ closeModal(); return; }
  const h=location.hash||'#/home';
  if(h==='#/home'||h==='#/'||h==='#'||h==='#/login'||h==='#/register') return;
  if(h==='#/practice'){ try{ quitPractice(); return; }catch(e){} }
  go(backTarget());
}
function bindHomeSwipe(){
  if(_swBound) return; _swBound=true;
  let sx=0,sy=0,act=false;
  const atHome=()=>(location.hash||'#/home')==='#/home';
  document.addEventListener('touchstart',e=>{
    if(!atHome()||document.querySelector('.sheet-mask')) return;
    const t=e.touches[0]; sx=t.clientX; sy=t.clientY; act=true;
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(!act) return; act=false;
    if(!atHome()||document.querySelector('.sheet-mask')) return;
    const t=e.changedTouches[0]; const dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.3) return;
    const i=Math.max(0,TERMS.indexOf(curTerm()));
    const n=dx<0?Math.min(TERMS.length-1,i+1):Math.max(0,i-1);
    if(n===i){ toast(dx<0?'已经是最后一个学期':'已经是第一个学期'); return; }
    const page=document.querySelector('#app .page');
    if(page){ page.classList.add(dx<0?'sw-out-l':'sw-out-r'); setTimeout(()=>setTerm(TERMS[n]),140); }
    else setTerm(TERMS[n]);
  },{passive:true});
}
function profileSheet(){
  const me=currentUser(); if(!me) return;
  modal(`<h3>个人资料</h3>
    <div class="prof-avatar">${esc((me.name||'?').slice(0,1))}</div>
    <div class="field"><label>昵称</label><input id="pf_name" value="${esc(me.name)}" maxlength="12"></div>
    <div class="field"><label>账号</label><input value="${esc(me.account)}" disabled></div>
    <div class="err" id="pf_err"></div>
    <button class="btn" onclick="saveProfile()">保存</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="closeModal()">取消</button>`);
}
function saveProfile(){
  const me=currentUser(); if(!me){ toast('请先登录'); return; }
  const v=($('#pf_name').value||'').trim();
  if(!v){ $('#pf_err').textContent='昵称不能为空'; return; }
  me.name=v; save(); closeModal(); render(); toast('昵称已更新');
}

/* ---------- 章节划分 ---------- */
function applyChapters(d){
  const CHAPTERS={
    s_py:['模块1 语法基础','模块2 函数','模块3 面向对象','模块4 异常处理','模块5 文件操作'],
    s_db:['一、基本概念与约束','二、SQL 语句','三、E-R 与关系模式','四、关系代数','五、范式与完整性','六、MySQL 高频问答'],
    s_c:['第1章 程序设计和C语言','第2章 算法','第3章 顺序程序设计','第4章 选择结构','第5章 循环结构','第6章 数组','第7章 函数'],
    s_net:['第1章 概述','第2章 物理层','第3章 数据链路层','第4章 网络层（IP地址与子网）','第5章 传输层','第6章 应用层','第7章 网络安全','第8章 交换机配置实验','第9章 路由器配置实验']
  };
  const CH_MAP={
    m_p2:[1,1,1,1,2,1,1,2,2,2,3,3],
    m_p3:[1,1,1,1,1,1,2,3,1,2,4,5],
    m_p4:[4,4,4,1,1,4,4,5,5,5,1,4],
    m_p5:[1,2,1,4,2,2,3,3,1,1,2,2],
    m_p6:[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,1,4,1,1,1,1,1,2,
          1,1,4,1,1,1,1,1,1,2,2,2,3,3,4,
          1,1,1,2,3,4,
          1,3,
          1,3],
    m_d2:[1,1,1,1,1,1,1,1,1,1,1,1],
    m_d3:[2,2,2,2,2,2,2,2,2,2,2,2],
    m_d4:[3,3,3,3,3,3,3,3,3,3,3,3],
    get m_d5(){ return DB_MORE_CH; },
    get m_c2(){ return C_CH_MAP; }
  };
  d.subjects.forEach(s=>{
    if(CHAPTERS[s.id]) s.chapters=CHAPTERS[s.id];
    if(!s.chapters||!s.chapters.length) s.chapters=['全部题目'];
    s.materials.forEach(m=>{
      if(!m.paper) return;
      const map=CH_MAP[m.id];
      m.paper.questions.forEach((q,i)=>{
        if(map&&map[i]) q.ch=map[i];
        if(!q.ch) q.ch=1;
        if(m.id==='m_p6'){
          q.grp = i<25?'单项选择题':(i<40?'判断题':(i<46?'程序阅读题':(i<48?'程序改错题':'编程题')));
        }else{
          if(!q.grp) q.grp = (q.type==='judge')?'判断题':((q.type||'single')==='text'?'编程题':'单项选择题');
        }
      });
      if(m.id==='m_p6') m.examPaper=true;
    });
  });
  return d;
}
function chapterList(sid){
  const s=findSubject(sid); if(!s) return [];
  const qs=subjectQuestions(s), prog=getProg(sid);
  const names=s.chapters||['全部题目'];
  const list=[];
  names.forEach((name,i)=>{
    const items=qs.filter(it=>(it.q.ch||1)===i+1);
    const done=items.filter(it=>prog.marked[it.pid+'|'+it.qid]).length;
    if(items.length) list.push({no:i+1,name:name,count:items.length,done:done,items:items});
  });
  return list;
}
function clearChapter(sid,no,keepSheet){
  const c=chapterList(sid).find(x=>x.no===no);
  if(!c) return;
  const doIt=()=>{
    const prog=getProg(sid);
    c.items.forEach(it=>{ delete prog.marked[it.pid+'|'+it.qid]; });
    const pr=loadPR();
    if(pr && pr.sid===sid){
      c.items.forEach(it=>{ delete pr.judged[it.pid+'|'+it.qid]; });
      savePR();
    }
    save(); closeModal(); render(); toast('已清空「'+c.name+'」的做题记录');
  };
  modal(`<h3>清空做题记录</h3>
    <p class="muted" style="text-align:center;">将清空「${esc(c.name)}」这一章的 ${c.done} 条答题记录<br>题目本身不受影响</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">取消</button>
      <button class="btn danger" onclick="clearChapterDo('${sid}',${no})">清空</button>
    </div>`);
}
function clearChapterDo(sid,no){
  const c=chapterList(sid).find(x=>x.no===no);
  if(!c) return;
  const prog=getProg(sid);
  c.items.forEach(it=>{ delete prog.marked[it.pid+'|'+it.qid]; });
  const pr=loadPR();
  if(pr && pr.sid===sid){ c.items.forEach(it=>{ delete pr.judged[it.pid+'|'+it.qid]; }); savePR(); }
  save(); closeModal(); render(); toast('已清空「'+c.name+'」的做题记录');
}
function startChapter(sid,no){
  const s=findSubject(sid);
  const c=chapterList(sid).find(x=>x.no===no);
  if(!c){ toast('该章节还没有题目'); return; }
  startPractice(sid,s.name+' · '+c.name,c.items.map(it=>({pid:it.pid,qid:it.qid})),'answer',0,false,'',no);
}
function switchChapter(dir){
  const pr=loadPR(); if(!pr || !pr.chap) return;
  const list=chapterList(pr.sid);
  const k=list.findIndex(x=>x.no===pr.chap);
  if(k<0) return;
  const tgt=list[k+dir];
  if(!tgt){ toast(dir>0?'已经是最后一章了':'已经是第一章了'); return; }
  const cur=list[k];
  const un=cur.items.filter(it=>!(pr.judged&&pr.judged[it.pid+'|'+it.qid])).length;
  if(!un){ chapGo(pr.sid,tgt.no); return; }
  modal(`<h3>「${esc(cur.name)}」还有 ${un} 题没做</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">确定进入「${esc(tgt.name)}」吗？<br>已做过的记录都会保留，随时可以从这里切回来。</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">留在本章</button>
      <button class="btn" onclick="chapGo('${pr.sid}',${tgt.no})">进入${esc(tgt.name)}</button>
    </div>`);
}
function chapGo(sid,no){ closeModal(); startChapter(sid,no); }
function startMock(sid,count){
  const s=findSubject(sid); if(!s) return;
  const all=subjectQuestions(s).map(it=>({pid:it.pid,qid:it.qid}));
  if(!all.length){ toast('还没有题目'); return; }
  for(let i=all.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=all[i]; all[i]=all[j]; all[j]=t; }
  const n=Math.min(count||all.length,all.length);
  startPractice(sid,s.name+' · 模拟考试（'+n+' 题）',all.slice(0,n),'answer',0,true,'mock');
}
function examPaperOf(sid){
  const s=findSubject(sid); if(!s) return null;
  return papersOf(s).find(m=>m.examPaper)||null;
}
const MOCK_PLAN=[{g:'单项选择题',need:25,score:1},{g:'判断题',need:15,score:1},{g:'程序阅读题',need:6,score:5},{g:'程序改错题',need:2,score:5},{g:'编程题',need:2,score:10}];
const NET_MOCK_PLAN=[{g:'单项选择题',need:25,score:4},{g:'判断题',need:10,score:1},{g:'综合计算题',need:3,score:10},{g:'实操配置题',need:2,score:5}];
function mockPlanOf(sid){ return sid==='s_net'?NET_MOCK_PLAN:MOCK_PLAN; }
function bucketOf(q){
  const g=q.grp||'';
  if(g) return g;
  if((q.type||'single')==='text') return '编程题';
  if(g.indexOf('改错')>=0) return '程序改错题';
  if(g.indexOf('阅读')>=0) return '程序阅读题';
  if((q.type||'single')==='judge') return '判断题';
  return '单项选择题';
}
function mockPlanFor(sid){
  const s=findSubject(sid); if(!s) return [];
  const cnt={};
  subjectQuestions(s).forEach(it=>{ const b=bucketOf(it.q); cnt[b]=(cnt[b]||0)+1; });
  return mockPlanOf(sid).map(p=>({g:p.g,need:Math.min(p.need,cnt[p.g]||0)})).filter(p=>p.need>0);
}
function mockPlanCount(sid){ return mockPlanFor(sid).reduce((a,b)=>a+b.need,0); }
function shuffleArr(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function buildMockItems(sid){
  const s=findSubject(sid); if(!s) return [];
  const pool=subjectQuestions(s).map(it=>({pid:it.pid,qid:it.qid,q:it.q}));
  const buckets={};
  pool.forEach(it=>{ const b=bucketOf(it.q); (buckets[b]=buckets[b]||[]).push(it); });
  Object.keys(buckets).forEach(k=>shuffleArr(buckets[k]));
  const used={}, out=[];
  const take=(b,n)=>{ const arr=(buckets[b]||[]).filter(it=>!used[it.pid+'|'+it.qid]); return arr.slice(0,n); };
  mockPlanFor(sid).forEach(pl=>{
    let got=take(pl.g,pl.need);
    if(got.length<pl.need){
      // 不够就从同类型题库里补（单选补阅读等不混用，只在同类内已空时报缺）
      const spare=shuffleArr(pool.filter(it=>!used[it.pid+'|'+it.qid]&&bucketOf(it.q)===pl.g));
      got=got.concat(spare.slice(0,pl.need-got.length));
    }
    got.forEach(it=>{ used[it.pid+'|'+it.qid]=1; out.push(it); });
  });
  return out;
}
function startMockExam(sid){
  const s=findSubject(sid); if(!s) return;
  const items=buildMockItems(sid);
  if(!items.length){ toast('还没有题目'); return; }
  startPractice(sid,s.name+' · 模拟考试',items,'answer',0,true,'mock');
  if(PR){ PR.official=false; savePR(); }
}
function mockSheet(sid){
  const s=findSubject(sid); if(!s) return;
  const total=subjectQuestions(s).length;
  if(!total){ toast('还没有题目'); return; }
  const opts=[];
  if(total>24) opts.push([20,'随机 20 题']);
  if(total>34) opts.push([30,'随机 30 题']);
  opts.push([total,'全部 '+total+' 题']);
  modal(`<h3>模拟考试</h3>
    <div class="hint" style="text-align:center;margin:-8px 0 14px;">按考纲打乱全部章节随机抽题，交卷按百分制计分</div>
    ${opts.map(([n,d])=>`<button class="btn line" style="margin-bottom:10px;" onclick="startMock('${sid}',${n})">${d}</button>`).join('')}
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}

function papersOf(s){ return s? s.materials.filter(m=>m.type==='试卷'&&m.paper&&!m.hidden) : []; }
function papersByKind(sid,kind){ const s=findSubject(sid); if(!s) return [];
  return papersOf(s).filter(m=>(m.pk||(m.examPaper?'full':'practice'))===kind); }
function banksOf(s){ return s? s.materials.filter(m=>m.paper && !m.paperOnly) : []; }
function dedupKey(q){
  const n=x=>String(x==null?'':x).replace(/\s+/g,'').replace(/[（）()【】\"“”'',。？?：:；;、]/g,'');
  return n(q.stem).slice(0,60);
}
function autoPractice(D,sid,mid,title,count,score){
  try{
    const s=(D.subjects||[]).find(x=>x.id===sid); if(!s) return;
    if(s.materials.some(m=>m.id===mid)) return;
    const all=subjectQuestions(s).map(it=>it.q).filter(q=>q.type!=='text');
    if(!all.length) return;
    const used=new Set();
    s.materials.forEach(m=>{ if(m.paper&&m.paperOnly) m.paper.questions.forEach(q=>used.add(dedupKey(q))); });
    const fresh=all.filter(q=>!used.has(dedupKey(q)));
    const src=fresh.length>=count?fresh:all;
    const byCh={};
    src.forEach(q=>{ const c=q.ch||1; (byCh[c]=byCh[c]||[]).push(q); });
    const keys=Object.keys(byCh).map(Number).sort((a,b)=>a-b);
    const picked=[]; let round=0;
    while(picked.length<count&&round<80){
      let added=false;
      keys.forEach(k=>{ const arr=byCh[k]; if(arr[round]&&picked.length<count){ picked.push(arr[round]); added=true; } });
      if(!added) break;
      round++;
    }
    const qs=picked.map((q,i)=>{ const o=JSON.parse(JSON.stringify(q)); o.id=mid+'q'+i; o.score=score; o.ch=q.ch||1; return o; });
    s.materials.push({id:mid, type:'试卷', paperOnly:true, pk:'practice', title:title, updatedAt:'2026-12-25', url:'',
      content:'从本科题库按章节均衡抽题，共 '+qs.length+' 题，每题 '+score+' 分，答完立即给解析。',
      paper:{duration:45, pass:36, questions:qs}});
  }catch(e){}
}
function applyPapers3(data){
  try{
    const D=data||S;
    const set=(sid,mid,title,pk,hidden)=>{
      const s=(D.subjects||[]).find(x=>x.id===sid); if(!s) return;
      const m=s.materials.find(x=>x.id===mid); if(!m) return;
      if(title) m.title=title;
      if(pk) m.pk=pk;
      if(pk) m.type='试卷';
      m.hidden=(hidden===undefined?false:hidden);
    };
    set('s_py','m_p6','Python 3 全真卷 · 期末模拟（50 题 / 100 分）','full');
    set('s_py',null,null,'practice');
    set('s_py',null,null,'practice');
    set('s_py','m_p4',null,null,true);
    set('s_py','m_p5',null,null,true);

    set('s_db','m_d6','数据库 全真卷 · 按考场题型（38 题 / 100 分）','full');
    set('s_db',null,null,'practice');
    set('s_db',null,null,'practice');
    set('s_db','m_d4',null,null,true);

    set('s_c','m_c3','C语言 全真卷（一）· 期末复习题（一）（45 题 / 100 分）','full');
    set('s_c','m_c4','C语言 全真卷（二）· 期末复习题（二）（45 题 / 100 分）','full');


    set('s_net','m_nt4','计算机网络 全真卷 · 期末模拟（37 题 / 100 分）','full');
    set('s_net',null,null,'practice');

  }catch(e){}
}
function applyPaperFix(data){
  try{
    const D=data||S;
    const subj=id=>(D.subjects||[]).find(x=>x.id===id);
    const mat=(sid,mid)=>{ const s=subj(sid); return s? s.materials.find(m=>m.id===mid) : null; };

    /* C 卷一：老师原卷没有章节信息，按题号回填正确章节 */
    const C3CH={1:[1,2,3,26,28],2:[4,27,38],3:[5,6,7,8,9,10,12,29,30],4:[11,13,14,31],
                5:[15,16,17,18,32,33,41,43,44],6:[19,20,21,34,35,39,42,45],7:[22,23,24,25,36,37,40]};
    const c3=mat('s_c','m_c3');
    if(c3 && c3.paper && c3.paper.questions.length===45){
      Object.keys(C3CH).forEach(ch=>{ C3CH[ch].forEach(n=>{ const q=c3.paper.questions[n-1]; if(q) q.ch=Number(ch); }); });
    }

    /* Python 全真卷：补模块5（文件操作），仍是 50 题 / 100 分 */
    const p6=mat('s_py','m_p6');
    if(p6 && p6.paper && !p6.fix5){
      const s=subj('s_py');
      if(s){
        const pool=subjectQuestions(s).map(it=>it.q)
          .filter(q=>q.ch===5 && (q.type||'single')==='single' && (q.type||'single')!=='text');
        const targets=[22,23];
        let k=0;
        targets.forEach(i=>{
          const src=pool[k++]; const cur=p6.paper.questions[i];
          if(!src || !cur) return;
          const cp=JSON.parse(JSON.stringify(src));
          cp.id='p6f'+(i+1); cp.score=1; cp.grp='单项选择题'; cp.ch=5;
          p6.paper.questions[i]=cp;
        });
        p6.fix5=true;
      }
    }

    /* 网络全真卷：物理层题目归到第 2 章 */
    const nt4=mat('s_net','m_nt4');
    if(nt4 && nt4.paper){
      nt4.paper.questions.forEach(q=>{
        const st=q.stem||'';
        if(q.ch===3 && /物理层|双绞线|光纤|同轴电缆|奈奎斯特|香农|曼彻斯特|调制|信道复用/.test(st)
           && !/交换机|VLAN|以太网帧|最小帧长|CSMA|MAC 地址/.test(st)) q.ch=2;
      });
    }

    /* 全真卷统一 120 分钟（期末卷标准） */
    [['s_py','m_p6'],['s_net','m_nt4'],['s_db','m_d6'],['s_c','m_c3'],['s_c','m_c4']].forEach(([sid,mid])=>{
      const m=mat(sid,mid); if(m && m.paper) m.paper.duration=120;
    });
  }catch(e){}
}
function makePractice(D,sid,mid,title,count,reverse){
  const PRAC_VER=8;
  try{
    const s=(D.subjects||[]).find(x=>x.id===sid); if(!s) return null;
    const exist=s.materials.find(m=>m.id===mid);
    if(exist && exist.dv===PRAC_VER) return exist;
    /* 旧卷的题原本算在题库里，删除前先转存为题库材料，避免题库缩水 */
    if(exist && exist.paper && exist.paper.questions && exist.paper.questions.length && !exist.paperOnly){
      const bid=mid+'_bank';
      if(!s.materials.some(m=>m.id===bid)){
        s.materials.push({id:bid, type:'题库', paperOnly:false, hidden:true, updatedAt:'2026-12-25', url:'',
          title:(exist.title||'练习题库')+' · 题目留存',
          paper:{duration:0, questions:exist.paper.questions.map(q=>JSON.parse(JSON.stringify(q)))}});
      }
    }
    s.materials=s.materials.filter(m=>m.id!==mid);

    const normG=g=>String(g||'').replace(/^[一二三四五六七八九十]+\s*[、.．]\s*/,'').trim();
    const gkey=q=>normG(q.grp||typeLabel(q.type||'single'));

    /* 模板＝本科全真卷：题型、题量、分值一律照抄期末卷面 */
    const fulls=s.materials.filter(m=>m.paper && m.pk==='full');
    const REF={s_py:'m_p6',s_db:'m_d6',s_c:'m_c3',s_net:'m_nt4'};
    const ref=fulls.find(m=>m.id===REF[sid]) || fulls[0];
    if(!ref) return null;
    const plan=[];
    ref.paper.questions.forEach(q=>{
      const g=gkey(q); const sc=Number(q.score)||1;
      let e=plan.find(x=>x.g===g);
      if(!e){ e={g:g,name:g,need:0,scores:[]}; plan.push(e); }
      e.need++; e.scores.push(sc);
    });

    const all=subjectQuestions(s).map(it=>it.q);
    const frozen={};
    s.materials.forEach(m=>{ if(!m.paper) return;
      const fr=(m.pk==='full')||(m.pk==='practice'&&m.dv===PRAC_VER);
      if(fr) m.paper.questions.forEach(q=>{ frozen[dedupKey(q)]=1; });
    });
    const byG={};
    all.forEach(q=>{ const g=gkey(q); (byG[g]=byG[g]||[]).push(q); });

    const picked=[];
    plan.forEach(pl=>{
      let pool=(byG[pl.g]||[]).filter(q=>!frozen[dedupKey(q)]);
      if(pool.length<pl.need) pool=(byG[pl.g]||[]).filter(q=>true);   /* 该题型存量不足时整池复用，题型不能缺 */
      if(reverse) pool=pool.slice().reverse();
      const byCh={}; pool.forEach(q=>{ const c=q.ch||1; (byCh[c]=byCh[c]||[]).push(q); });
      const chs=Object.keys(byCh).map(Number).sort((a,b)=>a-b);
      const out=[]; let r=0;
      while(out.length<pl.need && r<200){
        let added=false;
        chs.forEach(no=>{ const arr=byCh[no]; if(arr && arr[r] && out.length<pl.need){ out.push(arr[r]); added=true; } });
        if(!added) break;
        r++;
      }
      let k=0;
      while(out.length<pl.need && pool.length){ out.push(pool[k % pool.length]); k++; }
      out.forEach((q,j)=>picked.push({q:q,score:pl.scores[j%pl.scores.length],grp:pl.name,ord:plan.indexOf(pl)}));
    });
    if(!picked.length) return null;
    picked.sort((a,b)=>a.ord-b.ord);
    const qs=picked.map((x,i)=>{ const o=JSON.parse(JSON.stringify(x.q)); o.id=mid+'p'+i; o.score=x.score; o.grp=x.grp; o.ch=x.q.ch||1; return o; });
    const total=qs.reduce((a,q)=>a+Number(q.score||0),0);
    const m={id:mid, type:'试卷', paperOnly:true, pk:'practice', dv:PRAC_VER, updatedAt:'2026-12-25', url:'',
      title:title(qs.length), content:'题型、题量与分值和全真卷一致（满分 '+total+' 分），换一批题再练一遍；卷内作答才会留下痕迹，与章节练习互不影响。',
      paper:{duration:(ref.paper&&ref.paper.duration)||120, pass:0, questions:qs}};
    s.materials.push(m);
    return m;
  }catch(e){ return null; }
}
function applyExamFlag(data){
  try{
    const D=data||S;
    const WANT={s_py:'m_p6',s_db:'m_d6',s_c:'m_c3',s_net:'m_nt4'};
    (D.subjects||[]).forEach(s=>{
      (s.materials||[]).forEach(m=>{
        if(!m.paper || m.type!=='试卷') return;
        if(m.pk==='practice'){ if(m.examPaper) delete m.examPaper; return; }
        if(m.id===WANT[s.id]) m.examPaper=true;
        else if(m.examPaper) delete m.examPaper;
      });
    });
  }catch(e){}
}
function applyPractice3(data){
  try{
    const D=data||S;
    makePractice(D,'s_py','m_p2',n=>'Python 3 练习卷（一）· 各模块基础（'+n+' 题）',50,false);
    makePractice(D,'s_py','m_p3',n=>'Python 3 练习卷（二）· 各模块进阶（'+n+' 题）',50,true);
    makePractice(D,'s_db','m_d2',n=>'数据库 练习卷（一）· 各章基础（'+n+' 题）',38,false);
    makePractice(D,'s_db','m_d3',n=>'数据库 练习卷（二）· 各章进阶（'+n+' 题）',38,true);
    makePractice(D,'s_c','m_c5',n=>'C语言 练习卷（一）· 七章综合（'+n+' 题）',45,false);
    makePractice(D,'s_net','m_nt3',n=>'计算机网络 练习卷（一）· 九章基础（'+n+' 题）',37,false);
    makePractice(D,'s_net','m_nt5',n=>'计算机网络 练习卷（二）· 九章进阶（'+n+' 题）',37,true);
  }catch(e){}
}
function subjectQuestions(s){
  const out=[], seen={};
  if(!s) return out;
  banksOf(s).forEach(m=>m.paper.questions.forEach(q=>{
    const k=dedupKey(q);
    if(seen[k]) return;
    seen[k]=1;
    out.push({pid:m.id,qid:q.id,q:q,m:m});
  }));
  return out;
}
function qByKey(pid,qid){
  let found=null;
  S.subjects.forEach(s=>s.materials.forEach(m=>{
    if(m.id===pid&&m.paper){ const q=m.paper.questions.find(x=>x.id===qid); if(q) found={q:q,m:m,s:s}; }
  }));
  return found;
}
function allPapers(){ const out=[]; S.subjects.forEach(s=>papersOf(s).forEach(m=>out.push({s:s,m:m}))); return out; }
function getProg(sid){
  const k=ownerKey()+'|'+sid;
  if(!S.prog) S.prog={};
  if(!S.prog[k]) S.prog[k]={marked:{},last:0};
  return S.prog[k];
}
/* 记录“练到第几题”并立刻落盘（否则关闭浏览器后进度丢失） */
function touchProg(sid,idx){
  getProg(sid).last=idx;
  saveProgress();
}
function markQ(sid,key,res,paperId){
  const p=getProg(sid);
  if(paperId){
    p.pmarks=p.pmarks||{};
    p.pmarks[paperId]=p.pmarks[paperId]||{};
    p.pmarks[paperId][key]=res;
  } else {
    p.marked[key]=res;
  }
  save();
}
function paperMarks(sid,paperId){
  const p=getProg(sid);
  return (paperId && p.pmarks && p.pmarks[paperId]) || {};
}
function favKey(sid,mid){ return ownerKey()+'|'+mid; }
function isFav(mid){ return (S.favs||[]).indexOf(favKey('',mid))>=0; }
function toggleFav(sid,mid){
  if(!S.favs) S.favs=[];
  if(!S.qfavs) S.qfavs=[];
  const k=favKey(sid,mid), i=S.favs.indexOf(k);
  if(i>=0){ S.favs.splice(i,1); toast('已取消收藏'); } else { S.favs.push(k); toast('已收藏'); }
  save(); render();
}
function qfavKey(pid,qid){ return ownerKey()+'|'+pid+'|'+qid; }
function isQFav(pid,qid){ return (S.qfavs||[]).indexOf(qfavKey(pid,qid))>=0; }
function toggleQFav(pid,qid){
  if(!S.qfavs) S.qfavs=[];
  const k=qfavKey(pid,qid), i=S.qfavs.indexOf(k);
  if(i>=0){ S.qfavs.splice(i,1); toast('已取消收藏'); } else { S.qfavs.push(k); toast('已收藏本题'); }
  save(); render();
}
function myQFavs(sid){
  const pre=ownerKey()+'|';
  const out=[];
  subjectQuestions(findSubject(sid)||{}).forEach(it=>{
    if((S.qfavs||[]).indexOf(pre+it.pid+'|'+it.qid)>=0) out.push(it);
  });
  return out;
}
function subjFavCount(sid){ return myQFavs(sid).length; }
function startFavQ(sid,idx){
  const s=findSubject(sid); const list=myQFavs(sid);
  if(!list.length){ toast('还没有收藏的题目'); return; }
  startPractice(sid,(s?s.name:'')+' · 我的收藏',list.map(it=>({pid:it.pid,qid:it.qid})),'answer',idx||0,false,'');
}
function wrongList(sid){
  const s=findSubject(sid); if(!s) return [];
  const prog=getProg(sid); const out=[]; const seen={};
  const collect=(marks)=>{
    if(!marks) return;
    Object.keys(marks).forEach(k=>{
      const v=marks[k];
      if(!v || !(v==='bad' || v.ok===false) || seen[k]) return;
      const i=k.indexOf('|');
      if(i<0) return;
      const r=qByKey(k.slice(0,i), k.slice(i+1));
      if(!r) return;
      seen[k]=1;
      out.push({pid:k.slice(0,i), qid:k.slice(i+1), q:r.q, m:r.m});
    });
  };
  collect(prog.marked);
  Object.keys(prog.pmarks||{}).forEach(pid=>collect(prog.pmarks[pid]));
  return out;
}
function typeLabel(t){ return t==='judge'?'判断题':(t==='multi'?'多选题':(t==='text'?'编程题':'单选题')); }
function typeShort(t){ return t==='judge'?'判断':(t==='multi'?'多选':(t==='text'?'编程':'单选')); }
function coverGrad(i){ return 'linear-gradient(135deg,#2c3a56,#4a5b7c)'; }
function bankCover(s){ return `<div class="thumb" style="background:${coverGrad(S.subjects.indexOf(s))}">${esc(s.short||s.name)}</div>`; }

/* ---------- 路由 ---------- */
window.addEventListener('hashchange', ()=>{ closeModal(); render(); });
window.addEventListener('DOMContentLoaded', render);

function ensureNetwork(){
  try{
    if(!S || !Array.isArray(S.subjects)) return false;
    if(S.subjects.some(v=>v.id==='s_net')) return false;
    const ns=netSubject();
    if(!ns) return false;
    S.subjects.push(ns);
    try{ applyChapters(S); }catch(e){}
    try{ save(); }catch(e){}
    return true;
  }catch(e){ return false; }
}
function render(){
  ensureNetwork();
  const me=currentUser();
  const hash=location.hash||'#/home';
  const app=$('#app');
  stopTimer();

  if(!me){
    app.classList.add('no-nav');
    app.innerHTML = hash.startsWith('#/register') ? viewRegister() : viewLogin();
    window.scrollTo(0,0);
    bindAuthKeys();
    return;
  }
  if(hash==='#/'||hash==='#'){ go('#/home'); return; }
  if(hash.startsWith('#/register')||hash.startsWith('#/login')){
    app.classList.add('no-nav');
    app.innerHTML = hash.startsWith('#/register') ? viewRegister() : viewLogin();
    window.scrollTo(0,0);
    bindAuthKeys();
    return;
  }
  app.classList.remove('no-nav');

  if(hash.startsWith('#/practice')){ armExamGuard();

    app.classList.add('no-nav');
    app.innerHTML = viewPractice();
    return;
  }
  if(hash.startsWith('#/result/')){
    app.classList.add('no-nav');
    app.innerHTML = viewResult(hash.split('/')[2]);
    return;
  }
  if(hash.startsWith('#/edit/')){
    app.classList.add('no-nav');
    const p=hash.split('/');
    app.innerHTML = viewEdit(p[2],p[3]);
    return;
  }
  if(hash.startsWith('#/paper/')){
    const p=hash.split('/');
    app.innerHTML = viewPaper(p[2],p[3]);
    return;
  }
  if(hash==='#/home'){
    app.innerHTML = viewHome(me)+navBar('home');
    bindHomeSwipe();
    return;
  }
  if(hash.startsWith('#/types/')){
    app.innerHTML = viewTypes(hash.split('/')[2]);
    return;
  }
  if(hash.startsWith('#/papers/')){
    const p=hash.split('/');
    app.innerHTML = viewPapers(p[2],p[3]||'practice');
    return;
  }
  if(hash.startsWith('#/subject/')){
    const sid=hash.split('/')[2];
    app.innerHTML = viewSubject(sid);
    bindSubject(sid);
    return;
  }
  if(hash.startsWith('#/doc/')){
    const p=hash.split('/');
    app.innerHTML = viewDoc(p[2],p[3]);
    return;
  }
  if(hash.startsWith('#/bank')){
    app.innerHTML = viewBank()+navBar('home'); return;
  }
  if(hash.startsWith('#/fav')){ app.innerHTML = viewFav()+navBar('home'); return; }
  if(hash.startsWith('#/wrong/')){ app.innerHTML = viewWrong(hash.split('/')[2])+navBar('home'); return; }
  if(hash.startsWith('#/library')){ app.innerHTML = viewLibrary()+navBar('home'); bindLibrary(); return; }
  if(hash.startsWith('#/records')){ app.innerHTML = viewRecords(me)+navBar('me'); return; }
  if(hash.startsWith('#/me')){ app.innerHTML = viewMe(me)+navBar('me'); return; }
  if(hash.startsWith('#/admin')){
    if(me.role!=='admin'){ go('#/me'); return; }
    app.innerHTML = viewAdmin()+navBar('me'); bindAdmin(); return;
  }
  app.innerHTML = viewHome(me)+navBar('home');
}

/* ---------- 登录 / 注册 ---------- */
function viewLogin(){
  return `<div class="auth-wrap">
    <div class="brand"><div class="logo">网</div><h1>2026 级网络工程考试题库</h1></div>
    <div class="auth-card">
      <div class="field"><label>姓名</label><input id="iname" type="text" placeholder="输入你的姓名" style="font-weight:600;letter-spacing:.06em;" autocomplete="name"></div>
      <div class="err" id="loginErr"></div>
      <button class="btn" onclick="doNameLogin()">进入题库</button>
      <div class="switch-line">管理员入口？<a onclick="togglePwdBox()">用账号密码登录</a></div>
      <div id="pwdBox" style="display:none;margin-top:16px;padding-top:14px;border-top:1px solid var(--line);">
        <div class="field"><label>账号</label><input id="acc" type="text" placeholder="请输入账号" autocomplete="username"></div>
        <div class="field"><label>密码</label><input id="pwd" type="password" placeholder="请输入密码" autocomplete="current-password"></div>
        <button class="btn ghost" onclick="doLogin()">账号密码登录</button>
      </div>
    </div>
    <div class="auth-foot" onclick="versionSheet()">版本 ${esc(verText())}<span>›</span></div>
  </div>`;
}
function toggleAdmBox(){
  const b=document.getElementById('admBox'); if(!b) return;
  b.style.display = b.style.display==='none' ? 'block' : 'none';
}
function togglePwdBox(){
  const b=document.getElementById('pwdBox'); if(!b) return;
  b.style.display = b.style.display==='none' ? 'block' : 'none';
}
function nameLoginCore(raw){
  const name=normName(raw);
  if(!name) return {ok:false,msg:'请输入姓名'};
  /* 只允许名单内的姓名登录，其他人无法进入 */
  if(!nameAllowed(name)) return {ok:false,msg:'姓名不在名单内，无法登录'};
  let u=S.users.find(x=>x.role!=='admin'&&normName(x.name)===name);
  if(u){
    if(u.status==='disabled') return {ok:false,msg:'账号已被禁用，请联系管理员'};
    setSession(u); return {ok:true,user:u,back:true};
  }
  let acc='stu', n=1;
  while(S.users.some(x=>x.account.toLowerCase()===acc)){ n++; acc='stu'+n; }
  const nu={id:uid('u'),name:name,account:acc,pwd:name,role:'user',status:'active',createdAt:today(),via:'name:'+name};
  S.users.push(nu); save(); setSession(nu);
  return {ok:true,user:nu};
}
function doNameLogin(){
  const raw=((document.getElementById('iname')||{}).value||'');
  const err=document.getElementById('loginErr'); if(err) err.textContent='';
  const r=nameLoginCore(raw);
  if(!r.ok){ if(err) err.textContent=r.msg; return; }
  closeModal(); toast(r.back?'欢迎回来，'+r.user.name:'欢迎，'+r.user.name); go('#/home'); render();
}
function doNameLoginSheet(){
  const raw=((document.getElementById('iname2')||{}).value||'');
  const r=nameLoginCore(raw);
  if(!r.ok){ toast(r.msg); return; }
  closeModal(); toast(r.back?'欢迎回来，'+r.user.name:'欢迎，'+r.user.name); go('#/home'); render();
}
function doInviteLogin(){
  const code=((document.getElementById('icode')||{}).value||'').trim().toUpperCase();
  const err=document.getElementById('loginErr'); if(err) err.textContent='';
  if(!code){ if(err) err.textContent='请输入邀请码'; return; }
  let inv=S.invites.find(v=>String(v.code||'').toUpperCase()===code);
  if(!inv){
    if(!INVITE_OPEN||!isOpenCode(code)){ if(err) err.textContent='邀请码无效，请向管理员索取'; return; }
    inv=rememberCode(code);
  }
  let u=inv.usedBy ? S.users.find(x=>x.id===inv.usedBy) : null;
  if(!u) u=S.users.find(x=>x.via&&String(x.via).toUpperCase()===code);
  if(u){
    if(u.status==='disabled'){ if(err) err.textContent='账号已被禁用，请联系管理员'; return; }
    setSession(u); closeModal(); toast('欢迎回来，'+u.name); go('#/home'); render(); return;
  }
  let acc=code.toLowerCase().replace(/[^a-z0-9_]/g,''); if(acc.length<3) acc='u'+acc;
  let n=0; while(S.users.some(x=>x.account.toLowerCase()===acc)){ n++; acc=acc.replace(/x+$/,'')+'x'; if(n>20) break; }
  const nu={id:uid('u'),name:'学员'+code.slice(-4),account:acc,pwd:code,role:'user',status:'active',createdAt:today(),via:code};
  S.users.push(nu); inv.usedBy=nu.id; inv.usedAt=today(); save();
  setSession(nu); closeModal(); toast('邀请码已验证，已进入题库'); go('#/home'); render();
}
function bindAuthKeys(){
  const ic=document.getElementById('iname')||document.getElementById('icode');
  if(ic) ic.addEventListener('keydown',e=>{ if(e.key==='Enter') (document.getElementById('iname')?doNameLogin():doInviteLogin()); });
  ['acc','pwd'].forEach(id=>{ const el=document.getElementById(id); if(el) el.addEventListener('keydown',e=>{ if(e.key==='Enter') doLogin(); }); });
  ['rname','racc','rpwd','rpwd2','rcode'].forEach(id=>{ const el=document.getElementById(id); if(el) el.addEventListener('keydown',e=>{ if(e.key==='Enter') doRegister(); }); });
}
function viewRegister(){
  return `<div class="auth-wrap">
    <div class="topbar" style="position:static;background:transparent;padding:10px 0 0;">
      <div class="side" onclick="go('#/login')" style="cursor:pointer;">‹ 返回</div><h1>注册账号</h1><div class="side right"></div>
    </div>
    <div class="auth-card">
      <div class="field"><label>姓名 / 昵称</label><input id="rname" type="text" placeholder="显示用名字"><div class="hint">不想注册？在登录页直接输入姓名也能进入题库。</div></div>
      <div class="field"><label>账号</label><input id="racc" type="text" placeholder="3-20 位字母、数字或下划线"></div>
      <div class="field"><label>密码</label><input id="rpwd" type="password" placeholder="至少 6 位"></div>
      <div class="field"><label>确认密码</label><input id="rpwd2" type="password" placeholder="再输入一次"></div>
      <div class="err" id="regErr"></div>
      <button class="btn" onclick="doRegister()">注册并登录</button>
      <div class="switch-line">已有账号？<a onclick="go('#/login')">去登录</a></div>
    </div></div>`;
}
function loginHintHtml(){
  return '直接输入姓名即可进入题库，无需邀请码';
}
function guestEnter(){
  let g=S.users.find(u=>u.id==='u_guest');
  if(!g){
    g={id:'u_guest',name:'游客',account:'guest',pwd:'guest'+Math.random().toString(36).slice(2,8),
       role:'user',status:'active',createdAt:today(),guest:true};
    S.users.push(g); save();
  }
  setSession(g); go('#/home'); render(); toast('已进入游客模式，数据只保存在本机');
}
function doLogin(){
  const acc=($('#acc').value||'').trim(), pwd=($('#pwd').value||''), err=$('#loginErr');
  err.textContent='';
  if(!acc||!pwd){ err.textContent='请填写账号和密码'; return; }
  const u=S.users.find(x=>x.account.toLowerCase()===acc.toLowerCase());
  if(!u){ err.textContent='账号不存在'; return; }
  if(u.status==='pending'){ err.textContent='账号正在等待管理员审批'; return; }
  if(u.status==='disabled'){ err.textContent='账号已被禁用，请联系管理员'; return; }
  if(u.pwd!==pwd){ err.textContent='密码错误'; return; }
  setSession(u); closeModal(); toast('登录成功，已切换到 '+u.name); go('#/home'); render();
}
function loginSheet(){
  modal(`<h3>切换账号</h3>
    <div class="field"><label>姓名</label><input id="iname2" type="text" placeholder="输入姓名即可进入" autocomplete="name"></div>
    <button class="btn" onclick="doNameLoginSheet()">用姓名进入</button>
    <div class="switch-line" style="margin-top:12px;">管理员？<a onclick="toggleAdmBox()">用账号密码登录</a></div>
    <div id="admBox" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid var(--line);">
      <div class="field"><label>账号</label><input id="acc" type="text" placeholder="账号" autocomplete="username"></div>
      <div class="field"><label>密码</label><input id="pwd" type="password" placeholder="密码" autocomplete="current-password"></div>
      <div class="err" id="loginErr"></div>
      <button class="btn ghost" onclick="doLogin()">账号密码登录</button>
    </div>
    <button class="btn text" style="margin-top:4px;" onclick="closeModal()">取消</button>
    <div class="ver-link" onclick="closeModal();versionSheet()">
      <b>版本 ${esc(S.meta&&S.meta.version?S.meta.version:'')}</b>
      <span>${esc(S.meta&&S.meta.updatedAt?S.meta.updatedAt:'')}</span>
      <i>›</i>
    </div>`);
}
function doRegister(){
  const name=($('#rname').value||'').trim(), acc=($('#racc').value||'').trim();
  const pwd=($('#rpwd').value||''), pwd2=($('#rpwd2').value||'');
  const err=$('#regErr'); err.textContent='';
  if(!name||!acc||!pwd){ err.textContent='请填写完整信息'; return; }
  if(!nameAllowed(name)){ err.textContent='姓名不在名单内，无法注册'; return; }
  if(!/^[A-Za-z0-9_]{3,20}$/.test(acc)){ err.textContent='账号用 3-20 位字母、数字或下划线'; return; }
  if(pwd.length<6){ err.textContent='密码至少 6 位'; return; }
  if(pwd!==pwd2){ err.textContent='两次输入的密码不一致'; return; }
  if(S.users.some(u=>u.account.toLowerCase()===acc.toLowerCase())){ err.textContent='该账号已存在'; return; }
  const nu={id:uid('u'),name:name,account:acc,pwd:pwd,role:'user',status:'active',createdAt:today(),via:'name:'+name};
  S.users.push(nu);
  save();
  setSession(nu); toast('注册成功，已自动登录'); go('#/home'); render();
}

/* ---------- 首页 ---------- */
function viewHome(me){
  ensureNetwork();
  const list=termSubjects();
  let totalQ=0, doneQ=0;
  list.forEach(s=>{
    const qs=subjectQuestions(s), prog=getProg(s.id);
    totalQ+=qs.length;
    doneQ+=qs.filter(it=>prog.marked[it.pid+'|'+it.qid]).length;
  });
  const pct=totalQ?Math.round(doneQ/totalQ*100):0;
  const recs=myRecs().slice(-2).reverse();
  const isAdmin=me.role==='admin';
  const mv=(S.meta&&S.meta.version)||APP_VER;
  const mt=String((S.meta&&S.meta.updatedAt)||'');
  return `<div class="topbar"><div class="side"></div><h1>2026 级网络工程考试题库</h1>
    <div class="side right" style="display:flex;gap:6px;justify-content:flex-end;">
      <div class="icon-btn" onclick="event.stopPropagation();toggleTheme()" style="font-size:17px;">${themeMode()==='dark'?'☀':'🌙'}</div>
      <div class="icon-btn" onclick="go('#/me')">${mIcon('me')}</div></div></div>
  <div class="page" id="homePage">
    <div class="term-tabs">
      ${TERMS.map(t=>`<div class="tt ${t===curTerm()?'on':''}" onclick="event.stopPropagation();setTerm('${t}')">${esc(termName(t))}</div>`).join('')}
    </div>

    <div class="home-card">
      <div class="hc-top"><span class="prof-link" onclick="profileSheet()">${esc(me.name)}<i>›</i></span><span class="hc-tag">${esc(termName(curTerm()))}</span></div>
      <div class="hc-num"><b>${doneQ}</b><span>/ ${totalQ} 题</span><span class="hc-pct">${pct}%</span></div>
      <div class="hc-bar"><i style="width:${pct}%"></i></div>
      <div class="hc-btns">
        <button class="hc-btn main" onclick="homeChapter()">章节练习</button>
        <button class="hc-btn" onclick="homeMock()">模拟考试</button>
      </div>
    </div>

    <div class="section-title"><h2>题库</h2><span class="tiny" onclick="go('#/bank')">全部 ›</span></div>
    ${list.length?list.map((s,i)=>{
      const qs=subjectQuestions(s), prog=getProg(s.id);
      const d=qs.filter(it=>prog.marked[it.pid+'|'+it.qid]).length;
      const p=qs.length?Math.round(d/qs.length*100):0;
      const c=subjectColor(s,i);
      return `<div class="sub-row" style="--c:${c}" onclick="go('#/subject/${s.id}')">
        <div class="sb-badge" style="background:${c}1a;color:${c}">${esc(s.short||s.name.slice(0,2))}</div>
        <div class="grow" style="min-width:0;">
          <div class="sb-name"><span class="ellipsis">${esc(s.name)}</span><span class="sb-cnt">${d}/${qs.length}</span></div>
          <div class="sb-bar"><i style="width:${p}%;background:${c}"></i></div>
        </div>
        <div class="arrow">›</div>
      </div>`;
    }).join(''):`<div class="card" style="text-align:center;padding:26px 16px;">
      <div style="font-size:14px;color:#5b667a;">${esc(termName(curTerm()))} 还没有题库</div>
      <div class="tiny" style="margin-top:6px;">管理员可在「我的 → 管理后台 → 题库」添加</div></div>`}

    <div class="ver-foot" onclick="versionSheet()"><b>v${esc(mv)}</b><span>· 更新 ${esc(mt.slice(5,16))}</span><i>›</i></div>

    ${recs.length?`<div class="section-title"><h2>最近练习</h2><a class="tiny" onclick="go('#/records')">全部 ›</a></div>
      ${recs.map(r=>`<div class="item" onclick="go('#/result/${r.id}')">
        <div class="score-badge">${Math.round(r.score)}</div>
        <div class="info"><div class="t ellipsis">${esc(r.title)}</div>
          <div class="m">答对 ${r.correct}/${r.qcount} · ${esc(r.submitAt)}</div></div>
        <div class="arrow">›</div></div>`).join('')}`:''}
  </div>`;
}
function homePick(fn){
  const list=termSubjects();
  if(!list.length){ toast('还没有题库'); return; }
  if(list.length===1){ window[fn](list[0].id); return; }
  modal(`<h3>选择题库</h3>${list.map(s=>`<button class="btn line" style="margin-bottom:10px;" onclick="closeModal();${fn}('${s.id}')">${esc(s.name)}</button>`).join('')}`);
}
function homeChapter(){ homePick('chapterSheet'); }
function homeMock(){ homePick('startMockExam'); }
function quickType(){
  const list=termSubjects();
  if(!list.length){ toast('还没有题库'); return; }
  if(list.length===1){ pickType(list[0].id); return; }
  modal(`<h3>选择题库</h3>${list.map(s=>`<button class="btn line" style="margin-bottom:10px;" onclick="pickType('${s.id}')">${esc(s.name)}</button>`).join('')}`);
}
function quickExam(){
  const list=termSubjects(); const ps=[];
  list.forEach(s=>papersOf(s).forEach(m=>ps.push({s:s,m:m})));
  if(!ps.length){ toast('还没有试卷'); return; }
  if(ps.length===1){ showStartPicker(ps[0].s.id,ps[0].m.id); return; }
  modal(`<h3>选择试卷</h3>${ps.map(({s,m})=>`<button class="btn line" style="margin-bottom:10px;" onclick="showStartPicker('${s.id}','${m.id}')">${esc(m.title)}</button>`).join('')}`);
}
function paperItem(s,m){
  const p=m.paper||{questions:[]};
  const total=p.questions.reduce((a,q)=>a+Number(q.score||0),0);
  return `<div class="item" onclick="go('#/paper/${s.id}/${m.id}')">
    <div class="fileicon type-exam">卷</div>
    <div class="info"><div class="t ellipsis">${esc(m.title)}</div>
      <div class="m">${esc(s.name)} · ${p.questions.length} 题 · 满分 ${total} · ${p.duration||30} 分钟</div></div>
    <div class="arrow">›</div></div>`;
}

/* ---------- 题库详情 ---------- */
function clearPaperMarks(sid,mid){
  const m=findMat(sid,mid);
  const n=Object.keys(((getProg(sid).pmarks||{})[mid])||{}).length;
  if(!n){ toast('本卷还没有做题记录'); return; }
  modal(`<h3>清空本卷做题记录</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">将删除《${esc((m&&m.title)||'这份卷')}》的 ${n} 道作答痕迹<br>题目本身不受影响，可以重新再做；章节练习的记录不受影响</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">取消</button>
      <button class="btn danger" onclick="clearPaperMarksDo('${sid}','${mid}')">清空</button>
    </div>`);
}
function clearPaperMarksDo(sid,mid){
  const p=getProg(sid);
  if(p.pmarks) delete p.pmarks[mid];
  const pr=loadPR();
  if(pr && pr.paperId===mid && pr.sid===sid){ pr.judged={}; savePR(); }
  save(); closeModal(); render(); toast('已清空本卷记录');
}
function bindSubject(sid){ /* 详情页交互均为内联 onclick，无需额外绑定；保留以消除历史 ReferenceError */ }
function viewPapers(sid,kind){
  const s=findSubject(sid);
  if(!s) return '<div class="page"><div class="empty">题库不存在</div></div>';
  const isFull=kind==='full';
  const list=papersByKind(sid,kind);
  const prog=getProg(sid);
  return `<div class="topbar"><div class="side" onclick="go('#/subject/${sid}')" style="cursor:pointer;">‹ 返回</div>
    <h1>${isFull?'全真卷':'练习卷'}</h1><div class="side right"></div></div>
  <div class="page">
    <div class="doc-title">${esc(s.name)} · ${isFull?'全真卷':'练习卷'}</div>
    <div class="doc-meta"><span class="tag">${esc(s.name)}</span><span class="tag gray">按考试题型 · 100 分</span></div>
    ${isFull?'<div class="hint" style="margin:10px 0 4px;">全真卷按老师出题方式命题，题型、题量、分值对齐期末卷面，覆盖全书章节；当成期末考试掐时间做完，及格就稳。</div>'
            :'<div class="hint" style="margin:10px 0 4px;">练习卷与全真卷题型、题量、分值完全一致（满分 100），只是换一批题；两套练熟再掐时间做全真卷。</div>'}
    ${list.length?list.map(m=>{
      const p=m.paper||{questions:[]};
      const total=p.questions.reduce((a,q)=>a+Number(q.score||0),0);
      const me0=currentUser();
      const rec=(S.records||[]).filter(r=>r.paperId===m.id&&(!me0||recOwner(r)===ownerKey(me0)))
        .sort((a,b)=>String(b.submitAt||'').localeCompare(String(a.submitAt||'')))[0];
      const marks=Object.keys(((getProg(sid).pmarks||{})[m.id])||{}).length;
      return `<div class="item" style="margin-bottom:10px;" onclick="showStartPicker('${sid}','${m.id}')">
        <div class="fileicon ${isFull?'type-exam':''}" style="${isFull?'':'background:#eef4ff;color:#3b6fe0;'}">${isFull?'真':'练'}</div>
        <div class="info"><div class="t ellipsis">${esc(m.title)}</div>
          <div class="m">${p.questions.length} 题 · 满分 ${total} · ${p.duration||30} 分钟${rec?' · 上次 '+(rec.score!=null?rec.score:0)+' 分（'+rec.got+'/'+rec.total+'）':''}${marks?' · 已做 '+marks+' 题':''}</div></div>
        ${marks?`<div class="ch-clear" onclick="event.stopPropagation();clearPaperMarks('${sid}','${m.id}')">清空</div>`:''}
        <div class="arrow">›</div></div>`;
    }).join(''):'<div class="empty">还没有'+ (isFull?'全真卷':'练习卷') +'</div>'}
    ${isFull?`<button class="btn line" style="margin-top:6px;" onclick="startMockExam('${sid}')">随机组卷模拟考（${mockPlanCount(sid)} 题）</button>`:''}
  </div>`;
}
function viewSubject(sid){
  const s=findSubject(sid);
  if(!s) return '<div class="page"><div class="empty">题库不存在</div></div>';
  const qs=subjectQuestions(s), prog=getProg(sid);
  const done=qs.filter(it=>prog.marked[it.pid+'|'+it.qid]).length;
  const papers=papersOf(s), outlines=s.materials.filter(m=>!m.paper);
  const chs=chapterList(sid);
  return `<div class="topbar"><div class="side" onclick="go('#/home')" style="cursor:pointer;">‹ 返回</div>
    <h1>题库详情</h1><div class="side right"></div></div>
  <div class="page">
    <div class="sub-head">
      <div class="sb-badge">${esc(s.short||s.name.slice(0,2))}</div>
      <div class="grow" style="min-width:0;">
        <div class="sb-n ellipsis">${esc(s.name)}</div>
        <div class="sb-m">${esc(s.term||TERMS[0])} · ${qs.length} 道题 · ${chs.length} 章</div>
        <div class="sb-m">已练 ${done} / ${qs.length} 题</div>
      </div>
    </div>

    <div class="four-card" style="margin-top:14px;">
      <div class="fc" onclick="go('#/papers/${sid}/practice')">
        <div class="fc-ic">练</div><div class="fc-t">练习卷</div>
        <div class="fc-s">${papersByKind(sid,'practice').length} 套</div>
      </div>
      <div class="fc" onclick="go('#/papers/${sid}/full')">
        <div class="fc-ic">真</div><div class="fc-t">全真卷</div>
        <div class="fc-s">${papersByKind(sid,'full').length} 套</div>
      </div>
      <div class="fc" onclick="go('#/fav')">
        <div class="fc-ic">${mIcon('star')}</div><div class="fc-t">我的收藏</div><div class="fc-s">${subjFavCount(sid)} 题</div>
      </div>
      <div class="fc" onclick="go('#/wrong/${sid}')">
        <div class="fc-ic">${mIcon('cross')}</div><div class="fc-t">我的错题</div><div class="fc-s">${wrongList(sid).length} 题</div>
      </div>
    </div>

    <div class="type-entry" onclick="go('#/types/${sid}')">
      <div class="te-ic">型</div>
      <div class="grow" style="min-width:0;">
        <div class="te-t">按考试题型刷题</div>
        <div class="te-s">${examGroups(sid).length} 种题型 · 点进去只练这一种</div>
      </div>
      <div class="arrow">›</div>
    </div>

    ${outlines.length?`<div class="section-title"><h2>考纲</h2><span class="tiny">${outlines.length} 份</span></div>
      ${outlines.map(m=>outlineItem(s,m)).join('')}`:''}

    <div class="section-title"><h2>章节</h2><span class="tiny">${chs.length} 章</span></div>
    ${chs.map(c=>{
      const p=Math.round(c.done/c.count*100);
      return `<div class="ch-row" onclick="startChapter('${sid}',${c.no})">
        <div class="grow" style="min-width:0;">
          <div class="ch-n ellipsis">${esc(c.name)}</div>
          <div class="ch-bar"><i style="width:${p}%"></i></div>
        </div>
        <div class="ch-r">${c.done}/${c.count}</div>
        ${c.done?`<div class="ch-clear" onclick="event.stopPropagation();clearChapter('${sid}',${c.no})">清空</div>`:''}
      </div>`;
    }).join('')||'<div class="empty">还没有题目</div>'}

    ${(()=>{
      const pl=papers.filter(m=>(m.pk||(m.examPaper?'full':'practice'))==='practice');
      const fl=papers.filter(m=>(m.pk||(m.examPaper?'full':'practice'))==='full');
      return (pl.length?`<div class="section-title"><h2>练习卷</h2><span class="tiny">${pl.length} 套</span></div>
        ${pl.map(m=>paperItem(s,m)).join('')}`:'')
        + (fl.length?`<div class="section-title"><h2>全真卷</h2><span class="tiny">${fl.length} 套</span></div>
        ${fl.map(m=>paperItem(s,m)).join('')}`:'');
    })()}
  </div>`;
}
function chapterSheet(sid){
  const s=findSubject(sid);
  const chs=chapterList(sid);
  if(!chs.length){ toast('还没有题目'); return; }
  modal(`<h3>章节练习</h3>
    <div class="hint" style="text-align:center;margin:-8px 0 14px;">选择要练的章节，答错立即给答案</div>
    ${chs.map(c=>`<div class="ch-row" style="background:#f7f9fd;border-radius:12px;margin-bottom:8px;" onclick="closeModal();startChapter('${sid}',${c.no})">
      <div class="grow" style="min-width:0;"><div class="ch-n ellipsis">${esc(c.name)}</div></div>
      <div class="ch-r">${c.done}/${c.count}</div>
      ${c.done?`<div class="ch-clear" onclick="event.stopPropagation();clearChapter('${sid}',${c.no},true)">清空</div>`:''}</div>`).join('')}
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
function pickPaper(sid){
  const s=findSubject(sid); const ps=papersOf(s);
  if(!ps.length){ toast('还没有试卷'); return; }
  if(ps.length===1){ showStartPicker(sid,ps[0].id); return; }
  modal(`<h3>选择试卷</h3>${ps.map(m=>`<button class="btn line" style="margin-bottom:10px;" onclick="showStartPicker('${sid}','${m.id}')">${esc(m.title)}（${m.paper.questions.length} 题）</button>`).join('')}`);
}
function outlineItem(s,m){
  return `<div class="item" onclick="go('#/doc/${s.id}/${m.id}')">
    <div class="fileicon">纲</div>
    <div class="info"><div class="t ellipsis">${esc(m.title)}</div>
      <div class="m">${esc(s.name)} · 考纲 · 更新 ${esc(m.updatedAt||'')}</div></div>
    <div class="arrow">›</div></div>`;
}

/* ---------- 考纲详情 ---------- */
function renderOutline(text){
  const lines=String(text||'').split(/\r?\n/);
  const toc=[]; let html='', n=0, buf=[];
  const flushP=()=>{ if(buf.length){ html+='<p class="oc-p">'+buf.map(esc).join('<br>')+'</p>'; buf=[]; } };
  lines.forEach(raw=>{
    const line=raw.replace(/\s+$/,'');
    if(!line.trim()){ flushP(); return; }
    if(line.indexOf('# ')==0){
      flushP(); n++;
      const t=line.slice(2).trim();
      toc.push({id:'och'+n,t:t});
      html+='<h3 class="oc-h" id="och'+n+'"><span class="oc-n">'+n+'</span><span class="oc-t">'+esc(t)+'</span><span class="oc-top" onclick="goTop()">↑ 顶部</span></h3>';
    } else if(line.indexOf('## ')==0){
      flushP(); html+='<div class="oc-sh">'+esc(line.slice(3).trim())+'</div>';
    } else if(line.charAt(0)==='!'){
      flushP();
      const t=line.replace(/^!\s*/,'').replace(/^雷点[：:]\s*/,'');
      html+='<div class="oc-warn"><b>雷点</b>'+esc(t)+'</div>';
    } else if(line.indexOf('- ')==0){
      flushP(); html+='<div class="oc-li">'+esc(line.slice(2).trim())+'</div>';
    } else { buf.push(line.trim()); }
  });
  flushP();
  return {html:html,toc:toc};
}
function goTop(){
  try{ window.scrollTo({top:0,behavior:'smooth'}); }
  catch(e){ window.scrollTo(0,0); }
}
function jumpOutline(id){
  const el=document.getElementById(id);
  if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth',block:'start'});
}
function applyDBFinal(data){
  try{
    const D=data||S;
    const d=(D.subjects||[]).find(x=>x.id==='s_db');
    if(!d||!Array.isArray(d.materials)) return;
    const mats={}; d.materials.forEach(m=>mats[m.id]=m);
    const pick=(mid,i,hint)=>{
      const m=mats[mid]; const arr=(m&&m.paper&&Array.isArray(m.paper.questions))?m.paper.questions:[];
      const q=arr[i-1];
      if(q&&(!hint||String(q.stem).indexOf(hint)>-1)) return q;
      return arr.find(x=>hint&&String(x.stem).indexOf(hint)>-1)||null;
    };
    const bank=mats['m_d5']||d.materials.find(m=>m.paper&&!m.paperOnly);
    if(bank&&bank.paper&&Array.isArray(bank.paper.questions)){
      const has={}; bank.paper.questions.forEach(q=>has[q.id]=1);
      DB_FINAL.texts.forEach(t=>{ if(!has[t.id]){ bank.paper.questions.push(JSON.parse(JSON.stringify(t))); has[t.id]=1; } });
    }
    const build=()=>{
      const qs=[];
      DB_FINAL.picks.forEach((p,n)=>{
        const src=pick(p.mid,p.i,p.hint);
        if(src){ const q=JSON.parse(JSON.stringify(src)); q.id='qdf'+n; q.score=p.score; q.grp=p.grp; q.ch=p.ch; qs.push(q); }
      });
      DB_FINAL.texts.forEach((t,n)=>{ const q=JSON.parse(JSON.stringify(t)); q.id='qdft'+(n<9?'0':'')+(n+1); qs.push(q); });
      return qs;
    };
    const info={type:'试卷', paperOnly:true, examPaper:true, title:'数据库 期末全真模拟卷（按考场题型）', updatedAt:'2026-12-22', url:'',
      content:'严格按老师试卷首页结构：单选 20×1=20 → 判断 10×1=10 → 简答 3×5=15 → 综合分析 3×15=45 → 数据库设计 2×5=10，共 38 题，满分 100。',
      paper:{duration:120, pass:60, questions:[]}};
    let old=d.materials.find(m=>m.id==='m_d6');
    if(!old){ const m=Object.assign({id:'m_d6'},info); m.paper.questions=build(); m.dv=2; d.materials.push(m); }
    else if(old.dv!==2||!old.paper||!Array.isArray(old.paper.questions)||old.paper.questions.length!==38||(old.paper.questions[0]&&old.paper.questions[0].type!=='single')){
      old.type='试卷'; old.paperOnly=true; old.examPaper=true; old.title=info.title; old.content=info.content; old.updatedAt=info.updatedAt;
      old.paper=old.paper||{}; old.paper.duration=120; old.paper.pass=60; old.paper.questions=build(); old.dv=2;
    }
  }catch(e){}
}
function applyCP2(data){
  try{
    const D=data||S;
    const c=(D.subjects||[]).find(x=>x.id==='s_c');
    if(!c||!Array.isArray(c.materials)) return;
    const qs=C_P2.questions;
    const p2id={}; qs.forEach(q=>p2id[q.id]=1);
    const bank=c.materials.find(m=>m.id==='m_c2');
    const paper1=c.materials.find(m=>m.id==='m_c3');
    if(bank&&bank.paper&&Array.isArray(bank.paper.questions)){
      let arr=bank.paper.questions;
      if(paper1&&paper1.paper&&paper1.paper.questions===arr){ arr=JSON.parse(JSON.stringify(arr)); bank.paper.questions=arr; }
      const has={};
      arr.forEach(q=>has[q.id]=1);
      qs.forEach(q=>{ if(q.id==='qc2s17') return; if(!has[q.id]){ arr.push(JSON.parse(JSON.stringify(q))); has[q.id]=1; } });
      bank.paper.questions=arr.filter(q=>q.id!=='qc2s17');
      bank.content='复习题一、复习题二合计 90 题（各 45 题），按 7 章知识点归类。';
      bank.title='C语言 章节练习题库（复习题一 + 复习题二 · 90 题）';
      bank.updatedAt='2026-12-22';
    }
    if(paper1&&paper1.paper&&Array.isArray(paper1.paper.questions)&&paper1.paper.questions.some(q=>p2id[q.id])){
      paper1.paper.questions=paper1.paper.questions.filter(q=>!p2id[q.id]);
      paper1.paper.questions=JSON.parse(JSON.stringify(paper1.paper.questions));
    }
    if(!c.materials.some(m=>m.id==='m_c4')){
      c.materials.push({id:'m_c4', type:'试卷', paperOnly:true, title:'C语言 期末复习题（二）· 全真试卷（按考卷顺序）', updatedAt:'2026-12-22', url:'',
        content:'严格按 Word 原卷顺序：单选 25 题 → 判断 12 题 → 画图与程序阅读 3 题 → 程序填空 2 题 → 程序设计 3 题，共 45 题，满分 100。第 15 题选项缺陷已修正（A 改为 i<4），答案唯一。',
        paper:{duration:120, pass:60, questions:qs.map(q=>JSON.parse(JSON.stringify(q)))}});
    }
  }catch(e){}
}
function applyOutlineV2(data){
  try{
    const D=data||S;
    if(!D||!Array.isArray(D.subjects)) return;
    D.subjects.forEach(sb=>(sb.materials||[]).forEach(m=>{
      const req=(typeof OUTLINE_VER!=='undefined'&&OUTLINE_VER[m.id])||(typeof OUTLINE_VER2!=='undefined'&&OUTLINE_VER2[m.id])||3;
      if(OUTLINE_V2[m.id] && !(m.ov>=req)){ m.content=OUTLINE_V2[m.id]; m.ov=req; }
    }));
  }catch(e){}
}
function viewDoc(sid,mid){
  const s=findSubject(sid), m=findMat(sid,mid);
  if(!s||!m) return '<div class="page"><div class="empty">内容不存在</div></div>';
  const R=renderOutline(m.content||'');
  const body=R.html;
  const me=currentUser(), isAdmin=!!(me&&me.role==='admin');
  return `<div class="topbar"><div class="side" onclick="history.back()" style="cursor:pointer;">‹ 返回</div>
    <h1>考纲</h1><div class="side right">${isAdmin?`<div class="icon-btn" onclick="go('#/edit/${sid}/${mid}')">✎</div>`:''}</div></div>
  <div class="page">
    <div class="doc-title">${esc(m.title)}</div>
    <div class="doc-meta"><span class="tag">${esc(s.name)}</span><span class="tag gray">考纲</span>
      <span class="tiny">更新于 ${esc(m.updatedAt||'')}${m.editedBy?' · '+esc(m.editedBy):''}</span></div>
    ${R.toc.length>1?`<div class="oc-toc">${R.toc.map(x=>`<span class="oc-chip" onclick="jumpOutline('${x.id}')">${esc(x.t)}</span>`).join('')}</div>`:''}
    <div class="card"><div class="doc-body">${body||'（还没有内容，点右上角编辑）'}</div></div>
    <div class="doc-actions">
      ${isAdmin?`<button class="btn ghost" onclick="go('#/edit/${sid}/${mid}')">编辑考纲</button>`:''}
      <button class="btn line" onclick="copyOutline('${sid}','${mid}')">复制全文</button>
      <button class="btn ghost" onclick="goTop()">↑ 返回顶部</button>
    </div>
    <div class="hint" style="margin-top:14px;">${isAdmin?'考纲只有管理员可以修改，改完立即生效。':'考纲由管理员维护，如需修改可联系管理员。'}</div>
  </div>`;
}
function copyOutline(sid,mid){
  const m=findMat(sid,mid); if(!m) return;
  const text=m.title+'\n\n'+(m.content||'')+(m.url?'\n\n附件：'+m.url:'');
  copyText(text);
}

/* ---------- 考纲编辑 ---------- */
function viewEdit(sid,mid){
  const me=currentUser();
  if(!me||me.role!=='admin') return '<div class="page"><div class="empty">只有管理员可以修改考纲</div></div>';
  const s=findSubject(sid), m=findMat(sid,mid);
  if(!s||!m) return '<div class="page"><div class="empty">内容不存在</div></div>';
  return `<div class="topbar"><div class="side" onclick="history.back()" style="cursor:pointer;">‹ 返回</div>
    <h1>编辑考纲</h1><div class="side right"><div class="icon-btn" onclick="saveOutline('${sid}','${mid}')">保存</div></div></div>
  <div class="page">
    <div class="field"><label>标题</label><input id="ed_title" value="${esc(m.title)}"></div>
    <div class="field"><label>正文</label><textarea id="ed_body" style="min-height:340px;">${esc(m.content||'')}</textarea>
      <div class="hint">可以直接粘贴自己整理的重点、老师划的范围，支持换行分段。</div></div>
    <div class="field"><label>附件链接（选填）</label><input id="ed_url" value="${esc(m.url||'')}" placeholder="https:// 网盘或文件链接"></div>
    <button class="btn" onclick="saveOutline('${sid}','${mid}')">保存修改</button>
  </div>`;
}
function saveOutline(sid,mid){
  const me0=currentUser();
  if(!me0||me0.role!=='admin'){ toast('只有管理员可以修改考纲'); return; }
  const m=findMat(sid,mid); if(!m) return;
  const title=($('#ed_title').value||'').trim(), body=($('#ed_body').value||''), url=($('#ed_url').value||'').trim();
  if(!title){ toast('标题不能为空'); return; }
  m.title=title; m.content=body; m.url=url; m.updatedAt=today();
  const me=currentUser(); if(me) m.editedBy=me.name;
  save(); toast('已保存'); go('#/doc/'+sid+'/'+mid); render();
}

/* ---------- 试卷介绍页 ---------- */
function viewPaper(sid,mid){
  const s=findSubject(sid), m=findMat(sid,mid);
  if(!s||!m||!m.paper) return '<div class="page"><div class="empty">试卷不存在</div></div>';
  const p=m.paper, total=p.questions.reduce((a,q)=>a+Number(q.score||0),0);
  const me=currentUser();
  const mine=myRecs().filter(r=>r.paperId===m.id);
  const best=mine.length?Math.max.apply(null,mine.map(r=>r.score)):null;
  return `<div class="topbar"><div class="side" onclick="history.back()" style="cursor:pointer;">‹ 返回</div>
    <h1>试卷</h1><div class="side right"><div class="icon-btn" onclick="toggleFav('${sid}','${mid}')">${isFav(mid)?'★':'☆'}</div></div></div>
  <div class="page">
    <div class="paper-head"><h2>${esc(m.title)}</h2>
      <div style="font-size:12.5px;opacity:.9;">${esc(s.name)}</div>
      <div class="paper-stats">
        <div><b>${p.questions.length}</b>题目</div>
        <div><b>${total}</b>满分</div>
        <div><b>${p.duration||30}</b>分钟</div>
        <div><b>${p.pass||60}</b>及格线</div>
      </div></div>
    <div class="card" style="margin-top:14px;">
      <div class="title-s" style="margin-bottom:8px;">练习说明</div>
      <div class="doc-body" style="font-size:14px;">${esc(m.content||'答对自动进入下一题，答错立即给出答案与解析。')}</div>
      ${m.url?`<div style="margin-top:12px;"><a href="${esc(m.url)}" target="_blank" rel="noopener">📎 打开原始试卷附件</a></div>`:''}
    </div>
    ${best!==null?`<div class="hint" style="margin-top:12px;">你已练 ${mine.length} 次，最高 ${best} 分。</div>`:''}
    <div style="margin-top:18px;"><button class="btn" onclick="startPaper('${sid}','${mid}',0)">开始练习</button></div>
    ${mine.length?`<div class="doc-actions"><button class="btn line" onclick="go('#/records')">查看我的记录</button></div>`:''}
  </div>`;
}

/* ---------- 刷题引擎（顺序 / 随机 / 题型 / 错题 / 整卷） ---------- */
let PR=null;
function loadPR(){
  if(PR) return PR;
  try{ PR=JSON.parse(localStorage.getItem(KEY+'_prac')||'null'); }catch(e){ PR=null; }
  return PR;
}
function savePR(){
  try{ if(PR) localStorage.setItem(KEY+'_prac',JSON.stringify(PR)); else localStorage.removeItem(KEY+'_prac'); }catch(e){}
}
function wipeAllMarks(){
  modal(`<h3>清空全部做题记录</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">将清空：所有卷子的作答轨迹、章节练习痕迹、错题、练习成绩记录，以及未交卷的答题进度。</p>
    <p class="muted" style="text-align:center;margin:0 0 16px;">题库、试卷、收藏不受影响，清空后无法恢复。</p>
    <div style="display:flex;gap:10px;"><button class="btn line" onclick="closeModal()">取消</button>
    <button class="btn danger" onclick="wipeAllDo()">确认清空</button></div>`);
}
function wipeAllDo(){
  S.prog={}; S.records=[];
  S.wipeVer=5;
  PR=null;
  try{ localStorage.removeItem(KEY+'_prac'); }catch(e){}
  /* 用户主动清空：备份同步清掉，否则下次启动会被当成“记录变少”自动恢复 */
  try{ localStorage.removeItem(PKEY+'_bak'); localStorage.removeItem(PKEY+'_at'); }catch(e){}
  try{ save(); }catch(e){}
  closeModal(); toast('已清空全部做题记录'); go('#/home'); render();
}
function stopTimer(){}
function bindExam(){}

function showStartPicker(sid,mid){ startPaper(sid,mid,0); }
function startPractice(sid,title,items,mode,idx,exam,paperId,chap){
  const s=findSubject(sid);
  if(!s) return;
  if(!items||!items.length){ toast('这里还没有题目'); return; }
  idx=Math.max(0,Math.min(idx||0,items.length-1));
  PR={sid:sid,title:title,items:items,idx:idx,mode:mode||'answer',judged:{},exam:!!exam,paperId:paperId||'',chap:chap||0,startedAt:Date.now()};
  const prog=getProg(sid);
  const src=paperId ? ((prog.pmarks||{})[paperId]||{}) : (prog.marked||{});
  items.forEach(it=>{ const k=it.pid+'|'+it.qid; if(src[k]) PR.judged[k]=src[k]; });
  savePR(); closeModal(); go('#/practice'); render();
}
function startSeq(sid){
  const s=findSubject(sid); if(!s) return;
  const items=subjectQuestions(s).map(it=>({pid:it.pid,qid:it.qid}));
  const prog=getProg(sid);
  startPractice(sid,s.name+' · 顺序练习',items,'answer',prog.last||0,false,'');
}
function startRandom(sid){
  const s=findSubject(sid); if(!s) return;
  const items=subjectQuestions(s).map(it=>({pid:it.pid,qid:it.qid}));
  for(let i=items.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=items[i]; items[i]=items[j]; items[j]=t; }
  startPractice(sid,s.name+' · 随机练习',items,'answer',0,false,'');
}
function grpRank(g){
  const s=String(g||'');
  if(/单项选择|单选/.test(s)) return 10;
  if(/多项选择|多选/.test(s)) return 15;
  if(/判断/.test(s)) return 20;
  if(/画图/.test(s)) return 30;
  if(/阅读/.test(s)) return 32;
  if(/程序填空|填空/.test(s)) return 40;
  if(/简答/.test(s)) return 50;
  if(/改错/.test(s)) return 60;
  if(/综合分析/.test(s)) return 70;
  if(/程序设计|编程/.test(s)) return 80;
  if(/设计/.test(s)) return 85;
  return 95;
}
function grpBadge(n){
  const s=String(n||'').replace(/^程序/,'').replace(/题$/,'');
  return (s||String(n||'')).slice(0,2);
}
function stripNo(g){ return String(g||'').replace(/^[（(]?[一二三四五六七八九十]+[)）、.．]\s*/,'').trim(); }
function grpTag(q){
  const n=qGrpName({q});
  const m={'单项选择题':'单选','判断题':'判断','画图题':'画图','程序阅读题':'阅读','程序填空题':'填空','程序设计题':'设计'};
  return m[n]||n.replace(/题$/,'');
}
function qGrpName(r){
  if(!r||!r.q) return '';
  const q=r.q;
  const raw=stripNo(q.grp||typeLabel(q.type||'single'));
  const stem=q.stem||'';
  if(/画图/.test(raw) || (/阅读/.test(raw) && /画图/.test(raw))){
    const draw=/(画出|绘制|画一|画一张|画一幅|流程图|程序框图|N-S|结构图)/.test(stem);
    const read=/运行结果|输出结果|写出.{0,6}结果/.test(stem);
    return (draw && !read) ? '画图题' : '程序阅读题';
  }
  if(/阅读/.test(raw) && /流程图|画出|绘制|N-S|程序框图/.test(stem) && !/运行结果|输出结果/.test(stem)) return '画图题';
  if(/程序设计|编程/.test(raw) && /___/.test(stem)) return '程序填空题';
  if(/填空/.test(raw) && !/___/.test(stem)) return '程序设计题';
  return raw;
}
function sortByType(items){
  const arr=items.map((it,i)=>{
    const r=qByKey(it.pid,it.qid);
    const g=qGrpName(r);
    return {it:it,rank:grpRank(g),i:i};
  });
  arr.sort((a,b)=> a.rank!==b.rank ? a.rank-b.rank : a.i-b.i);
  return arr.map(x=>x.it);
}
function groupKey(it){
  const g=qGrpName(it)||typeLabel((it.q&&it.q.type)||'single');
  const r=grpRank(g);
  return r===95?('x:'+g):('r'+r);
}
function examGroups(sid){
  const s=findSubject(sid); if(!s) return [];
  const qs=subjectQuestions(s);
  const map={};
  qs.forEach(it=>{
    const k=groupKey(it);
    const raw=qGrpName(it)||typeLabel((it.q&&it.q.type)||'single');
    const g=map[k]||(map[k]={name:raw,names:{},count:0,done:0,items:[]});
    g.names[raw]=(g.names[raw]||0)+1;
    g.count++;
    g.items.push(it);
  });
  const prog=getProg(sid);
  Object.keys(map).forEach(k=>{
    const g=map[k];
    let best=g.name, bv=-1;
    Object.keys(g.names).forEach(n=>{ if(g.names[n]>bv){bv=g.names[n];best=n;} });
    g.name=best;
    g.done=g.items.filter(it=>prog.marked&&prog.marked[it.pid+'|'+it.qid]).length;
    if(r=grpRank(g.name),r===80 && g.names['程序设计题']) g.name='程序设计题';
    g.rank=r;
  });
  return Object.keys(map).map(k=>map[k]).sort((a,b)=>{
    const d=a.rank-b.rank;
    return d!==0?d:a.count-b.count;
  });
}
function startGroup(sid,grp){
  const s=findSubject(sid); if(!s) return;
  const g=examGroups(sid).find(x=>x.name===grp);
  if(!g||!g.items.length){ toast('这个题型还没有题目'); return; }
  const items=g.items.slice().sort((a,b)=>{
    const ca=Number((a.q&&a.q.ch)||0), cb=Number((b.q&&b.q.ch)||0);
    return ca-cb;
  }).map(it=>({pid:it.pid,qid:it.qid}));
  startPractice(sid,s.name+' · '+grp+'专项',items,'answer',0,false,'');
  if(PR){ PR.official=false; PR.group=grp; savePR(); }
}
function viewTypes(sid){
  const s=findSubject(sid);
  if(!s) return '<div class="page"><div class="empty">题库不存在</div></div>';
  const groups=examGroups(sid);
  const qs=subjectQuestions(s);
  const totalScore=0;
  return `<div class="topbar"><div class="side" onclick="go('#/subject/${sid}')" style="cursor:pointer;">‹ 返回</div>
    <h1>题型专项</h1><div class="side right"></div></div>
  <div class="page">
    <div class="doc-title">${esc(s.name)} · 按考试题型</div>
    <div class="doc-meta"><span class="tag">${qs.length} 题</span><span class="tag gray">${groups.length} 种题型</span></div>
    ${groups.length?groups.map(g=>{
      const p=g.count?Math.round(g.done/g.count*100):0;
      return `<div class="type-row" onclick="startGroup('${sid}','${esc(g.name).replace(/'/g,"\\'")}')">
        <div class="tr-badge">${esc(grpBadge(g.name))}</div>
        <div class="grow" style="min-width:0;">
          <div class="tr-n"><span class="ellipsis">${esc(g.name)}</span></div>
          <div class="tr-bar"><i style="width:${p}%"></i></div>
        </div>
        <div class="tr-c">${g.count} 题</div>
        <div class="tr-r">${g.done}/${g.count}</div>
        <div class="arrow">›</div>
      </div>`;
    }).join(''):'<div class="empty">还没有题目</div>'}
    <div class="tiny" style="text-align:center;margin:14px 0 4px;">合计 ${qs.length} 题 · ${groups.length} 种题型，顺序与考卷一致；专项只计正确率</div>
  </div>`;
}
function pickType(sid){
  const groups=examGroups(sid);
  if(!groups.length){ toast('还没有题目'); return; }
  modal(`<h3>选择题型</h3>${groups.map(g=>
    `<button class="btn line" style="margin-bottom:10px;" onclick="closeModal();startGroup('${sid}','${esc(g.name).replace(/'/g,"\\'")}')">${esc(g.name)} · ${g.count} 题</button>`).join('')}`);
}
function startType(sid,t){
  const s=findSubject(sid);
  const items=subjectQuestions(s).filter(x=>(x.q.type||'single')===t).map(it=>({pid:it.pid,qid:it.qid}));
  startPractice(sid,s.name+' · '+typeLabel(t),items,'answer',0,false,'');
}
function startPaper(sid,mid,idx){
  const s=findSubject(sid), m=findMat(sid,mid);
  if(!s||!m||!m.paper) return;
  const items=sortByType(m.paper.questions.map(q=>({pid:m.id,qid:q.id})));
  startPractice(sid,m.title,items,'answer',idx||0,true,m.id);
  if(PR){ PR.official=true; savePR(); render(); }
}
function startWrong(sid){
  const s=findSubject(sid);
  const list=wrongList(sid);
  if(!list.length){ toast('还没有错题，先去练几题'); return; }
  startPractice(sid,s.name+' · 我的错题',list.map(it=>({pid:it.pid,qid:it.qid})),'answer',0,false,'');
  if(PR){ PR.judged={}; PR.draft={}; PR.revealed={}; PR.wrongMode=true; savePR(); }
}

function prQ(i){
  const pr=loadPR(); if(!pr) return null;
  const it=pr.items[i]; if(!it) return null;
  const r=qByKey(it.pid,it.qid);
  if(!r) return null;
  return {q:r.q,m:r.m,s:r.s,key:it.pid+'|'+it.qid};
}
function prIndex(){ const pr=loadPR(); if(!pr) return -1; return Math.max(0,Math.min(pr.idx,pr.items.length-1)); }

function viewPractice(){
  const pr=loadPR();
  if(!pr) return `<div class="page"><div class="empty">没有进行中的练习</div>
    <button class="btn" onclick="go('#/home')">返回首页</button></div>`;
  const i=prIndex();
  const last=i===pr.items.length-1;
  let chNav='', prevC=null, nextC=null, chList=[], doneAll=false;
  if(pr.chap){
    chList=chapterList(pr.sid);
    const k=chList.findIndex(x=>x.no===pr.chap);
    prevC=k>0?chList[k-1]:null;
    nextC=(k>=0&&k<chList.length-1)?chList[k+1]:null;
    doneAll=pr.items.every(it=>pr.judged&&pr.judged[it.pid+'|'+it.qid]);
    const cur=chList[k];
    chNav=`<div class="prac-chap">
      <div class="cc ${prevC?'':'off'}" onclick="switchChapter(-1)">‹ 上一章</div>
      <div class="cm">${cur?'第 '+pr.chap+' / '+chList.length+' 章 · '+esc(cur.name):'第 '+pr.chap+' 章'}</div>
      <div class="cc ${nextC?'':'off'}" onclick="switchChapter(1)">下一章 ›</div>
    </div>`;
  }
  const jumpNext=last && pr.chap && nextC && doneAll;
  const rightLabel=last?(jumpNext?'下一章 ›':'查看成绩'):'下一题';
  const rightFn=last?(jumpNext?'switchChapter(1)':'nextQ()'):'nextQ()';
  return `<div class="prac ${pr.chap?'has-chap':''}">
    <div class="prac-top">
      <div class="side" onclick="quitPractice()" style="width:44px;font-size:15px;cursor:pointer;">‹</div>
      <div class="ttl ellipsis">${esc(pr.title)}</div>
      <div style="width:44px;text-align:right;">${(()=>{
        const it=pr.items[i]; if(!it) return '';
        const on=isQFav(it.pid,it.qid);
        return `<span style="font-size:19px;color:${on?'#B26A00':'#c6cedb'};padding:2px 4px;" onclick="toggleQFav('${it.pid}','${it.qid}')">★</span>`;
      })()}</div>
    </div>
    <div class="seg">
      <div class="sg ${pr.mode==='answer'?'on':''}" onclick="setMode('answer')">答题</div>
      <div class="sg ${pr.mode==='recite'?'on':''}" onclick="setMode('recite')">背题</div>
    </div>
    <div class="prac-body" id="prac-body">${pracCardHtml()}</div>
    ${chNav}
    <div class="prac-foot">
      <button class="nbtn" onclick="prevQ()" ${i===0?'disabled style="opacity:.45"':''}>上一题</button>
      <div class="qcount" onclick="sectionSheet()">${i+1} / ${pr.items.length} 题</div>
      <button class="nbtn ${jumpNext?'cbtn':''}" onclick="${rightFn}">${rightLabel}</button>
    </div>
  </div>`;
}
function mockScore(q){
  const s=Number(q && q.score);
  return s>0?s:1;
}
function scoreOf(pr,q){ return (pr&&pr.official)?mockScore(q):1; }
function pracCardHtml(){
  const pr=loadPR(); if(!pr) return '';
  const i=prIndex();
  const cur=prQ(i);
  if(!cur) return '<div class="empty">题目已被删除</div>';
  const q=cur.q, key=cur.key;
  if((q.type||'single')==='text') return textCardHtml(q,key,pr,i);
  const res=pr.judged[key];
  const isJudge=(q.type==='judge');
  const opts=isJudge?['对','错']:(q.options||[]);
  const showAns=(pr.mode==='recite')||!!res;
  const lines=opts.map((o,idx)=>{
    let cls='oline';
    if(showAns && idx===q.answer) cls+=' ok';
    else if(res && idx===res.picked && !res.ok) cls+=' bad';
    let mark=String.fromCharCode(65+idx);
    if(showAns && idx===q.answer) mark='✓';
    else if(res && idx===res.picked && !res.ok) mark='✗';
    return `<div class="${cls}" onclick="pick(${idx})">
      <div class="c">${mark}</div><div class="txt">${esc(o)}</div></div>`;
  }).join('');
  const rightText=isJudge?(q.answer===0?'对':'错'):(opts[q.answer]||'');
  const sObj=findSubject(pr.sid);
  const chName=(sObj&&sObj.chapters&&sObj.chapters[(q.ch||1)-1])||'';
  let ans='';
  if(showAns){
    ans=`<div class="ansbox">${chName?`<div style="margin-bottom:6px;color:#8b95a7;">所属章节：${esc(chName)}</div>`:''}
      <div>正确答案：<b>${String.fromCharCode(65+q.answer)}. ${esc(rightText)}</b>　${q.analysis?'<span style="color:#8b95a7;">·</span>':''}</div>
      ${q.analysis?`<div style="margin-top:6px;">解析：${esc(q.analysis)}</div>`:''}
      ${res&&!res.ok?`<div style="margin-top:6px;color:#B3261E;">你选了 ${String.fromCharCode(65+res.picked)}. ${esc(isJudge?(res.picked===0?'对':'错'):(opts[res.picked]||''))}</div>`:''}
    </div>`;
  }
  return `<div class="qhead">
      <div class="lt"><span class="qno">第 ${i+1} 题</span><span class="chip">${esc(qGrpName({q:q})||typeLabel(q.type||'single'))}</span>
        ${chName?`<span class="chip" style="background:#f0f2f6;color:#8b95a7;">${esc(chName)}</span>`:''}</div>
      <div class="rt">${pr.official?`${scoreOf(pr,q)} 分`:''}</div>
    </div>
    <div class="qbox">
      <div class="qstem2">${esc(q.stem)}</div>
      ${lines}
      ${ans}
    </div>`;
}
function textCardHtml(q,key,pr,i){
  const res=pr.judged[key];
  const sObjT=findSubject(pr.sid);
  const chName=(sObjT&&sObjT.chapters&&sObjT.chapters[(q.ch||1)-1])||'';
  const revealed=(pr.mode==='recite')||!!(pr.revealed&&pr.revealed[key]);
  const draft=(pr.draft&&pr.draft[key])||'';
  return `<div class="qhead">
      <div class="lt"><span class="qno">第 ${i+1} 题</span>${grpRank(stripNo(q.grp||''))===80?'':`<span class="chip">${esc(grpTag(q))}</span>`}${pr.official?`<span class="chip" style="background:#f0f2f6;color:#8b95a7;">${scoreOf(pr,q)} 分</span>`:''}</div>
      <div class="rt">${(()=>{
        const n=draftHistory(pr.sid,key).length;
        return n
          ? `<span class="chip" style="background:#FDF3E3;color:#B26A00;cursor:pointer;" onclick="showDraftHistory('${key}')">上次记录 ›</span>`
          : `<span class="chip" style="background:#f0f2f6;color:#8b95a7;cursor:pointer;" onclick="toast('这道题还没有做题记录')">无记录</span>`;
      })()}</div>
    </div>
    <div class="qbox">
      <div class="qstem2">${esc(q.stem)}</div>
      <textarea class="ans-input" placeholder="在这里写你的答案（只存在本机，用于自己核对）" oninput="saveDraft('${key}',this.value)">${esc(draft)}</textarea>
      ${revealed?`
        <div class="ansbox" style="margin-top:12px;">
          <div style="font-weight:600;color:#16203a;margin-bottom:6px;">参考答案</div>
          ${chName?`<div style="margin-bottom:8px;color:#8b95a7;">所属章节：${esc(chName)}</div>`:''}
          <pre class="code">${esc(q.ref||'')}</pre>
          ${q.analysis?`<div style="margin-top:10px;">解析：${esc(q.analysis)}</div>`:''}
        </div>
        ${res?`<div class="fb ${res.ok?'ok':'bad'}">${res.ok?'✓ 已记为做对':'✗ 已记为做错'}　可以点下方「下一题」继续</div>`
          :`<div class="self-row">
              <button class="btn line" onclick="selfJudge('${key}',false)">我写错了</button>
              <button class="btn" onclick="selfJudge('${key}',true)">我写对了</button>
            </div>`}`
      :`<button class="btn ghost" style="margin-top:14px;" onclick="revealRef('${key}')">写完了，看参考答案</button>`}
    </div>`;
}
function saveDraft(key,val){
  const pr=loadPR(); if(!pr) return;
  if(!pr.draft) pr.draft={};
  pr.draft[key]=val; savePR();
}
function draftHistory(sid,key){
  const p=getProg(sid);
  return (p.tdrafts&&p.tdrafts[key])||[];
}
function saveDraftHistory(sid,key,text){
  const t=String(text||'').trim(); if(!t) return;
  const p=getProg(sid);
  p.tdrafts=p.tdrafts||{};
  p.tdrafts[key]=[{t:today()+' '+nowTime(),text:t}];
  save();
}
function delDraftHistory(key){
  const pr=loadPR();
  const sid=pr?pr.sid:(window.__draftSid||'');
  if(!sid) return;
  const p=getProg(sid);
  if(p.tdrafts) delete p.tdrafts[key];
  save(); closeModal(); render();
  toast('已删除这条记录');
}
function typeFirstAt(sid,key){
  const arr=draftHistory(sid,key);
  return arr.length?arr[arr.length-1].t:'';
}
function showDraftHistory(key){
  const pr=loadPR(); if(!pr) return;
  window.__draftSid=pr.sid;
  const arr=draftHistory(pr.sid,key);
  if(!arr.length){ toast('这道题还没有做题记录'); return; }
  modal(`<h3>上一次的作答</h3>
    <div class="hint" style="text-align:center;margin:-8px 0 12px;">只保留最近一次 · 左右滑动可删除</div>
    ${arr.map((d,i)=>`<div class="swipe-item draft-swipe">
      <div class="sw-del left" onclick="delDraftHistory('${key}')">删除</div>
      <div class="sw-del right" onclick="delDraftHistory('${key}')">删除</div>
      <div class="sw-body">
        <div class="h"><span class="tiny">${esc(d.t)}</span></div>
        <pre class="code">${esc(d.text)}</pre>
        <button class="btn line" style="margin-top:8px;padding:8px 12px;font-size:13px;" onclick="useDraft('${key}',${i})">用这条重新作答</button>
      </div>
    </div>`).join('')}
    <button class="btn ghost" onclick="closeModal()">关闭</button>`);
  bindDraftSwipe();
}
function bindDraftSwipe(){
  document.querySelectorAll('.draft-swipe').forEach(it=>{
    const body=it.querySelector('.sw-body'); if(!body) return;
    let sx=0,sy=0,dragging=false,open=0,base=0;
    it.addEventListener('touchstart',e=>{
      const t=e.touches[0]; sx=t.clientX; sy=t.clientY; dragging=false; base=open;
    },{passive:true});
    it.addEventListener('touchmove',e=>{
      const t=e.touches[0]; const dx=t.clientX-sx, dy=t.clientY-sy;
      if(!dragging){
        if(Math.abs(dx)<8) return;
        if(Math.abs(dy)>Math.abs(dx)) return;
        dragging=true;
      }
      let v=base+dx;
      v=Math.max(-84,Math.min(84,v));
      body.style.transition='none'; body.style.transform='translateX('+v+'px)';
    },{passive:true});
    it.addEventListener('touchend',e=>{
      if(!dragging){ if(open){ open=0; body.style.transition='transform .18s ease'; body.style.transform='translateX(0)'; } return; }
      const dx=e.changedTouches[0].clientX-sx;
      const v=Math.max(-84,Math.min(84,base+dx));
      open=Math.abs(v)>40?v:0;
      body.style.transition='transform .18s ease';
      body.style.transform='translateX('+open+'px)';
    });
  });
}
function useDraft(key,i){
  const pr=loadPR(); if(!pr) return;
  const arr=draftHistory(pr.sid,key);
  const d=arr[i]; if(!d) return;
  if(!pr.draft) pr.draft={};
  pr.draft[key]=d.text; savePR();
  closeModal(); render(); toast('已填入，可以修改后提交');
}
function revealRef(key){
  const pr=loadPR(); if(!pr) return;
  if(!pr.revealed) pr.revealed={};
  const txt=(pr.draft&&pr.draft[key])||'';
  if(String(txt).trim()) saveDraftHistory(pr.sid,key,txt);
  pr.revealed[key]=true; savePR(); render();
}
function selfJudge(key,ok){
  const pr=loadPR(); if(!pr) return;
  const txt=(pr.draft&&pr.draft[key])||'';
  if(String(txt).trim()) saveDraftHistory(pr.sid,key,txt);
  pr.judged[key]={picked:ok?0:1,ok:ok};
  markQ(pr.sid,key,{picked:ok?0:1,ok:ok});
  savePR(); render();
}
function renderPracBody(){ const el=$('#prac-body'); if(el) el.innerHTML=pracCardHtml(); }
function sectionSheet(){
  const pr=loadPR(); if(!pr) return;
  const nameMap={};
  try{ examGroups(pr.sid).forEach(g=>{ nameMap['r'+g.rank]=g.name; }); }catch(e){}
  const groups=[];
  pr.items.forEach((it,i)=>{
    const r=prQ(i); if(!r) return;
    const raw=qGrpName(r)||typeLabel(r.q.type||'single');
    const rk=grpRank(raw);
    const key= rk===95 ? ('x:'+raw) : ('r'+rk);
    const g=nameMap[key]||raw;
    const cur=groups.find(x=>x.key===key);
    if(cur){ cur.count++; cur.to=i; cur.idx.push(i); }
    else groups.push({key:key,name:g,count:1,from:i,to:i,idx:[i]});
  });
  const cell=(i)=>{
    const r=prQ(i); if(!r) return '';
    let cls='c';
    const j=pr.mode==='recite'?null:pr.judged[r.key];
    if(j) cls+= j.ok?' ok':' bad';
    if(i===prIndex()) cls+=' cur';
    return `<div class="${cls}" onclick="jumpQ(${i})">${i+1}</div>`;
  };
  const exam=examPaperOf(pr.sid);
  const whole=(exam && pr.paperId!==exam.id && pr.mode==='answer' && !pr.group && !pr.wrongMode)
    ? `<div class="sec-row" style="background:#f2f5fa;margin-bottom:14px;cursor:default;user-select:none;">
         <div class="grow"><div class="sr-n2">按考纲整套模考</div><div class="sr-m2">${pr.items.length} 题 · ${groups.map(g=>g.name.replace('单项选择题','单选').replace('判断题','判断').replace(/题$/,'')+' '+g.count).join(' / ')}</div></div></div>` : '';
  const body = groups.map(g=>{
    const seq=(g.idx[g.idx.length-1]-g.idx[0]+1)===g.count;
    const sub=g.count+' 题'+(seq?' · 第 '+(g.from+1)+'–'+(g.to+1)+' 题':'');
    return `<div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
          <div style="font-size:14px;font-weight:600;color:#2b3550;">${esc(g.name)}</div>
          <div style="font-size:12px;color:#8b95a7;">${sub}</div>
        </div>
        <div class="circles">${g.idx.map(i=>cell(i)).join('')}</div>
      </div>`;
  }).join('');
  modal(`<h3>题目列表</h3>
    <div class="hint" style="text-align:center;margin:-6px 0 12px;">共 ${pr.items.length} 题 · 点题号直接跳题</div>
    <div style="max-height:52vh;overflow:auto;">${whole}${body}</div>
    <button class="btn danger" style="margin-top:12px;" onclick="clearPractice()">清空本次做题记录</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="closeModal()">取消</button>`);
}

function setMode(m){
  const pr=loadPR(); if(!pr) return;
  pr.mode=m; savePR(); render();
}
function pick(idx){
  const pr=loadPR(); if(!pr) return;
  if(pr.mode==='recite'){ toast('背题模式：已直接显示答案'); return; }
  const i=prIndex(); const cur=prQ(i); if(!cur) return;
  const key=cur.key;
  if(pr.judged[key]) return;
  const ok=(idx===cur.q.answer);
  pr.judged[key]={picked:idx,ok:ok};
  markQ(pr.sid,key,{picked:idx,ok:ok},pr.paperId);
  touchProg(pr.sid,i);
  savePR(); renderPracBody();
  if(ok && i<pr.items.length-1){
    setTimeout(()=>{
      const p=loadPR();
      if(p && p.idx===i && p.judged[key] && p.judged[key].ok){
        p.idx=i+1; touchProg(p.sid,p.idx); savePR(); render(); 
      }
    },650);
  }
}
function nextQ(){
  const pr=loadPR(); if(!pr) return;
  const i=prIndex();
  if(i<pr.items.length-1){ pr.idx=i+1; touchProg(pr.sid,pr.idx); savePR(); render(); }
  else finishPractice();
}
function prevQ(){
  const pr=loadPR(); if(!pr) return;
  const i=prIndex();
  if(i>0){ pr.idx=i-1; touchProg(pr.sid,pr.idx); savePR(); render(); }
}
function jumpQ(i){
  const pr=loadPR(); if(!pr) return;
  const same=(i===prIndex());
  pr.idx=i; touchProg(pr.sid,i); savePR(); closeModal(); render();
  if(same) toast('已定位到第 '+(i+1)+' 题');
}
function showCard2(){
  const pr=loadPR(); if(!pr) return;
  const types=[['all','全部']];
  ['single','multi','judge'].forEach(t=>{ if(pr.items.some((it,idx)=>{const r=prQ(idx);return r&&(r.q.type||'single')===t;})) types.push([t,typeShort(t)]); });
  const cur=pr.mode==='recite'?null:pr.judged;
  const cells=pr.items.map((it,i)=>{
    const r=prQ(i); if(!r) return '';
    if(window.__cardType && window.__cardType!=='all' && (r.q.type||'single')!==window.__cardType) return '';
    let cls='c';
    const j=pr.judged[r.key];
    if(j) cls+=j.ok?' ok':' bad';
    if(i===prIndex()) cls+=' cur';
    return `<div class="${cls}" onclick="jumpQ(${i})">${i+1}</div>`;
  }).join('');
  modal(`<div class="numhead"><div style="font-size:16px;font-weight:600;">答题卡</div>
      <div style="font-size:18px;color:#8b95a7;" onclick="closeModal()">✕</div></div>
    <div class="filters">${types.map(([k,t])=>`<div class="f ${(window.__cardType||'all')===k?'on':''}" onclick="setCardType('${k}')">${t}</div>`).join('')}</div>
    <div class="circles">${cells}</div>
    <button class="btn ghost" onclick="clearPractice()">清空答题记录</button>`);
}
function setCardType(k){ window.__cardType=k; showCard2(); }
function clearPractice(){
  const pr=loadPR(); if(!pr) return;
  const n=Object.keys(pr.judged||{}).length;
  if(!n){ toast('本组还没有做题记录'); return; }
  modal(`<h3>清空本组答题记录</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">将删除本组 ${n} 道题的作答痕迹<br>题目本身不受影响，之后可以重做</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">取消</button>
      <button class="btn danger" onclick="clearPracticeDo()">清空</button>
    </div>`);
}
function clearPracticeDo(){
  const pr=loadPR(); if(!pr) return;
  pr.judged={}; savePR();
  const prog=getProg(pr.sid);
  if(pr.paperId){
    if(prog.pmarks) delete prog.pmarks[pr.paperId];
  } else {
    pr.items.forEach(it=>{ delete prog.marked[it.pid+'|'+it.qid]; });
  }
  save(); closeModal(); render(); toast('已清空本组答题记录');
}
function quitPractice(){
  const pr=loadPR();
  if(pr && pr.draft){
    pr.items.forEach(it=>{
      const t=pr.draft[it.pid+'|'+it.qid];
      if(String(t||'').trim()) saveDraftHistory(pr.sid,it.pid+'|'+it.qid,t);
    });
  }
  if(pr && pr.exam){
    const answered=Object.keys(pr.judged||{}).length, total=pr.items.length;
    modal(`<h3>考试进行中</h3>
      <p class="muted" style="text-align:center;margin:0 0 6px;">已答 ${answered} / ${total} 题<br>退出后本次考试不会交卷，已答内容会保留，可回来继续。</p>
      <div style="display:flex;gap:10px;margin-top:16px;">
        <button class="btn line" onclick="closeModal()">继续考试</button>
        <button class="btn danger" onclick="closeModal();go('#/home');render()">退出考试</button>
      </div>`);
    return;
  }
  modal(`<h3>退出练习</h3><p class="muted" style="text-align:center;">进度会保留，下次可继续。</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">继续做题</button>
      <button class="btn danger" onclick="closeModal();go('#/home');render()">退出</button>
    </div>`);
}
function finishPractice(){
  const pr=loadPR(); if(!pr) return;
  closeModal();
  const me=currentUser(); if(!me) return;
  if(!Object.keys(pr.judged).length){ toast('还没有作答，先做一题吧'); return; }
  const detail=[]; let got=0,total=0,correct=0;
  pr.items.forEach((it,i)=>{
    const r=prQ(i); if(!r) return;
    const q=r.q, j=pr.judged[r.key];
    const sc=(pr&&pr.official)?mockScore(q):1;
    total+=sc;
    if(j&&j.ok){ got+=sc; correct++; }
    detail.push({qid:q.id,stem:q.stem,options:(q.type==='judge'?['对','错']:(q.options||[])),type:q.type||'single',
      grp:q.grp||'',mine:j?j.picked:null,right:q.answer,ok:!!(j&&j.ok),analysis:q.analysis,ref:q.ref||'',score:(pr&&pr.official)?mockScore(q):0});
  });
  const score=total?Math.round(got/total*1000)/10:0;
  const s=findSubject(pr.sid);
  const rec={id:uid('r'),userId:me.id,userName:me.name,owner:ownerKey(me),paperId:pr.paperId||'mixed',subjectId:pr.sid,
    subjectName:s?s.name:'',title:pr.title,got:got,total:total,score:score,correct:correct,
    qcount:detail.length,pass:60,submitAt:today()+' '+nowTime(),detail:detail};
  S.records.push(rec); save();
  pr.items.forEach((it,i)=>{
    const r=prQ(i); if(!r) return;
    if((r.q.type||'single')==='text'){
      const txt=(pr.draft&&pr.draft[it.pid+'|'+it.qid])||'';
      if(String(txt).trim()) saveDraftHistory(pr.sid,it.pid+'|'+it.qid,txt);
    }
  });
  pr.judged={}; savePR(); PR=null; savePR();
  releaseExamGuard();
  go('#/result/'+rec.id); render();
}
function retakeRecord(rid){
  const r=S.records.find(x=>x.id===rid); if(!r) return;
  if(r.paperId && r.paperId!=='mixed'){ showStartPicker(r.subjectId,r.paperId); return; }
  startSeq(r.subjectId);
}

/* ---------- 我的错题 / 收藏题库 ---------- */
function clearWrong(sid){
  modal(`<h3>清空错题</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">本科目所有答错的记录会被删除，答对的进度保留；清空后不能恢复。</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">取消</button>
      <button class="btn danger" onclick="closeModal();clearWrongDo('${sid}')">确认清空</button>
    </div>`);
}
function clearWrongDo(sid){
  closeModal();
  const p=getProg(sid);
  const drop=(marks)=>{
    if(!marks) return 0;
    let n=0;
    Object.keys(marks).forEach(k=>{
      const v=marks[k];
      if(v && (v==='bad' || v.ok===false)){ delete marks[k]; n++; }
    });
    return n;
  };
  let n=drop(p.marked);
  Object.keys(p.pmarks||{}).forEach(mid=>{ n+=drop(p.pmarks[mid]); });
  save(); render();
  toast(n?('已清空 '+n+' 条错题记录'):'错题已经是空的');
}
function viewWrong(sid){
  const s=findSubject(sid);
  if(!s) return '<div class="page"><div class="empty">题库不存在</div></div>';
  const list=wrongList(sid);
  return `<div class="topbar"><div class="side" onclick="go('#/subject/${sid}')" style="cursor:pointer;">‹ 返回</div>
    <h1>我的错题</h1><div class="side right"></div></div>
  <div class="page">
    ${list.length?`<div class="hint" style="margin:0 2px 12px;">共 ${list.length} 道错题，连做几遍直到全对。</div>
      <button class="btn" style="margin-bottom:10px;" onclick="startWrong('${sid}')">开始错题练习</button>
      <button class="btn ghost" style="margin-bottom:14px;" onclick="clearWrong('${sid}')">清空本科目错题数据</button>
      ${list.map(it=>{
        const q=it.q, isJudge=q.type==='judge', opts=isJudge?['对','错']:(q.options||[]);
        if((q.type||'single')==='text') return `<div class="res-q"><div class="h"><span class="tag red">编程题</span><span class="tiny">${esc(it.m.title)}</span></div>
          <div class="stem">${esc(q.stem)}</div>
          ${q.ref?`<div class="analysis"><pre class="code">${esc(q.ref)}</pre></div>`:''}</div>`;
        const rightText=isJudge?(q.answer===0?'对':'错'):(opts[q.answer]||'');
        return `<div class="res-q"><div class="h"><span class="tag red">错题</span><span class="tiny">${esc(it.m.title)}</span></div>
          <div class="stem">${esc(q.stem)}</div>
          <div class="res-line">正确答案：<span class="right">${String.fromCharCode(65+q.answer)}. ${esc(rightText)}</span></div>
          ${q.analysis?`<div class="analysis">解析：${esc(q.analysis)}</div>`:''}</div>`;
      }).join('')}`:'<div class="empty">还没有错题，先去练几题</div>'}
  </div>`;
}
function viewFav(){
  const subs=S.subjects.map(s=>({s:s,list:myQFavs(s.id)})).filter(x=>x.list.length);
  const total=subs.reduce((a,b)=>a+b.list.length,0);
  return `<div class="topbar"><div class="side" onclick="go('#/home')" style="cursor:pointer;">‹ 返回</div>
    <h1>我的收藏</h1><div class="side right"><span class="tiny">${total} 题</span></div></div>
  <div class="page">
    ${subs.map(({s,list})=>`
      <div class="section-title"><h2>${esc(s.name)}</h2><span class="tiny">${list.length} 题</span></div>
      ${list.map((it,idx)=>`<div class="q-fav" onclick="startFavQ('${s.id}',${idx})">
        <div class="qf-t"><span class="qno">第 ${idx+1} 题</span><span class="chip">${typeLabel(it.q.type||'single')}</span></div>
        <div class="qf-s">${esc((it.q.stem||'').slice(0,60))}${(it.q.stem||'').length>60?'…':''}</div>
      </div>`).join('')}
    `).join('')||'<div class="empty">还没有收藏的题目<br>做题时点右上角 ☆ 就能收藏这道题</div>'}
  </div>`;
}

/* ---------- 成绩页 ---------- */
function viewResult(rid){
  const r=S.records.find(x=>x.id===rid);
  if(!r) return '<div class="page"><div class="empty">记录不存在</div></div>';
  const passed=r.score>=r.pass;
  const deg=Math.min(360,Math.round(r.score*3.6));
  const color=passed?'#146C2E':'#B3261E';
  const wrong=r.detail.filter(d=>!d.ok);
  const skip=r.detail.filter(d=>d.mine===null);
  const isPaper=r.paperId && r.paperId!=='mixed';
  return `<div class="topbar"><div class="side" onclick="go('#/home')" style="cursor:pointer;">‹ 首页</div>
    <h1>${isPaper?'考试结果':'练习成绩'}</h1><div class="side right"></div></div>
  <div class="page">
    <div class="score-card">
      <div class="ring" style="background:conic-gradient(${color} ${deg}deg,#eef1f7 ${deg}deg);">
        <div class="inner"><b style="color:${color}">${r.score}</b><span>得分率</span></div>
      </div>
      <div style="font-size:16px;font-weight:600;">${passed?'通过':'继续加油'}</div>
      <div class="muted" style="margin-top:4px;">${esc(r.title)}</div>
      ${skip.length?`<div class="tiny" style="margin-top:4px;color:#B3261E;">未作答 ${skip.length} 题，已按 0 分计入</div>`:''}
      <div class="tiny" style="margin-top:6px;">得分 ${r.got} / ${r.total} · 答对 ${r.correct}/${r.qcount} 题 · ${esc(r.submitAt)}</div>
    </div>

    ${wrong.length?`<div class="section-title"><h2>错题回顾</h2><span class="tiny">${wrong.length} 题${skip.length?'（含 '+skip.length+' 题未作答）':''}</span></div>`:'<div class="section-title"><h2>本次全部正确</h2></div>'}
    ${wrong.map(d=>{
      if(d.type==='text') return `<div class="res-q">
        <div class="h"><span class="tag red">${esc(d.grp||'编程题')}</span>${d.score?`<span class="tiny">${d.score} 分</span>`:''}</div>
        <div class="stem">${esc(d.stem)}</div>
        ${d.ref?`<div class="analysis"><pre class="code">${esc(d.ref)}</pre></div>`:''}
      </div>`;
      const opts=(d.type==='judge')?['对','错']:(d.options||[]);
      const rightText=String.fromCharCode(65+d.right)+'. '+(opts[d.right]||'');
      const mineText=d.mine===null?'未作答':(String.fromCharCode(65+d.mine)+'. '+(opts[d.mine]||''));
      return `<div class="res-q">
        <div class="h"><span class="tag red">错题</span>${d.score?`<span class="tiny">${d.score} 分</span>`:''}</div>
        <div class="stem">${esc(d.stem)}</div>
        <div class="res-line">你的答案：<span class="wrong">${esc(mineText)}</span></div>
        <div class="res-line">正确答案：<span class="right">${esc(rightText)}</span></div>
        ${d.analysis?`<div class="analysis">${esc(d.analysis)}</div>`:''}
      </div>`;
    }).join('')}

    <div style="margin-top:16px;"><button class="btn ghost" onclick="retakeRecord('${r.id}')">再练一次</button></div>
    <div class="doc-actions"><button class="btn line" onclick="go('#/records')">我的练习记录</button></div>
  </div>`;
}

/* ---------- 考试记录 ---------- */
function viewRecords(me){
  const list=myRecs().slice().reverse();
  return `<div class="topbar"><div class="side" onclick="go('#/me')" style="cursor:pointer;">‹ 返回</div>
    <h1>我的练习</h1><div class="side right"></div></div>
  <div class="page">
    ${list.length?list.map(r=>`<div class="item" onclick="go('#/result/${r.id}')">
      <div class="fileicon ${r.score>=r.pass?'':'type-exam'}" style="font-size:13px;">${r.score}</div>
      <div class="info"><div class="t ellipsis">${esc(r.title)}</div>
        <div class="m">${esc(r.subjectName)} · ${r.got}/${r.total} 分 · ${esc(r.submitAt)}</div></div>
      <span class="tag ${r.score>=r.pass?'ok':'red'}">${r.score>=r.pass?'通过':'未通过'}</span>
    </div>`).join(''):'<div class="empty">还没有练习记录</div>'}
  </div>`;
}

/* ---------- 题库 tab ---------- */
function viewBank(){
  const list=termSubjects();
  return `<div class="topbar"><div class="side"></div><h1>题库</h1><div class="side right"></div></div>
  <div class="page">
    <div class="term-tabs">${TERMS.map(t=>`<div class="tt ${t===curTerm()?'on':''}" onclick="setTerm('${t}')">${t}</div>`).join('')}</div>
    <div style="margin-top:14px;"></div>
    ${list.length?list.map(s=>{
      const qs=subjectQuestions(s), prog=getProg(s.id);
      const done=qs.filter(it=>prog.marked[it.pid+'|'+it.qid]).length;
      return `<div class="bank-item" onclick="go('#/subject/${s.id}')">${bankCover(s)}
        <div class="bi"><div class="n ellipsis">${esc(s.name)}</div>
          <div class="s">${qs.length} 道题 · ${(s.chapters||[]).length} 章</div>
          <div class="m">已练 ${done} 题 · 更新 ${esc((s.materials[0]||{}).updatedAt||today())}</div></div>
        <div class="arrow">›</div></div>`;
    }).join(''):`<div class="empty">${curTerm()} 还没有题库</div>`}
  </div>`;
}

/* ---------- 资料库 / 我的 ---------- */
function viewLibrary(){
  return `<div class="topbar"><div class="side"></div><h1>学习资料</h1><div class="side right"></div></div>
  <div class="page">
    <div class="searchbar"><span style="color:var(--md-on-surface-variant);display:flex;align-items:center;">${mIcon('search')}</span><input id="q" type="search" placeholder="搜索科目、标题或内容"></div>
    <div id="lib-list" style="margin-top:14px;"></div>
  </div>`;
}
function bindLibrary(){
  const all=[]; S.subjects.forEach(s=>s.materials.forEach(m=>{ if(!m.paper && !m.hidden) all.push({s,m}); }));
  const draw=kw=>{
    const k=(kw||'').trim().toLowerCase();
    const list=!k?all:all.filter(({s,m})=>(s.name+' '+m.title+' '+(m.content||'')+' '+m.type).toLowerCase().includes(k));
    $('#lib-list').innerHTML=list.length?list.map(({s,m})=>m.type==='试卷'?paperItem(s,m):outlineItem(s,m)).join(''):'<div class="empty">没有找到相关资料</div>';
  };
  draw(''); $('#q').addEventListener('input',e=>draw(e.target.value));
}
function viewMe(me){
  const pending=S.users.filter(u=>u.status==='pending').length;
  const myCount=myRecs().length;
  return `<div class="topbar"><div class="side"></div><h1>我的</h1><div class="side right"></div></div>
  <div class="page">
    <div class="profile" onclick="profileSheet()" style="cursor:pointer;">
      <div class="avatar">${esc((me.name||'?').slice(0,1))}</div>
      <div class="grow"><div style="font-size:17px;font-weight:600;">${esc(me.name)}</div>
        <div style="font-size:12.5px;opacity:.85;margin-top:2px;">${esc(me.account)} · ${me.role==='admin'?'管理员':'学生'} · 已练 ${myCount} 次</div></div>
      <div style="opacity:.6;font-size:13px;">修改 ›</div>
    </div>
    <div class="menu">
      ${me.role==='admin'?`<div class="menu-item" onclick="go('#/admin')"><div class="ico">${mIcon('gear')}</div><div class="grow">管理后台</div>
        ${pending?`<span class="tag red">${pending} 待审</span>`:''}<div class="arrow">›</div></div>`:''}
      <div class="menu-item" onclick="go('#/records')"><div class="ico">${mIcon('check')}</div><div class="grow">我的练习记录</div><div class="arrow">›</div></div>
      <div class="menu-item" onclick="go('#/library')"><div class="ico">${mIcon('doc')}</div><div class="grow">全部资料</div><div class="arrow">›</div></div>
      <div class="menu-item" onclick="changePwd()"><div class="ico">${mIcon('lock')}</div><div class="grow">修改密码</div><div class="arrow">›</div></div>
      <div class="menu-item" onclick="addToHomeTip()"><div class="ico">${mIcon('down')}</div><div class="grow">添加到手机桌面</div><div class="arrow">›</div></div>
      <div class="menu-item" onclick="toggleTheme()"><div class="ico">${themeMode()==='dark'?'☀':'🌙'}</div><div class="grow">白天 / 黑夜</div>
        <span class="tiny">${themeMode()==='dark'?'黑夜':'白天'}</span><div class="arrow">›</div></div>
      <div class="menu-item" onclick="dataSyncSheet()"><div class="ico">☁</div><div class="grow">数据同步（小程序 / 浏览器）</div>
        <span class="tiny">${syncReady()?'已连通':'未配置'}</span><div class="arrow">›</div></div>
      <div class="menu-item" onclick="versionSheet()"><div class="ico">${mIcon('history')}</div><div class="grow">版本与更新记录</div>
        <span class="tiny">v${esc((S.meta&&S.meta.version)||APP_VER)}</span><div class="arrow">›</div></div>
      <div class="menu-item" onclick="about()"><div class="ico">${mIcon('info')}</div><div class="grow">关于</div><div class="arrow">›</div></div>
    </div>
    ${me.id==='u_guest'?`<div class="hint" style="margin:0 0 10px;text-align:center;">当前以游客身份使用，记录只保存在本机；用姓名进入即可长期保存</div>`:''}
    <div style="margin-top:12px;"><button class="btn line" onclick="wipeAllMarks()">清空全部做题记录</button></div>
    <div style="margin-top:12px;display:flex;gap:10px;">
      <button class="btn line" onclick="loginSheet()">登录 / 切换账号</button>
      ${me.id==='u_guest'?'':`<button class="btn danger" onclick="logout()">退出</button>`}
    </div>
    <div class="hint" style="text-align:center;margin-top:16px;">数据保存在本机浏览器，清除缓存会重置</div>
  </div>`;
}
function changePwd(){
  modal(`<h3>修改密码</h3>
    <div class="field"><label>原密码</label><input id="op" type="password"></div>
    <div class="field"><label>新密码</label><input id="np" type="password" placeholder="至少 6 位"></div>
    <div class="err" id="pwErr"></div>
    <div style="display:flex;gap:10px;"><button class="btn line" onclick="closeModal()">取消</button>
    <button class="btn" onclick="savePwd()">保存</button></div>`);
}
function savePwd(){
  const me=currentUser(); if(!me) return;
  const op=($('#op').value||''), np=($('#np').value||''), err=$('#pwErr');
  if(op!==me.pwd){ err.textContent='原密码错误'; return; }
  if(np.length<6){ err.textContent='新密码至少 6 位'; return; }
  me.pwd=np; save(); closeModal(); toast('密码已更新');
}
function addToHomeTip(){
  const ua=navigator.userAgent||'';
  const isIOS=/iPhone|iPad|iPod/i.test(ua);
  modal(`<h3>添加到手机桌面</h3>
    <div class="muted" style="line-height:1.75;">
      <b>第 1 步｜先出到系统浏览器</b><br>
      如果现在是在微信里打开的，需要点右上角「…」→ 选「在浏览器打开」<br><br>
      ${isIOS?`<b>第 2 步｜iPhone（Safari）</b><br>点底部中间的「分享」按钮（方框带向上箭头）→ 往下滑找到「添加到主屏幕」→ 点「添加」`:
      `<b>第 2 步｜安卓（Chrome 等浏览器）</b><br>点右上角「⋮」菜单 → 选「添加到主屏幕」或「安装应用」→ 确认`}<br><br>
      桌面上会出现「2026 级网络工程考试题库」图标，点开是全屏，和 App 一样。
    </div>
    <button class="btn" style="margin-top:16px;" onclick="closeModal()">知道了</button>`);
}
function about(){
  modal(`<h3>关于</h3>
    <p class="muted" style="margin:0 0 10px;">2026 级网络工程考试题库 · 手机版<br>Python 题库基于 Python 3（Python 3.x 语法与环境），考纲由管理员维护，试卷支持在线作答、自动判分与逐题解析。</p>
    <p class="muted" style="margin:0 0 10px;">账号：输入姓名即可进入题库，无需邀请码；数据保存在本机浏览器。<br>当前版本 v${esc((S.meta&&S.meta.version)||APP_VER)} · ${esc((S.meta&&S.meta.updatedAt)||'')}</p>
    <button class="btn" onclick="closeModal()">知道了</button>`);
}
/* ---------- 数据同步面板 ---------- */
function syncTimeText(){
  const t=cloudState.at; if(!t) return '—';
  const d=new Date(t);
  return (d.getMonth()+1)+'-'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
function dataSyncSheet(){
  const c=syncCfg(), ready=syncReady(c);
  modal(`<h3>数据同步</h3>
    <div class="muted" style="line-height:1.7;margin:0 0 12px;">小程序里和浏览器里各存一份做题记录。配好云端存档后，做完题自动上传、打开页面自动拉取，两端就一致了。</div>
    <div style="background:var(--fill,#f7f9fd);border-radius:12px;padding:12px 14px;margin-bottom:14px;font-size:13px;line-height:1.7;">
      <div>云端存档：<b>${ready?'已配置':'未配置'}</b></div>
      <div>最近同步：${esc(syncTimeText())}${cloudState.msg?' · '+esc(cloudState.msg):''}</div>
    </div>
    <button class="btn" onclick="syncPullNow()">从云端拉取（合并别端的记录）</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="syncPushNow()">立即上传（把本机记录推到云端）</button>
    <button class="btn line" style="margin-top:10px;" onclick="claimGuestNow()">把「游客」的做题记录并入我（${esc((currentUser()||{}).name||'未登录')}）</button>
    <button class="btn line" style="margin-top:10px;" onclick="syncCfgSheet()">存档位置设置</button>
    <button class="btn line" style="margin-top:10px;" onclick="syncCodeSheet()">用同步码搬运（不想配令牌时用）</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="closeModal()">关闭</button>`);
}
function syncCfgSheet(){
  const c=syncCfg();
  modal(`<h3>存档位置设置</h3>
    <div class="muted" style="line-height:1.7;margin:0 0 12px;">已经默认填好了，不用改：任何设备打开就能直接上传、自动拉取。只有想换仓库时才需要改这里的值。</div>
    <div class="field"><label>仓库所有者</label><input id="scOwner" value="${esc(c.owner||'')}" placeholder="例如 p1n9577"></div>
    <div class="field"><label>仓库名</label><input id="scRepo" value="${esc(c.repo||'')}" placeholder="例如 exam-data"></div>
    <div class="field"><label>分支</label><input id="scBranch" value="${esc(c.branch||'main')}" placeholder="main"></div>
    <div class="field"><label>文件名</label><input id="scPath" value="${esc(c.path||'exam-data.json')}" placeholder="exam-data.json"></div>
    <div class="field"><label>访问令牌</label><input id="scToken" type="password" value="${esc(c.token||'')}" placeholder="在此粘贴访问令牌"></div>
    <div class="err" id="scErr"></div>
    <button class="btn" onclick="syncSaveCfg()">保存并验证</button>
    <button class="btn line" style="margin-top:10px;" onclick="syncResetCfg();syncCfgSheet();">改错了？恢复默认位置（P1N9577 / exam-data）</button>
    <button class="btn line" style="margin-top:10px;" onclick="dataSyncSheet()">返回</button>`);
}
function syncSaveCfg(){
  const g=id=>((document.getElementById(id)||{}).value||'').trim();
  const cfg={owner:g('scOwner'),repo:g('scRepo'),branch:g('scBranch')||'main',path:g('scPath')||'exam-data.json',token:g('scToken')};
  const err=document.getElementById('scErr');
  if(!cfg.owner||!cfg.repo||!cfg.path||!cfg.token){ if(err) err.textContent='五项都要填'; return; }
  setSyncCfg(cfg);
  toast('设置已保存，正在验证…');
  cloudPush().then(()=>{ closeModal(); toast('已连通，记录已上传到云端'); })
    .catch(e=>{ toast(e.message||'验证失败'); });
}
async function syncPullNow(){
  toast('正在从云端拉取…');
  try{
    const r=await cloudPull();
    render();
    closeModal();
    toast(r.empty?'云端还没有存档，先上传一次':'已合并云端最新记录');
  }catch(e){ toast(e.message||'拉取失败'); }
}
async function syncPushNow(){
  toast('正在上传…');
  try{ await cloudPush(true); closeModal(); toast('已上传到云端'); }
  catch(e){ toast(e.message||'上传失败'); }
}
/* 把「游客」名下的记录并入当前姓名，然后自动上传云端 */
async function claimGuestNow(){
  let r;
  try{ r=claimGuestData(); }
  catch(e){ toast(e.message||'并入失败'); return; }
  render();
  const msg='已并入「游客」：记录 '+r.records+' 条 · 痕迹 '+r.prog+' 项 · 收藏 '+r.favs+' 条';
  toast(msg);
  try{ await cloudPush(true); toast(msg+'，并已上传云端'); }
  catch(e){ toast(msg+'；云端上传稍后会自动重试'); }
  closeModal();
}
function syncCodeSheet(){
  modal(`<h3>同步码</h3>
    <div class="muted" style="line-height:1.7;margin:0 0 12px;">生成一段码，复制到另一端粘进来，两边的记录就合到一起了。</div>
    <button class="btn" onclick="syncGenCode()">生成同步码（读本机记录）</button>
    <div class="field" style="margin-top:12px;"><label>同步码</label><textarea id="scIn" style="min-height:88px;font-size:12px;" placeholder="粘贴另一端的同步码"></textarea></div>
    <button class="btn ghost" onclick="syncUseCode()">导入这段记录</button>
    <button class="btn line" style="margin-top:10px;" onclick="dataSyncSheet()">返回</button>`);
}
function syncGenCode(){
  const el=document.getElementById('scIn'); if(!el) return;
  try{
    el.value=syncCode();
    copyText(el.value);
    toast('同步码已生成并复制');
  }catch(e){ toast('生成失败：'+(e.message||'')); }
}
function syncUseCode(){
  const el=document.getElementById('scIn'); if(!el) return;
  try{
    const d=readSyncCode(el.value);
    const merged=mergeCloud({records:S.records,prog:S.prog,favs:S.favs,qfavs:S.qfavs},d);
    applyCloud(merged);
    closeModal(); render();
    toast('已导入并合并：记录 '+merged.records.length+' 条');
  }catch(e){ toast(e.message||'导入失败'); }
}
/** 打开页面时自动从云端拉一次（配置完整才执行） */
function syncAutoPull(){
  if(!syncReady()) return;
  cloudPull().then(()=>{ try{ render(); }catch(e){} }).catch(()=>{});
}

function logout(){
  modal(`<h3>退出登录</h3><p class="muted" style="text-align:center;">确定退出当前账号吗？</p>
    <div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button>
    <button class="btn danger" onclick="doLogout()">退出</button></div>`);
}
function doLogout(){ setSession(null); closeModal(); toast('已退出登录'); go('#/login'); render(); }

/* ---------- 管理后台 ---------- */
let adminTab='users';
function viewAdmin(){
  return `<div class="topbar"><div class="side" onclick="go('#/me')" style="cursor:pointer;">‹ 返回</div>
    <h1>管理后台</h1><div class="side right"></div></div>
  <div class="page">
    <div class="admin-tabs">
      ${[['users','用户'],['subjects','题库'],['mats','考纲'],['paper','出卷']].map(t=>
        `<div class="at ${adminTab===t[0]?'on':''}" onclick="setAdminTab('${t[0]}')">${t[1]}</div>`).join('')}
    </div>
    <div id="admin-body"></div>
  </div>`;
}
function setAdminTab(t){ adminTab=t; render(); }
function bindAdmin(){
  const box=$('#admin-body');
  if(adminTab==='invite'){ box.innerHTML=adminInviteHtml(); bindSwipeRows(); }
  if(adminTab==='users'){ box.innerHTML=adminUsersHtml(); bindSwipeRows(); }
  if(adminTab==='subjects'){ box.innerHTML=adminSubjectsHtml(); bindSwipeRows(); }
  if(adminTab==='mats'){ box.innerHTML=adminMatsHtml(); bindSwipeRows(); }
  if(adminTab==='paper'){ box.innerHTML=adminPaperHtml(); DRAFT && renderDraft(); }
}
function adminInviteHtml(){
  const list=S.invites.slice().reverse();
  return `<div class="card">
      <div class="title-s">生成邀请码</div><div class="tiny" style="margin-top:4px;">持有人可自行注册并立即开通</div>
      <div style="margin-top:12px;"><button class="btn" onclick="genInvite()">＋ 生成新邀请码</button></div></div>
    <div class="section-title"><h2>邀请码列表</h2><span class="tiny">${S.invites.length} 个</span></div>
    ${list.map(v=>`<div class="swipe-item" data-code="${esc(v.code)}">
      <div class="sw-del" onclick="delInvite('${esc(v.code)}')">删除</div>
      <div class="sw-body"><div class="item" style="margin:0;border-radius:18px;">
        <div class="fileicon">券</div>
        <div class="info"><div class="t invite-code">${esc(v.code)}</div>
          <div class="m">${v.usedBy?'已被使用':'未使用'} · ${esc(v.createdAt)}</div></div>
        ${v.usedBy?'<span class="tag gray">已用</span>':`<span class="tag ok" onclick="event.stopPropagation();copyText('${esc(v.code)}')">复制</span>`}
      </div></div>
    </div>`).join('')||'<div class="empty">还没有邀请码</div>'}
    <div class="hint">向左滑动某个邀请码可删除。这里生成的新邀请码在任何手机上都能用：对方输入同一个码就能直接进入题库。</div>`;
}
function adminUsersHtml(){
  const pending=S.users.filter(u=>u.status==='pending');
  const actives=S.users.filter(u=>u.status!=='pending');
  return `${pending.length?`<div class="section-title"><h2>待审批申请</h2><span class="tag red">${pending.length}</span></div>
    ${pending.map(u=>`<div class="item"><div class="fileicon">待</div>
      <div class="info"><div class="t">${esc(u.name)}</div><div class="m">${esc(u.account)} · ${esc(u.createdAt)}</div></div>
      <button class="btn sm ghost" onclick="approveUser('${u.id}')">通过</button>
      <button class="btn sm danger" onclick="rejectUser('${u.id}')">拒绝</button></div>`).join('')}`:''}
    <div class="section-title"><h2>账号列表</h2><span class="tiny">${actives.length} 个</span></div>
    ${actives.map(u=>{const st=userStats(u.id);return `<div class="swipe-item" data-left="${u.account==='admin'?0:168}">
      ${u.account==='admin'?'' : `<div class="sw-act">
        <button class="sw-b edit" onclick="editUser('${u.id}')">编辑</button>
        <button class="sw-b del" onclick="delUser('${u.id}')">删除</button>
      </div>`}
      <div class="sw-body"><div class="ucard" style="margin:0;">
      <div class="uc-main" onclick="userStatus('${u.id}')">
        <div class="fileicon">${u.role==='admin'?'管':'生'}</div>
        <div class="info"><div class="t">${esc(u.name)} <span class="tag ${u.role==='admin'?'':'gray'}">${u.role==='admin'?'管理员':'学生'}</span>${u.status==='disabled'?' <span class="tag red">已禁用</span>':''}</div>
          <div class="m">${esc(u.account)} · 注册 ${esc(u.createdAt)}</div>
          <div class="u-stats"><span>练习 <b>${st.done}</b> 次</span><span>已答 <b>${st.marks}</b> 题</span><span>最后 <b>${esc(st.last)}</b></span></div>
        </div>
        <div class="arrow">›</div>
      </div>
      <div class="uc-acts">
        ${u.account==='admin'?'<span class="tag gray">内置账号</span>':`
          <button class="btn sm line" onclick="toggleUser('${u.id}')">${u.status==='active'?'禁用':'启用'}</button>
          <button class="btn sm danger" onclick="delUser('${u.id}')">删除</button>`}
      </div></div></div>
    </div>`;}).join('')}
    <div class="hint">点账号可查看该用户的做题与使用状态；禁用后该账号无法登录，考试记录仍保留。</div>`;
}
function userStats(uid){
  const uu=(S.users||[]).find(x=>x.id===uid);
  const ok=uu?ownerKey(uu):'';
  const recs=(S.records||[]).filter(r=>(r.owner&&ok)?r.owner===ok:r.userId===uid).slice().sort((a,b)=>String(b.submitAt||'').localeCompare(String(a.submitAt||'')));
  let marks=0;
  (S.subjects||[]).forEach(s=>{
    const p=(S.prog||{})[uid+'|'+s.id];
    if(p&&p.marked) marks+=Object.keys(p.marked).length;
    if(p&&p.pmarks) Object.keys(p.pmarks).forEach(mid=>{ marks+=Object.keys(p.pmarks[mid]||{}).length; });
  });
  const done=recs.length;
  const avg=done?Math.round(recs.reduce((a,r)=>a+Number(r.score||0),0)/done):0;
  const best=done?Math.max.apply(null,recs.map(r=>Number(r.score||0))):0;
  const last=done?String(recs[0].submitAt||''):'—';
  return {recs,done,marks,avg,best,last};
}
function userStatus(uid){
  const u=S.users.find(x=>x.id===uid); if(!u){ toast('账号不存在'); return; }
  const st=userStats(uid);
  const qTotal=(S.subjects||[]).reduce((a,s)=>a+subjectQuestions(s).length,0);
  const bySub=(S.subjects||[]).map(s=>{
    const p=(S.prog||{})[uid+'|'+s.id]||{marked:{}};
    const n=Object.keys(p.marked||{}).length;
    const total=subjectQuestions(s).length;
    return `<div class="us-row"><span class="ellipsis">${esc(s.name)}</span><span class="us-bar"><i style="width:${total?Math.round(n/total*100):0}%"></i></span><b>${n}/${total}</b></div>`;
  }).join('');
  modal(`<h3>使用状态</h3>
    <div style="max-height:64vh;overflow:auto;">
      <div class="ver-block" style="display:flex;align-items:center;gap:12px;">
        <div class="prof-avatar" style="margin:0;width:48px;height:48px;font-size:18px;">${esc((u.name||'?').slice(0,1))}</div>
        <div style="min-width:0;">
          <div style="font-size:15px;font-weight:600;">${esc(u.name)} <span class="tag ${u.role==='admin'?'':'gray'}">${u.role==='admin'?'管理员':'学生'}</span></div>
          <div class="tiny" style="margin-top:4px;">${esc(u.account)} · 注册 ${esc(u.createdAt)} · ${u.status==='active'?'正常':'已禁用'}${u.guest?' · 游客':''}</div>
        </div>
      </div>
      <div class="us-grid">
        <div class="us-cell"><b>${st.done}</b><span>练习次数</span></div>
        <div class="us-cell"><b>${st.marks}</b><span>累计作答</span></div>
        <div class="us-cell"><b>${st.avg}</b><span>平均分</span></div>
        <div class="us-cell"><b>${st.best}</b><span>最高分</span></div>
      </div>
      <div class="tiny" style="margin:2px 2px 10px;">最后使用：${esc(st.last)} · 全库作答覆盖 ${st.marks}/${qTotal} 题</div>
      <div class="section-title" style="margin:10px 2px 8px;"><h2>各科作答</h2></div>
      ${bySub||'<div class="empty">还没有题库</div>'}
      <div class="section-title" style="margin:14px 2px 8px;"><h2>最近记录</h2><span class="tiny">${st.recs.length} 条</span></div>
      ${st.recs.slice(0,6).map(r=>`<div class="item" style="margin-bottom:8px;border-radius:14px;">
        <div class="score-badge">${Math.round(r.score||0)}</div>
        <div class="info"><div class="t ellipsis">${esc(r.title)}</div><div class="m">答对 ${r.correct}/${r.qcount} · ${esc(r.submitAt)}</div></div>
      </div>`).join('')||'<div class="empty">还没有练习记录</div>'}
    </div>
    <button class="btn ghost" style="margin-top:12px;" onclick="closeModal()">关闭</button>`);
}
function delInvite(code){
  const v=(S.invites||[]).find(x=>x.code===code); if(!v) return;
  modal(`<h3>删除邀请码</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">确认删除 <b>${esc(code)}</b>？<br>${v.usedBy?'该码已被使用，删除不影响已注册账号。':'删除后该邀请码立即失效。'}</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">取消</button>
      <button class="btn danger" onclick="delInviteDo('${esc(code)}')">删除</button>
    </div>`);
}
function delInviteDo(code){
  S.invites=(S.invites||[]).filter(x=>x.code!==code);
  save(); closeModal(); render(); toast('邀请码已删除');
}
function bindInviteSwipe(){ bindSwipeRows(); }
function bindSwipeRows(){
  document.querySelectorAll('.swipe-item').forEach(it=>{
    if(it.__sw) return; it.__sw=true;
    const body=it.querySelector('.sw-body'); if(!body) return;
    const hasDel=!!it.querySelector('.sw-del');
    const leftW=parseInt(it.getAttribute('data-left')||'0',10);
    const rightW=hasDel?84:0;
    let sx=0,sy=0,dragging=false,open=0,base=0;
    const others=()=>document.querySelectorAll('.swipe-item').forEach(o=>{
      if(o===it) return; const b=o.querySelector('.sw-body'); if(b){ b.style.transition='transform .18s ease'; b.style.transform='translateX(0)'; }
    });
    it.addEventListener('touchstart',e=>{
      const t=e.touches[0]; sx=t.clientX; sy=t.clientY; dragging=false; base=open;
    },{passive:true});
    it.addEventListener('touchmove',e=>{
      const t=e.touches[0]; const dx=t.clientX-sx, dy=t.clientY-sy;
      if(!dragging){
        if(Math.abs(dx)<8) return;
        if(Math.abs(dy)>Math.abs(dx)*1.2) return;
        dragging=true; others();
      }
      if(e.cancelable) e.preventDefault();
      let v=base+dx;
      v=Math.max(-rightW,Math.min(leftW,v));
      body.style.transition='none'; body.style.transform='translateX('+v+'px)';
    },{passive:false});
    it.addEventListener('touchend',e=>{
      if(!dragging){ return; }
      const dx=e.changedTouches[0].clientX-sx;
      const v=base+dx;
      if(v>leftW*0.4&&leftW>0) open=leftW;
      else if(v< -rightW*0.4&&rightW>0) open=-rightW;
      else open=0;
      body.style.transition='transform .18s ease';
      body.style.transform='translateX('+open+'px)';
    });
  });
}
/* 编辑题库 */
function editSubject(id){
  const s=findSubject(id); if(!s) return;
  modal(`<h3>编辑题库</h3>
    <div class="field"><label>题库名称</label><input id="es_name" value="${esc(s.name)}"></div>
    <div class="field"><label>简称（1-2 字）</label><input id="es_short" value="${esc(s.short||'')}"></div>
    <div class="field"><label>所属学期</label><select id="es_term">${TERMS.map(t=>`<option value="${t}" ${t===(s.term||TERMS[0])?'selected':''}>${t}</option>`).join('')}</select></div>
    <div class="field"><label>主题色</label><select id="es_color">${[['#0B57D0','蓝'],['#B26A00','橙'],['#146C2E','绿'],['#8b5cf6','紫'],['#B3261E','红'],['#0ea5e9','青']].map(c=>`<option value="${c[0]}" ${c[0]===s.color?'selected':''}>${c[1]}</option>`).join('')}</select></div>
    <div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button>
    <button class="btn" onclick="saveSubjectEdit('${id}')">保存</button></div>`);
}
function saveSubjectEdit(id){
  const s=findSubject(id); if(!s) return;
  const name=(($('#es_name')||{}).value||'').trim();
  const short=(($('#es_short')||{}).value||'').trim();
  if(!name){ toast('名称不能为空'); return; }
  s.name=name; s.short=short||s.short; s.term=($('#es_term')||{}).value||s.term;
  s.color=($('#es_color')||{}).value||s.color;
  save(); closeModal(); render(); toast('已保存');
}
/* 编辑内容（考纲 / 试卷） */
function editMaterial(sid,mid){
  const m=findMat(sid,mid); if(!m) return;
  modal(`<h3>编辑内容</h3>
    <div class="field"><label>标题</label><input id="em_title" value="${esc(m.title||'')}"></div>
    <div class="field"><label>正文</label><textarea id="em_content" style="min-height:150px;">${esc(m.content||'')}</textarea></div>
    <div class="field"><label>附件链接（选填）</label><input id="em_url" value="${esc(m.url||'')}"></div>
    <div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button>
    <button class="btn" onclick="saveMaterialEdit('${sid}','${mid}')">保存</button></div>`);
}
function saveMaterialEdit(sid,mid){
  const m=findMat(sid,mid); if(!m) return;
  const title=(($('#em_title')||{}).value||'').trim();
  if(!title){ toast('标题不能为空'); return; }
  m.title=title;
  m.content=(($('#em_content')||{}).value||'');
  m.url=(($('#em_url')||{}).value||'').trim();
  m.updatedAt=today();
  save(); closeModal(); render(); toast('已保存');
}

function adminSubjectsHtml(){
  return `<div class="card">
      <div class="title-s">学期名称</div>
      <div class="tiny" style="margin-top:4px;">当前：${TERMS.map(t=>esc(termName(t))).join(' / ')}</div>
      <div style="margin-top:12px;"><button class="btn line" onclick="editTerms()">修改学期名称</button></div></div>
    <div class="card">
      <div class="title-s" style="margin-bottom:12px;">新增题库</div>
      <div class="field"><label>所属学期</label><select id="ns_term">${['大三上','大三下','大四上'].map(t=>`<option value="${t}">${t}</option>`).join('')}</select></div>
      <div class="field"><label>题库 / 科目名称</label><input id="ns_name" placeholder="如：操作系统"></div>
      <div class="field"><label>简称（1-2 字）</label><input id="ns_short" placeholder="如：OS"></div>
      <div class="field"><label>主题色</label><select id="ns_color">
        <option value="#0B57D0">蓝</option><option value="#B26A00">橙</option><option value="#146C2E">绿</option>
        <option value="#8b5cf6">紫</option><option value="#B3261E">红</option><option value="#0ea5e9">青</option></select></div>
      <button class="btn" onclick="addSubject()">创建科目</button></div>
    <div class="section-title"><h2>题库列表</h2><span class="tiny">${S.subjects.length} 个</span></div>
    ${S.subjects.map(s=>`<div class="swipe-item" data-left="168">
      <div class="sw-act">
        <button class="sw-b edit" onclick="editSubject('${s.id}')">编辑</button>
        <button class="sw-b del" onclick="delSubject('${s.id}')">删除</button>
      </div>
      <div class="sw-body"><div class="item" style="margin:0;border-radius:18px;"><div class="fileicon" style="background:${s.color}1a;color:${s.color}">${esc(s.short||'')}</div>
      <div class="info"><div class="t">${esc(s.name)}</div><div class="m">${esc(s.term||'大三上')} · ${s.materials.length} 份内容</div></div>
      <div class="arrow">›</div></div></div></div>`).join('')}
    <div class="hint">向右滑动某一题库可编辑名称或删除。</div>`;
}
function adminMatsHtml(){
  return `<div class="card">
      <div class="title-s" style="margin-bottom:12px;">新增考纲</div>
      <div class="field"><label>所属题库</label><select id="nm_sub">${S.subjects.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
      <div class="field"><label>标题</label><input id="nm_title" placeholder="如：期末复习大纲"></div>
      <div class="field"><label>正文</label><textarea id="nm_content" placeholder="粘贴考纲内容"></textarea></div>
      <div class="field"><label>附件链接（选填）</label><input id="nm_url" placeholder="https://"></div>
      <button class="btn" onclick="addOutline()">发布考纲</button></div>
    <div class="section-title"><h2>已有内容</h2></div>
    ${S.subjects.map(s=>s.materials.length?`<div class="tiny" style="margin:12px 2px 6px;font-weight:600;color:#5b667a;">${esc(s.name)}</div>
      ${s.materials.map(m=>`<div class="swipe-item" data-left="168">
        <div class="sw-act">
          <button class="sw-b edit" onclick="editMaterial('${s.id}','${m.id}')">编辑</button>
          <button class="sw-b del" onclick="delMaterial('${s.id}','${m.id}')">删除</button>
        </div>
        <div class="sw-body"><div class="item" style="margin:0;border-radius:18px;">
        <div class="fileicon ${m.type==='试卷'?'type-exam':''}">${m.type==='试卷'?'卷':'纲'}</div>
        <div class="info"><div class="t ellipsis">${esc(m.title)}</div><div class="m">${esc(m.type)} · ${esc(m.updatedAt||'')}</div></div>
        <div class="arrow">›</div></div></div></div>`).join('')}`:'').join('')}
    <div class="hint">向右滑动某一内容可编辑标题、正文或删除。</div>`;
}

/* ---------- 出卷：手工录入 + 导入 ---------- */
let DRAFT=null;
function adminPaperHtml(){
  if(!DRAFT) DRAFT={subjectId:(S.subjects[0]||{}).id, title:'', duration:20, pass:60, url:'', questions:[]};
  return `<div class="card">
      <div class="title-s" style="margin-bottom:12px;">新建试卷</div>
      <div class="field"><label>所属题库</label><select id="dp_sub" onchange="DRAFT.subjectId=this.value">
        ${S.subjects.map(s=>`<option value="${s.id}" ${DRAFT.subjectId===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="field"><label>试卷标题</label><input id="dp_title" value="${esc(DRAFT.title)}" oninput="DRAFT.title=this.value" placeholder="如：期末模拟卷（一）"></div>
      <div class="row">
        <div class="field grow"><label>时长（分钟）</label><input id="dp_dur" type="number" value="${DRAFT.duration}" oninput="DRAFT.duration=Number(this.value)||0"></div>
        <div class="field grow"><label>及格线（百分制）</label><input id="dp_pass" type="number" value="${DRAFT.pass}" oninput="DRAFT.pass=Number(this.value)||0"></div>
      </div>
      <div class="field"><label>原卷附件链接（选填）</label><input id="dp_url" value="${esc(DRAFT.url)}" oninput="DRAFT.url=this.value" placeholder="网盘 / 文件链接"></div>
    </div>

    <div class="section-title"><h2>题目</h2><span class="tiny" id="dq-count">${DRAFT.questions.length} 题</span></div>
    <div id="dq-list"></div>
    <button class="btn line" onclick="addQ()">＋ 添加一题</button>

    <div class="section-title"><h2>从文件 / 文本导入</h2></div>
    <div class="card">
      <div class="hint" style="margin:0 0 10px;">支持 .txt / .json：<br>· txt 按题号逐题写，选项用 A. B. C. D.，答案写「答案：B」，解析写「解析：…」，判断题写「类型：判断」并用「答案：对/错」<br>· json 为 {title,duration,questions:[{stem,options,answer,analysis,score,type}]}</div>
      <div class="field"><label>选择文件</label><input type="file" accept=".txt,.json,.md,.csv" onchange="importFromFile(this)"></div>
      <div class="field"><label>或直接粘贴内容</label><textarea id="imp_text" placeholder="1. 题干&#10;A. 选项一&#10;B. 选项二&#10;C. 选项三&#10;D. 选项四&#10;答案：B&#10;解析：……&#10;分值：5"></textarea></div>
      <button class="btn ghost" onclick="importFromText()">解析并导入题目</button>
    </div>

    <div style="margin-top:18px;"><button class="btn" onclick="savePaper()">保存并发布试卷</button></div>
    <div class="hint" style="text-align:center;margin-top:12px;">发布后学生可在科目「试卷」中看到并开考，提交自动判分。</div>`;
}
function renderDraft(){
  const box=$('#dq-list'); if(!box) return;
  box.innerHTML=DRAFT.questions.map((q,i)=>{
    const isJudge=q.type==='judge';
    return `<div class="qedit">
      <div class="qh"><span>第 ${i+1} 题</span><span>
        <select onchange="setQType(${i},this.value)" style="border:1px solid #e8ecf4;border-radius:8px;padding:4px 6px;font-size:12.5px;">
          <option value="single" ${isJudge?'':'selected'}>单选</option>
          <option value="judge" ${isJudge?'selected':''}>判断</option></select>
        <span class="tag red" style="margin-left:6px;" onclick="delQ(${i})">删除</span></span></div>
      <input class="mini" placeholder="题干" value="${esc(q.stem)}" oninput="setQ(${i},'stem',this.value)">
      ${isJudge?'':`
        <input class="mini" placeholder="选项 A" value="${esc(q.options[0]||'')}" oninput="setQOpt(${i},0,this.value)">
        <input class="mini" placeholder="选项 B" value="${esc(q.options[1]||'')}" oninput="setQOpt(${i},1,this.value)">
        <input class="mini" placeholder="选项 C" value="${esc(q.options[2]||'')}" oninput="setQOpt(${i},2,this.value)">
        <input class="mini" placeholder="选项 D" value="${esc(q.options[3]||'')}" oninput="setQOpt(${i},3,this.value)">`}
      <div class="row" style="margin-top:4px;">
        <select class="mini grow" onchange="setQ(${i},'answer',Number(this.value))" style="margin-bottom:0;">
          ${(isJudge?['对','错']:['A','B','C','D']).map((k,idx)=>
            `<option value="${idx}" ${q.answer===idx?'selected':''}>答案 ${k}</option>`).join('')}
        </select>
        <input class="mini grow" type="number" style="margin-bottom:0;" placeholder="分值" value="${q.score}" oninput="setQ(${i},'score',Number(this.value)||0)">
      </div>
      <input class="mini" style="margin-top:6px;" placeholder="解析（选填）" value="${esc(q.analysis||'')}" oninput="setQ(${i},'analysis',this.value)">
    </div>`;
  }).join('')||'<div class="empty">还没有题目，点下面按钮添加或从文件导入</div>';
  const c=$('#dq-count'); if(c) c.textContent=DRAFT.questions.length+' 题';
}
function addQ(){
  DRAFT.questions.push({id:'q'+Math.random().toString(36).slice(2,8),type:'single',stem:'',options:['','','',''],answer:0,score:5,analysis:''});
  renderDraft();
}
function delQ(i){ DRAFT.questions.splice(i,1); renderDraft(); }
function setQ(i,k,v){ DRAFT.questions[i][k]=v; }
function setQOpt(i,oi,v){ DRAFT.questions[i].options[oi]=v; }
function setQType(i,t){
  const q=DRAFT.questions[i]; q.type=t;
  q.options = t==='judge'?['对','错']:['','','',''];
  q.answer=0; renderDraft();
}
function savePaper(){
  const title=(DRAFT.title||'').trim();
  if(!title){ toast('请填写试卷标题'); return; }
  if(!DRAFT.questions.length){ toast('请至少添加一题'); return; }
  const bad=DRAFT.questions.findIndex(q=>!q.stem||((q.type!=='judge')&&(!q.options[0]||!q.options[1])));
  if(bad>=0){ toast('第 '+(bad+1)+' 题内容不完整'); return; }
  const s=findSubject(DRAFT.subjectId);
  if(!s){ toast('请选择科目'); return; }
  const paper={duration:DRAFT.duration||20, pass:DRAFT.pass||60, questions:DRAFT.questions.map(q=>({
    id:q.id, type:q.type, stem:q.stem, options:(q.type==='judge'?['对','错']:q.options.slice(0,4)),
    answer:q.answer, score:Number(q.score)||5, analysis:q.analysis||''
  }))};
  s.materials.unshift({id:uid('m'), type:'试卷', title:title, updatedAt:today(), url:DRAFT.url||'',
    content:'共 '+paper.questions.length+' 题，限时 '+(paper.duration)+' 分钟，及格线 '+paper.pass+' 分。',
    paper:paper});
  save(); DRAFT=null; toast('试卷已发布'); adminTab='paper'; render();
}

/* 文本解析 */
function parsePaperText(text){
  const lines=text.split(/\r?\n/);
  const out={title:'', duration:null, pass:null, questions:[]};
  let cur=null;
  const push=()=>{ if(cur&&cur.stem.trim()) out.questions.push(cur); cur=null; };
  for(let raw of lines){
    const line=raw.trim();
    if(!line) continue;
    let m;
    if((m=line.match(/^#?\s*标题[:：]\s*(.+)$/))) { out.title=m[1].trim(); continue; }
    if((m=line.match(/^#?\s*时长[:：]\s*(\d+)/))) { out.duration=Number(m[1]); continue; }
    if((m=line.match(/^#?\s*及格[线分]?[:：]\s*(\d+)/))) { out.pass=Number(m[1]); continue; }
    if((m=line.match(/^(\d+)[.、)．]\s*(.+)$/))){
      push();
      cur={id:'q'+Math.random().toString(36).slice(2,8),type:'single',stem:m[2].trim(),options:[],answer:0,score:5,analysis:''};
      continue;
    }
    if(!cur) continue;
    if((m=line.match(/^[A-Da-d][.、)．]\s*(.+)$/))){ cur.options.push(m[1].trim()); continue; }
    if((m=line.match(/^类型[:：]\s*(\S+)/))){ if(/判断/.test(m[1])) cur.type='judge'; continue; }
    if((m=line.match(/^答案[:：]\s*(\S+)/))){
      const a=m[1].trim();
      if(/^(对|正确|True|true|T|√)$/.test(a)) cur.answer=0, cur.type='judge';
      else if(/^(错|错误|False|false|F|×)$/.test(a)) cur.answer=1, cur.type='judge';
      else if(/^[A-Da-d]$/.test(a)) cur.answer=a.toUpperCase().charCodeAt(0)-65;
      else cur.answer=0;
      continue;
    }
    if((m=line.match(/^解析[:：]\s*(.+)$/))){ cur.analysis=m[1].trim(); continue; }
    if((m=line.match(/^分值[:：]\s*(\d+)/))){ cur.score=Number(m[1]); continue; }
  }
  push();
  out.questions.forEach(q=>{
    if(q.type==='judge'){ q.options=['对','错']; if(typeof q.answer!=='number') q.answer=0; }
    else { q.options=(q.options.length?q.options:['','','','']).slice(0,4); while(q.options.length<4) q.options.push(''); }
  });
  return out;
}
function importFromText(){
  const text=($('#imp_text').value||'').trim();
  if(!text){ toast('请先粘贴内容'); return; }
  let parsed=null;
  if(text[0]==='{'||text[0]==='['){
    try{
      const d=JSON.parse(text);
      const arr=Array.isArray(d)?d:(d.questions||[]);
      parsed={title:d.title||'',duration:d.duration||null,pass:d.pass||null,questions:arr.map(q=>({
        id:'q'+Math.random().toString(36).slice(2,8),
        type:(q.type==='judge'||(!q.options||q.options.length<=2))?'judge':'single',
        stem:q.stem||q.question||'', options:q.options||['对','错'],
        answer:typeof q.answer==='number'?q.answer:(q.answer?(String(q.answer).toUpperCase().charCodeAt(0)-65):0),
        score:q.score||5, analysis:q.analysis||''}))};
    }catch(e){ toast('JSON 格式有误'); return; }
  }else{
    parsed=parsePaperText(text);
  }
  if(!parsed.questions.length){ toast('没有解析到题目，检查格式'); return; }
  applyImport(parsed);
}
function importFromFile(input){
  const f=input.files&&input.files[0]; if(!f) return;
  const reader=new FileReader();
  reader.onload=()=>{
    const text=String(reader.result||'');
    $('#imp_text').value=text.length>20000?text.slice(0,20000):text;
    importFromText();
    input.value='';
  };
  reader.readAsText(f,'utf-8');
}
function applyImport(parsed){
  if(parsed.title && !DRAFT.title) DRAFT.title=parsed.title;
  if(parsed.duration) DRAFT.duration=parsed.duration;
  if(parsed.pass) DRAFT.pass=parsed.pass;
  DRAFT.questions=DRAFT.questions.concat(parsed.questions);
  save(); adminTab='paper'; render(); toast('已导入 '+parsed.questions.length+' 题');
}

/* ---------- 邀请码 / 用户 ---------- */
function genInvite(){
  const code='EXAM-'+Math.random().toString(36).slice(2,6).toUpperCase()+Math.floor(Math.random()*90+10);
  S.invites.push({code:code,createdAt:today(),usedBy:null});
  save(); render(); toast('已生成 '+code);
}
function approveUser(id){ const u=S.users.find(x=>x.id===id); if(!u) return; u.status='active'; save(); render(); toast('已通过：'+u.name); }
function rejectUser(id){ S.users=S.users.filter(x=>x.id!==id); save(); render(); toast('已拒绝'); }
function toggleUser(id){ const u=S.users.find(x=>x.id===id); if(!u) return; u.status=u.status==='active'?'disabled':'active'; save(); render(); toast(u.status==='active'?'已启用':'已禁用'); }
function delUser(id){
  const u=S.users.find(x=>x.id===id); if(!u) return;
  modal('<h3>删除账号</h3><p class="muted" style="text-align:center;">确定删除「'+esc(u.name)+'」？</p><div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button><button class="btn danger" onclick="confirmDelUser(\''+id+'\')">删除</button></div>');
}
function confirmDelUser(id){ S.users=S.users.filter(x=>x.id!==id); save(); closeModal(); render(); toast('已删除'); }
function addSubject(){
  const name=($('#ns_name').value||'').trim(), short=($('#ns_short').value||'').trim(), color=$('#ns_color').value;
  if(!name){ toast('请填写科目名称'); return; }
  const term=$('#ns_term')?$('#ns_term').value:'大三上';
  S.subjects.push({id:uid('s'),name:name,term:term,short:short||name.slice(0,2),color:color,materials:[]});
  save(); render(); toast('已创建科目');
}
function delSubject(id){
  const s=findSubject(id); if(!s) return;
  modal('<h3>删除科目</h3><p class="muted" style="text-align:center;">将同时删除「'+esc(s.name)+'」下 '+s.materials.length+' 份内容</p><div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button><button class="btn danger" onclick="confirmDelSubject(\''+id+'\')">删除</button></div>');
}
function confirmDelSubject(id){ S.subjects=S.subjects.filter(x=>x.id!==id); save(); closeModal(); render(); toast('已删除科目'); }
function addOutline(){
  const sid=$('#nm_sub').value, title=($('#nm_title').value||'').trim();
  const content=($('#nm_content').value||'').trim(), url=($('#nm_url').value||'').trim();
  if(!title){ toast('请填写标题'); return; }
  const s=findSubject(sid); if(!s) return;
  s.materials.unshift({id:uid('m'),type:'考纲',title:title,content:content,url:url,updatedAt:today()});
  save(); render(); toast('已发布考纲');
}
function delMaterial(sid,mid){
  const m=findMat(sid,mid); if(!m) return;
  modal('<h3>删除内容</h3><p class="muted" style="text-align:center;">确定删除「'+esc(m.title)+'」？</p><div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button><button class="btn danger" onclick="confirmDelMaterial(\''+sid+'\',\''+mid+'\')">删除</button></div>');
}
function confirmDelMaterial(sid,mid){
  const s=findSubject(sid); if(!s) return;
  s.materials=s.materials.filter(m=>m.id!==mid);
  save(); closeModal(); render(); toast('已删除');
}

/* 编辑用户 */
function editUser(id){
  const u=S.users.find(x=>x.id===id); if(!u) return;
  modal(`<h3>编辑账号</h3>
    <div class="field"><label>姓名</label><input id="eu_name" value="${esc(u.name||'')}"></div>
    <div class="field"><label>登录账号</label><input id="eu_acc" value="${esc(u.account||'')}"></div>
    <div class="field"><label>重置密码（不改留空）</label><input id="eu_pwd" placeholder="至少 6 位"></div>
    <div class="field"><label>身份</label><select id="eu_role">
      <option value="user" ${u.role!=='admin'?'selected':''}>学生</option>
      <option value="admin" ${u.role==='admin'?'selected':''}>管理员</option></select></div>
    <div style="display:flex;gap:10px;margin-top:16px;"><button class="btn line" onclick="closeModal()">取消</button>
    <button class="btn" onclick="saveUserEdit('${id}')">保存</button></div>`);
}
function saveUserEdit(id){
  const u=S.users.find(x=>x.id===id); if(!u) return;
  const name=(($('#eu_name')||{}).value||'').trim();
  const acc=(($('#eu_acc')||{}).value||'').trim();
  const pwd=(($('#eu_pwd')||{}).value||'').trim();
  if(!name||!acc){ toast('姓名和账号不能为空'); return; }
  if(pwd && pwd.length<6){ toast('密码至少 6 位'); return; }
  if(acc!==u.account && S.users.some(x=>x.account===acc)){ toast('该账号已被占用'); return; }
  u.name=name; u.account=acc;
  if(pwd) u.pwd=pwd;
  u.role=(($('#eu_role')||{}).value==='admin')?'admin':'user';
  save(); closeModal(); render(); toast('已保存');
}

/* ---------- 底部导航 ---------- */
function mIcon(n){
  const S=(p)=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
  const M={
    home:S('<path d="M4 10.7 12 4.2l8 6.5"/><path d="M6.3 9.6V19.8h11.4V9.6"/>'),
    me:S('<circle cx="12" cy="8.3" r="3.5"/><path d="M4.9 19.9c.5-3.6 3.4-5.4 7.1-5.4s6.6 1.8 7.1 5.4"/>'),
    check:S('<path d="M4.5 12.5 9 17l10.5-10"/>'),
    doc:S('<rect x="5" y="3.6" width="14" height="16.8" rx="2.4"/><path d="M8.6 8h6.8M8.6 12h6.8M8.6 16h4.2"/>'),
    lock:S('<rect x="4.8" y="10.4" width="14.4" height="9.6" rx="2.4"/><path d="M8.2 10.4V8a3.8 3.8 0 0 1 7.6 0v2.4"/>'),
    down:S('<path d="M12 4.2v10.2"/><path d="M7.8 10.6 12 14.8l4.2-4.2"/><path d="M4.6 19.4h14.8"/>'),
    info:S('<circle cx="12" cy="12" r="8.4"/><path d="M12 10.8v6"/><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none"/>'),
    star:S('<path d="m12 4.6 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 10.3l5.4-.8z"/>'),
    cross:S('<path d="M6.6 6.6 17.4 17.4M17.4 6.6 6.6 17.4"/>'),
    search:S('<circle cx="11" cy="11" r="6.2"/><path d="m15.6 15.6 4 4"/>'),
    gear:S('<circle cx="12" cy="12" r="3.1"/><path d="M12 3.4v2.2M12 18.4v2.2M4.6 12H2.4M21.6 12h-2.2M6.8 6.8 5.2 5.2M18.8 18.8l-1.6-1.6M17.2 6.8l1.6-1.6M5.2 18.8l1.6-1.6"/>'),
    history:S('<path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5"/><path d="M4 4.6v3.9h3.9"/><path d="M12 8.2v4.2l2.9 1.7"/>')
  };
  return M[n]||'';
}
function navBar(active){
  const items=[{k:'home',i:mIcon('home'),t:'首页',h:'#/home'},{k:'me',i:mIcon('me'),t:'我的',h:'#/me'}];
  return '<div class="tabbar">'+items.map(it=>`<div class="tb ${active===it.k?'on':''}" onclick="go('${it.h}')"><span class="i">${it.i}</span>${it.t}</div>`).join('')+'</div>';
}

/* ---------- 刷题页左右滑动切题 ---------- */
(function bindSwipe(){
  let sx=0, sy=0, t0=0, active=false;
  document.addEventListener('touchstart', function(e){
    active = location.hash.indexOf('#/practice')===0 && !document.querySelector('#modal-root').innerHTML;
    if(!active) return;
    const t=e.touches[0]; sx=t.clientX; sy=t.clientY; t0=Date.now();
    // 左、右两侧边缘留给“返回上一级”，不当作切题
    if(edgeStart(sx)){ active=false; return; }
  }, {passive:true});
  document.addEventListener('touchend', function(e){
    if(!active) return;
    active=false;
    const t=e.changedTouches[0];
    const dx=t.clientX-sx, dy=t.clientY-sy;
    if(Date.now()-t0>800) return;
    if(Math.abs(dx)<55 || Math.abs(dx)<Math.abs(dy)*1.5) return;
    if(dx<0) nextQ(); else prevQ();
  }, {passive:true});
})();

/* ---------- 考试返回拦截 ---------- */
let examGuardArmed=false;
function armExamGuard(){
  const pr=loadPR();
  if(pr && pr.exam){ if(!examGuardArmed){ examGuardArmed=true; try{ history.pushState({examGuard:1},'',location.href); }catch(e){} } }
  else examGuardArmed=false;
}
function releaseExamGuard(){ examGuardArmed=false; }
window.addEventListener('popstate', function(){
  const pr=loadPR();
  if(pr && pr.exam && examGuardArmed){
    try{ history.pushState({examGuard:1},'',location.href); }catch(e){}
    examGuardAsk();
    return;
  }
  examGuardArmed=false;
});
function examGuardAsk(){
  const pr=loadPR(); if(!pr) return;
  const answered=Object.keys(pr.judged||{}).length, total=pr.items.length;
  modal(`<h3>考试进行中</h3>
    <p class="muted" style="text-align:center;margin:0 0 6px;">已答 ${answered} / ${total} 题<br>现在退出不会交卷，已答内容会保留，可回来继续。</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="closeModal()">继续考试</button>
      <button class="btn danger" onclick="examGuardExit()">退出考试</button>
    </div>`);
}
function examGuardExit(){
  releaseExamGuard(); closeModal(); go('#/home'); render();
}

/* ---------- 首启 ---------- */
(function init(){
  if(!localStorage.getItem(KEY)){
    save();
  }
  try{ setTimeout(syncAutoPull,1500); }catch(e){}
})();