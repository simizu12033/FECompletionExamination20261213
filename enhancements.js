window.FEReview=(()=>{
 const DAY=86400000;
 function due(entry,now=Date.now()){return !!entry&&(!entry.nextReviewAt||new Date(entry.nextReviewAt).getTime()<=now)}
 function schedule(previous,status,now=Date.now()){
  if(!['known','shaky','weak'].includes(status))throw new RangeError('Unknown review status');
  const old=previous||{},count=Number(old.reviewCount)||0;
  // Only advance a successful interval when the preceding review is due.
  const streak=status==='known'?(old.status==='known'&&!due(old,now)?Math.max(1,Number(old.successStreak)||1):(Number(old.successStreak)||0)+1):0;
  const days=[1,3,7,14,30][Math.min(Math.max(streak-1,0),4)];
  const delay=status==='known'?days*DAY:status==='shaky'?DAY:10*60000;
  return{status,updatedAt:new Date(now).toISOString(),nextReviewAt:new Date(now+delay).toISOString(),successStreak:streak,reviewCount:count+1};
 }
 function dateLabel(iso){return iso?new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso)):'未設定'}
 return{due,schedule,dateLabel};
})();

window.FEStudy=(()=>{
 const KEY='fe-completion-20261213-v1-depth-study';
 let state=readJSON(KEY,{recall:{},labs:{}});
 state.recall ||= {}; state.labs ||= {};
 const save=()=>storage.setItem(KEY,JSON.stringify(state));
 const fmt=x=>Number(x).toLocaleString('ja-JP',{maximumFractionDigits:5});
 const CONFIG={1:{title:'16ビットの右回転',fields:[['n','回転するビット数',3,0,16]],calc:p=>(((0xfeed>>>p.n)|(0xfeed<<(16-p.n)))&65535).toString(16).toUpperCase().padStart(4,'0')},
6:{title:'最大公約数',fields:[['a','a',18,1,9999],['b','b',12,1,9999]],calc:({a,b})=>{let t=[a+' , '+b];while(b){[a,b]=[b,a%b];t.push(a+' , '+b)}return t.join(' → ')+'　最大公約数 '+a}},
10:{title:'ブロック割当',fields:[['a','ファイル1（バイト）',2000,1,99999],['b','ファイル2（バイト）',9000,1,99999]],calc:p=>8*(Math.ceil(p.a/4000)+Math.ceil(p.b/4000))+' セクタ'},
12:{title:'並列稼働率',fields:[['a','1号機の停止率（％）',5,0,100],['b','2号機の停止率（％）',8,0,100]],calc:p=>(100-p.a*p.b/100).toFixed(2)+'％'},
23:{title:'転送時間',fields:[['a','データ量（MB）',10,1,1000],['b','効率（％）',50,1,100]],calc:p=>(8000*p.a/p.b).toFixed(2)+' 秒（10万ビット／秒）'},
25:{title:'NTPの時刻差',fields:[['a','PCの送信（μs）',100,0,199],['b','PCの受信（μs）',900,400,9999]],calc:p=>'PCの進み（負なら遅れ） '+((p.a+p.b)/2-300)+' μs（サーバ中点300μs）'},
42:{title:'残工数',fields:[['a','概要の完成枚数',200,0,300],['b','詳細の完成枚数',50,0,500]],calc:p=>2*(800-p.a-p.b)+' 人時（基本は完了）'},
57:{title:'在庫補充量',fields:[['a','先週の販売量',80,0,999],['b','今週の販売量',120,0,999],['c','在庫量',30,0,999]],calc:p=>'算出値 '+((p.a+p.b)*0.55-p.c).toFixed(2)+'（負なら補充不要）'}};
 function mountLab(q){
  const c=CONFIG[q.n];if(!c)return null;
  const section=document.createElement('details');section.className='practice-lab';section.id=`lab-${q.n}`;
  section.innerHTML=`<summary>任意の参考演習：${esc(c.title)}</summary><p class="lab-note">まず結果を予想し、条件を変えて比較してください。</p><form class="lab-inputs">${c.fields.map(([key,label,value,min,max])=>`<label>${esc(label)}<input type="number" data-param="${key}" min="${min}" max="${max}" step="${['time','speed'].includes(key)?'0.1':'1'}" value="${esc(state.labs[q.n]?.[key]??value)}"></label>`).join('')}</form><p class="lab-result" aria-live="polite"></p>`;
  const show=()=>{const params={};let valid=true;section.querySelectorAll('[data-param]').forEach(input=>{params[input.dataset.param]=Number(input.value);if(input.value===''||!input.checkValidity())valid=false});section.querySelector('.lab-result').textContent=valid?c.calc(params):'各入力欄の範囲内で値を入力してください。';if(valid){state.labs[q.n]=params;save()}};
  section.querySelector('form').onsubmit=e=>e.preventDefault();section.oninput=show;show();return section;
 }
 function enhanceQuestion(node,q){
  const root=node.querySelector('.review-content');
  const fast=document.createElement('section');fast.className='fast-route';fast.innerHTML=`<p class="study-step">まずは要点</p><h3>この問題を解くための要点</h3><p>${esc(q.keyPoint)}</p><p class="reference-hint">下の図と対応表で確認できます。詳しい説明や選択肢比較は、必要な部分だけ開いてください。</p>`;root.prepend(fast);
  const lab=mountLab(q);if(lab)root.append(lab);
  const recall=document.createElement('details');recall.className='recall-check reference-details';const record=state.recall[q.n]||{};
  recall.innerHTML=`<summary>任意のメモ・説明練習（課題の提出欄ではありません）</summary><div class="reference-body"><h3>説明を整理したいときに</h3><p class="reference-hint">自分の理解を整理する個人用メモです。入力・自己評価は問題課題の達成条件に含みません。</p><p>${esc(q.deep.check)}</p><label for="recall-${q.n}">あなたの説明（自動保存）</label><textarea id="recall-${q.n}" maxlength="1000" rows="3" placeholder="正答の根拠を自分の言葉で書きましょう。">${esc(record.draft||'')}</textarea><details class="recall-example"><summary>解答例と比べる</summary><p>${esc(q.deep.answer)}</p><p>説明の理解度は自己評価です。</p><button type="button" data-recall="known">自力で説明できた</button><button type="button" data-recall="again">もう一度確認する</button></details><p class="recall-state" aria-live="polite"></p></div>`;
  const show=()=>{const s=state.recall[q.n]?.status;recall.querySelector('.recall-state').textContent=s==='known'?'自己評価：自力で説明できた':s==='again'?'自己評価：もう一度確認する':'説明を書いてから解答例を確認しましょう。'};
  recall.querySelector('textarea').oninput=e=>{state.recall[q.n]={...(state.recall[q.n]||{}),draft:e.target.value.slice(0,1000)};save()};
  recall.onclick=e=>{const status=e.target.closest('[data-recall]')?.dataset.recall;if(status){state.recall[q.n]={...(state.recall[q.n]||{}),status};save();show()}};show();root.append(recall);
 }
 function openPractice(n){const q=QUESTIONS.find(q=>q.n===Number(n));if(!q||!CONFIG[q.n])return;learningState.revealed.add(q.n);learningState.filter='すべて';learningState.query='';learningState.onlyUnlearned=false;learningState.focus='all';document.querySelector('#searchInput').value='';document.querySelector('#onlyUnlearned').checked=false;document.querySelector('#questionFocus').value='all';saveLearning();renderLearning();const lab=document.getElementById(`lab-${q.n}`);if(lab){lab.open=true;lab.scrollIntoView({behavior:'smooth',block:'start'})}}
 document.querySelector('#openPractice').onclick=()=>openPractice(document.querySelector('#practiceSelect').value);
 return {KEY,enhanceQuestion,openPractice,practiceNumbers:Object.keys(CONFIG).map(Number),recallStatus:n=>state.recall[n]?.status,calculate:(n,p)=>CONFIG[n].calc(p)};
})();
