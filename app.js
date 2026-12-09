(function(){
const $=id=>document.getElementById(id),{bit,digits,peers,loc,legal,solve,generate,findHint}=Sudoku,KEY='logic-lab-v1',APP_VERSION='0.9.9',initial='530070000600195000098000060800060003400803001700020006060000280000419005000080079'.split('').map(Number),zero=()=>Array(81).fill(0);
let prefs={theme:'light',notation:'manual',layout:'fixed',size:11,digitSize:72,accent:'#315e87',peers:true,same:true,candidate:true,keypadHighlight:false,showTimer:false,openDirectly:false,hideCompletedDigits:true,candidateStyle:'cell',matchColor:'#24c875',conflicts:false,prune:true,counts:true,limit:3};
let givens=initial.slice(),grid=givens.slice(),solution=solve(givens).solution,notes=zero(),excluded=zero(),proved=zero(),history=[],future=[],selected=-1,focus=0,pencil=false,hint=null,storageOK=true,library={},activeAttempt=0,hadSave=false;
try{let s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.givens?.length===81&&solve(s.givens).count===1&&s.grid?.length===81&&s.notes?.length===81&&s.excluded?.length===81&&s.proved?.length===81){hadSave=true;library=s.library&&typeof s.library==='object'?s.library:{};activeAttempt=Number(s.activeAttempt)||0;givens=s.givens;solution=solve(givens).solution;grid=s.grid;notes=s.notes;excluded=s.excluded;proved=s.proved;prefs={...prefs,...s.prefs};history=s.history||[];future=s.future||[];selected=s.selected??-1;focus=s.focus||0;pencil=!!s.pencil;$('difficulty').value=s.difficulty||'34'}}catch(e){storageOK=false}
let screen=prefs.openDirectly?'game':'home';
function snapshot(){return {grid:[...grid],notes:[...notes],excluded:[...excluded],proved:[...proved]}}
function puzzleCode(g=givens){return g.join('')}
function labelFor(target){return ({40:'Easy',34:'Medium',28:'Hard',25:'Expert'})[target]||'Imported'}
function isComplete(){return grid.every((d,i)=>d===solution[i])}
function currentRecord(){return library[puzzleCode()]}
function currentAttempt(){return currentRecord()?.attempts.find(x=>x.number===activeAttempt)}
function createAttempt(g,label,legacy=false){
 const code=puzzleCode(g);let r=library[code];if(!r)r=library[code]={code,label,clues:g.filter(Boolean).length,attempts:[]};
 const number=r.attempts.length+1;r.attempts.push({number,kind:legacy?'Legacy':number===1?'First attempt':'Practice',startedAt:legacy?null:new Date().toISOString(),status:'in progress',performance:newPerformance(legacy?'partial':'full')});activeAttempt=number;return r;
}
if(!currentAttempt())createAttempt(givens,hadSave?'Existing puzzle':'Starter',hadSave);
for(const r of Object.values(library))for(const t of r.attempts){if(t.status==='completed')t.filled=81;if(!t.performance&&(t.status==='in progress'||t.status==='suspended'))t.performance=newPerformance('partial')}
function newPerformance(coverage){return {schema:1,coverage,trackingStartedAt:new Date().toISOString(),activeMs:0,incorrectEntries:0,correctManualEntries:0,hintsRequested:0,hintsShown:0,hintsApplied:0,hintPlacements:0,fillNotesUses:0,automaticCandidatesUsed:false,manualNoteCleanupEnabled:false,checksRequested:0,unmeasuredGaps:0}}
function stats(){const t=currentAttempt();return t&&t.status==='in progress'?t.performance:null}
function countStat(k){const s=stats();if(s)s[k]++}
function markAssistance(){if(screen!=='game')return;const s=stats();if(s){if(prefs.notation==='auto')s.automaticCandidatesUsed=true;if(prefs.prune)s.manualNoteCleanupEnabled=true}}
const clockNow=()=>typeof performance!=='undefined'&&typeof performance.now==='function'?performance.now():Date.now();
let clockOwner=null,clockLast=clockNow(),clockRunning=false,clockBlocked=false,pageInactive=false;
const phoneLandscape=window.matchMedia('(orientation: landscape) and (max-height: 700px) and (pointer: coarse)');
function boardVisible(){return screen==='game'&&!phoneLandscape.matches&&!clockBlocked&&!pageInactive&&!document.hidden&&!document.querySelector('dialog[open]:not(#messageDialog)')}
function tickClock(){const now=clockNow(),delta=Math.max(0,now-clockLast);if(clockRunning&&clockOwner?.status==='in progress'&&clockOwner.performance){if(delta<=15000)clockOwner.performance.activeMs+=Math.round(delta);else clockOwner.performance.unmeasuredGaps++}clockLast=now}
function resetClock(){clockOwner=currentAttempt();clockLast=clockNow();clockRunning=!!stats()&&boardVisible()}
function formatTime(ms){const n=Math.max(0,Math.floor(ms/1000)),h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')}
function renderHome(){
 const t=currentAttempt(),r=currentRecord(),s=t?.performance,done=isComplete(),filled=grid.filter(Boolean).length;
 $('homeDifficulty').textContent=r.label;$('homeAttempt').textContent=t.kind+' #'+t.number+(done?' · Completed':'');
 $('homeContinueLabel').textContent=done?'LAST PUZZLE':'CONTINUE PLAYING';
 $('homeResume').textContent=done?'View completed board':'Resume puzzle';
 $('homeTime').textContent=s?(s.coverage==='partial'?'~':'')+formatTime(s.activeMs):'—';
 $('homeTimeLabel').textContent=s?.coverage==='partial'?'Tracked time (partial)':'Active solving time';
 $('homeProgress').textContent=filled+' / 81 cells filled'+(storageOK?' · Saved':' · Not saved');
 $('homeProgressFill').style.width=(filled/81*100)+'%';
 $('homeProgressTrack').setAttribute('aria-valuenow',filled);
 const preview=$('homePreview');preview.replaceChildren();
 for(let i=0;i<81;i++){const cell=document.createElement('span');cell.className='preview-cell'+(givens[i]?' preview-given':grid[i]?(locked(i)?' preview-entry':' preview-error'):'')+(i%9===2||i%9===5?' preview-right':'')+(Math.floor(i/9)===2||Math.floor(i/9)===5?' preview-bottom':'');cell.textContent=grid[i]||'';preview.append(cell)}
}
function showScreen(next,initial=false){
 tickClock();screen=next;document.body.dataset.screen=screen;$('home').hidden=screen!=='home';$('app').hidden=screen!=='game';
 resetClock();persist(!initial&&screen==='game');
 if(screen==='home'){renderHome();$('homeStatus').textContent=storageOK?'':'Progress could not be saved. Keep the app open.'}
}
function updateTimer(){const s=currentAttempt()?.performance,e=$('timer');e.hidden=!prefs.showTimer||!s;e.textContent=s?(s.coverage==='partial'?'~':'')+formatTime(s.activeMs):'';e.title=s?.coverage==='partial'?'Tracked time since version 0.9; earlier time unknown':'Foreground gameplay time'}
function openDialog(id){tickClock();$(id).showModal();resetClock();persist(false)}
function ask(text){tickClock();clockBlocked=true;resetClock();try{return confirm(text)}finally{clockBlocked=false;resetClock()}}
function performanceSummary(t){const s=t.performance;if(!s)return 'Performance data unavailable (pre-0.9).';return (s.coverage==='partial'?'Partial tracking · ':'')+formatTime(s.activeMs)+' active · '+s.incorrectEntries+' mistakes · '+s.hintsRequested+' hints requested / '+s.hintsApplied+' applied · '+(s.automaticCandidatesUsed?'Auto candidates used':'No auto candidates')+' · '+s.fillNotesUses+' fill notes'+(s.unmeasuredGaps?' · Timing gaps: '+s.unmeasuredGaps:'')}
function exportAttempt(t){const {state,...out}=t;return {...out,performance:t.performance||null,wallElapsedMs:t.startedAt&&t.completedAt?Math.max(0,Date.parse(t.completedAt)-Date.parse(t.startedAt)):null}}

function lastPlayed(r){return Math.max(0,Number(r.lastPlayed)||0,...r.attempts.flatMap(t=>[Date.parse(t.startedAt)||0,Date.parse(t.completedAt)||0]))}
function touchCurrent(){const r=currentRecord();if(r)r.lastPlayed=Math.max(Date.now(),lastPlayed(r)+1,...Object.values(library).map(x=>lastPlayed(x)+1))}
function sortedLibrary(){return Object.values(library).sort((a,b)=>lastPlayed(b)-lastPlayed(a))}
function syncAttempt(){let t=currentAttempt();if(!t)return;if(isComplete()){t.filled=81;if(t.status!=='completed'){t.status='completed';t.completedAt=new Date().toISOString();delete t.state}}else if(t.status!=='completed'){t.status='in progress';t.filled=grid.filter(Boolean).length}}
function persist(touch=true){try{tickClock();markAssistance();syncAttempt();resetClock();if(touch)touchCurrent();localStorage.setItem(KEY,JSON.stringify({givens,...snapshot(),prefs,history,future,selected,focus,pencil,difficulty:$('difficulty').value,library,activeAttempt}));storageOK=true}catch(e){storageOK=false}updateTimer()}
function archiveCurrent(abandon=false){
 const t=currentAttempt();if(!t)return;syncAttempt();if(t.status!=='completed'){t.status=abandon?'abandoned':'suspended';if(abandon)delete t.state;else t.state={...snapshot(),history,future,selected,focus,pencil};} 
}
function switchPuzzle(g,sol,label,action='open'){
 const code=puzzleCode(g),r=library[code],unfinished=r?.attempts.find(t=>t.status==='suspended'||(code===puzzleCode()&&t.number===activeAttempt&&t.status==='in progress'));
 if(action==='open'&&code===puzzleCode()&&currentAttempt()?.status==='in progress'){message('This puzzle is already open.');return true}
 persist();if(!storageOK){message('Your current progress could not be saved. Puzzle switch cancelled.');return false}
 const backup=JSON.stringify({givens,solution,...snapshot(),history,future,selected,focus,pencil,library,activeAttempt});
 archiveCurrent(action==='replay'&&code===puzzleCode());
 if(action==='open'&&unfinished){activeAttempt=unfinished.number;const s=unfinished.state;if(!s)throw Error('Missing suspended state');givens=[...g];solution=[...sol];({grid,notes,excluded,proved,history,future,selected,focus,pencil}=s);delete unfinished.state;unfinished.status='in progress';hint=null}
 else{
 if(action==='replay'&&unfinished){unfinished.status='abandoned';delete unfinished.state}
 createAttempt(g,label);givens=[...g];grid=[...g];solution=[...sol];notes=zero();excluded=zero();proved=zero();history=[];future=[];selected=-1;focus=0;pencil=false;hint=null;
 }
 render();if(!storageOK){({givens,solution,grid,notes,excluded,proved,history,future,selected,focus,pencil,library,activeAttempt}=JSON.parse(backup));hint=null;render();message('Storage is full or unavailable. Puzzle switch cancelled to protect your progress.');return false}
 message(currentAttempt().kind+' — '+(action==='open'&&unfinished?'resumed.':'started.'));complete();return true;
}
function save(){history.push(snapshot());if(history.length>100)history.shift();future=[]}
function locked(i){return !!grid[i]&&grid[i]===solution[i]}
function normalize(s){let next=JSON.parse(JSON.stringify(s));for(let i=0;i<81;i++)if(locked(i)){next.grid[i]=grid[i];next.notes[i]=0;next.excluded[i]=0;if(prefs.prune)for(let j of peers[i])next.notes[j]&=~bit(grid[i])}return next}
function restore(s){({grid,notes,excluded,proved}=normalize(s));hint=null;render()}
function different(s){return JSON.stringify(snapshot())!==JSON.stringify(normalize(s))}
function message(t){$('message').textContent=t;$('messageDetail').textContent=t}
$('message').onclick=()=>{if(isComplete()){showResults();return}$('messageDetail').textContent=$('message').textContent;openDialog('messageDialog')};
function mask(i){return prefs.notation==='auto'?legal(grid,i)&~excluded[i]&~proved[i]:prefs.notation==='manual'?notes[i]:0}
function showResults(){
 if(!isComplete())return;persist(false);const t=currentAttempt(),s=t.performance;
 $('resultAttempt').textContent=currentRecord().label+' · '+t.kind+' #'+t.number;
 $('resultTime').textContent=s?(s.coverage==='partial'?'~':'')+formatTime(s.activeMs):'Unavailable';
 $('resultErrors').textContent=s?String(s.incorrectEntries):'—';
 $('resultHints').textContent=s?String(s.hintsApplied):'—';
 $('resultCells').textContent='81 / 81';
 $('resultNote').textContent=(storageOK?'Completion saved in your puzzle library.':'Completion is not yet saved. Do not leave the app until storage is available.')+(s?.coverage==='partial'?' Performance tracking is partial.':!s?' Performance data predates version 0.9.':'')+' No competitive score has been assigned.';
 if(!$('resultsDialog').open)openDialog('resultsDialog');
}
function complete(celebrate=false){if(!isComplete())return;if(celebrate){selected=-1;focus=0;pencil=false;hint=null;render()}persist();message('✓ Puzzle complete — View results');if(celebrate)showResults()}
$('resultNext').onclick=()=>{$('resultsDialog').close();openDialog('newPuzzleDialog')};
$('resultLibrary').onclick=()=>{$('resultsDialog').close();$('library').onclick()};
function choose(i,toggle=true){selected=i;const d=grid[i],cleared=!!d&&toggle&&focus===d;if(d)focus=cleared?0:d;if(cleared)message('Number highlight cleared.');else if(!givens[i]&&d)message(locked(i)?'Correct — locked in.':'Incorrect — replace or erase this number.');render()}
function remaining(d){return 9-grid.reduce((n,v,i)=>n+(v===d&&locked(i)?1:0),0)}
function place(d){const done=prefs.hideCompletedDigits&&remaining(d)===0;const scanOnly=done||selected<0||!!givens[selected]||locked(selected)||(pencil&&(!!grid[selected]||prefs.notation==='hidden'||(prefs.notation==='auto'&&!(legal(grid,selected)&~proved[selected]&bit(d)))));if(scanOnly){focus=focus===d?0:d;if(done)message(focus?'All nine '+d+'s are correctly placed.':'Number highlight cleared.');else if(selected>=0&&!givens[selected]&&locked(selected))message(focus?'Correct — this number is locked in.':'Number highlight cleared.');render();return}focus=d;let i=selected;if(pencil){if(grid[i]||prefs.notation==='hidden')return;if(prefs.notation==='auto'&&!(legal(grid,i)&~proved[i]&bit(d)))return;save();if(prefs.notation==='auto')excluded[i]^=bit(d);else notes[i]^=bit(d);hint=null;render();return}if(grid[i]===d){message('Incorrect — replace or erase this number.');render();return}if(d!==solution[i]){countStat('incorrectEntries');save()}else countStat('correctManualEntries');if(grid[i]||d!==solution[i]){proved=zero();excluded=zero()}grid[i]=d;notes[i]=0;excluded[i]=0;if(d===solution[i]&&prefs.prune)for(let j of peers[i])notes[j]&=~bit(d);if(d===solution[i])future=[];hint=null;message(d===solution[i]?'Correct — locked in.':'Incorrect — try another number.');render();complete(true)}
function erase(){if(selected<0||givens[selected])return;let i=selected;if(locked(i)){message('Correct — this number is locked in.');return}if(!grid[i]&&!notes[i]&&!excluded[i])return;save();if(grid[i]){grid[i]=0;proved=zero();excluded=zero()}else{notes[i]=0;excluded[i]=0}hint=null;message('Cell cleared.');render()}
const cells=[],pad=[];for(let i=0;i<81;i++){let e=document.createElement('button');e.type='button';e.className='cell';e.setAttribute('role','gridcell');e.style.borderRight=i%9===8?'0':i%3===2?'2px solid var(--heavy)':'1px solid var(--line)';e.style.borderBottom=i>=72?'0':Math.floor(i/9)%3===2?'2px solid var(--heavy)':'1px solid var(--line)';e.onclick=()=>choose(i);$('board').append(e);cells.push(e)}
for(let d=1;d<=9;d++){let e=document.createElement('button');e.innerHTML=`<span>${d}</span><small></small>`;e.onclick=()=>place(d);$('pad').append(e);pad.push(e)}
const controls=[...document.querySelectorAll('[data-pref]')];function syncPrefs(){for(let e of controls){let p=e.dataset.pref;if(e.type==='checkbox')e.checked=prefs[p];else e.value=prefs[p]}}
syncPrefs();for(let e of controls)e.oninput=()=>{prefs[e.dataset.pref]=e.type==='checkbox'?e.checked:e.type==='range'||e.dataset.pref==='limit'?Number(e.value):e.value;render()};
function render(){const finished=isComplete();document.body.dataset.complete=finished?'yes':'no';document.body.dataset.inputMode=finished?'complete':pencil?'notes':'number';document.body.dataset.theme=prefs.theme;document.body.style.setProperty('--note',prefs.size+'px');document.body.style.setProperty('--digit-number',prefs.digitSize/100);document.body.style.setProperty('--accent',prefs.accent);document.body.style.setProperty('--scan-color',prefs.matchColor);document.body.dataset.candidateStyle=prefs.candidateStyle;let hc=hint?.cells||[],he=hint?.elim||[];for(let i=0;i<81;i++){let e=cells[i],d=grid[i],m=mask(i);e.className='cell';if(givens[i])e.classList.add('given');else if(d)e.classList.add('entry',locked(i)?'correct':'incorrect');if(prefs.peers&&selected>=0&&peers[selected].includes(i))e.classList.add('peer');if(d&&d===focus&&prefs.same)e.classList.add('match');if(!d&&m)e.classList.add('has-notes');if(!d&&focus&&prefs.candidate&&(m&bit(focus))&&prefs.candidateStyle!=='digit')e.classList.add('candidate-match');if(hc.includes(i)||he.some(x=>x.i===i))e.classList.add('hinted');if(i===selected)e.classList.add('selected');if(d&&!locked(i)&&prefs.conflicts&&peers[i].some(j=>grid[j]===d))e.classList.add('bad');e.setAttribute('aria-label',loc(i)+(d?`, ${d}${givens[i]?', given':locked(i)?', correct, locked':', incorrect, editable'}`:`, empty, candidates ${digits(m).join(',')}`));e.setAttribute('aria-selected',i===selected);if(d)e.textContent=d;else if(m||he.some(x=>x.i===i)){let ns=document.createElement('div');ns.className='marks';for(let k=1;k<=9;k++){let elim=he.some(x=>x.i===i&&(x.mask&bit(k))),show=!!(m&bit(k))||elim;if(!show&&prefs.layout==='compact')continue;let s=document.createElement('span');s.textContent=show?k:'';if(show&&k===focus&&prefs.candidate&&(m&bit(k)))s.className='lit';if(elim)s.className='elim';ns.append(s)}e.replaceChildren(ns)}else e.textContent=''}$('mode').textContent=finished?'✓ Completed':pencil?'✎ NOTES MODE':'123 NUMBER MODE';$('pad').setAttribute('aria-label',finished?'Digit highlight keypad':pencil?'Candidate note keypad':'Number entry keypad');$('notes').classList.toggle('active',pencil);$('notes').setAttribute('aria-pressed',pencil);$('undo').disabled=finished||!history.some(different);$('redo').disabled=finished||!future.some(different);for(const id of ['erase','notes','hint','fill','check'])$(id).disabled=finished;$('apply').hidden=!hint;const selectedMask=pencil&&!finished&&selected>=0&&!grid[selected]?mask(selected):0;pad.forEach((e,i)=>{let d=i+1,left=remaining(d),done=left===0,blank=prefs.hideCompletedDigits&&done,noted=!blank&&!!(selectedMask&bit(d));e.classList.toggle('completed-digit',blank);e.classList.toggle('active',!blank&&prefs.keypadHighlight&&focus===d);e.classList.toggle('note-present',noted);e.querySelector('small').textContent=prefs.counts&&!blank?left:'';e.setAttribute('aria-label',(done?(blank?d+' complete — tap to toggle board highlight':d+' complete'):d+', '+left+' remaining')+(noted?', note present in selected cell':''));});persist(screen==='game');if(screen==='home')renderHome();$('attemptLabel').textContent=currentRecord().label+' · '+currentAttempt().kind+' #'+activeAttempt;const filled=grid.filter(Boolean).length;$('status').textContent=`Progress: ${filled} / 81 cells · ${storageOK?'Saved':'Not saved'}`;$('progressFill').style.width=(filled/81*100)+'%';$('progressTrack').setAttribute('aria-valuenow',filled);if(finished)message('✓ Puzzle complete — View results')}
function load(g,sol,label='Imported',action='open'){const ok=switchPuzzle(g,sol,label,action);if(ok)showScreen('game');else if(screen==='home')$('homeStatus').textContent=$('message').textContent;return ok}
$('menu').onclick=()=>openDialog('menuDialog');
$('goHome').onclick=()=>showScreen('home');
$('homeResume').onclick=()=>showScreen('game');
$('homeNew').onclick=()=>$('new').onclick();
$('homeLibrary').onclick=()=>$('library').onclick();
$('homeImport').onclick=()=>$('import').onclick();
$('homeSettings').onclick=()=>$('settings').onclick();
$('new').onclick=()=>{$('menuDialog').close();openDialog('newPuzzleDialog')};
$('generatePuzzle').onclick=()=>{$('newPuzzleDialog').close();startNewPuzzle()};
function startNewPuzzle(){message('Generating puzzle…');$('homeStatus').textContent='Generating puzzle…';$('homeNew').disabled=true;tickClock();clockBlocked=true;resetClock();$('new').disabled=true;$('generatePuzzle').disabled=true;setTimeout(()=>{try{let target=Number($('difficulty').value),{g,sol}=generate(target);if(load(g,sol,labelFor(target))){$('homeStatus').textContent='';message('New '+labelFor(target)+' puzzle — '+currentAttempt().kind+'.')}}catch(e){message('Could not generate a puzzle. Please try again.');$('homeStatus').textContent='Could not generate a puzzle. Please try again.'}finally{clockBlocked=false;resetClock();$('new').disabled=false;$('generatePuzzle').disabled=false;$('homeNew').disabled=false;persist(false)}},30)}
$('undo').onclick=()=>{while(history.length){let s=history.pop();if(!different(s))continue;future.push(snapshot());restore(s);message('Last editable move undone. Correct numbers stay locked.');return}render()};
$('redo').onclick=()=>{while(future.length){let s=future.pop();if(!different(s))continue;history.push(snapshot());restore(s);message('Editable move restored.');return}render()};
$('erase').onclick=erase;$('notes').onclick=()=>{pencil=!pencil;if(pencil&&prefs.notation==='hidden'){prefs.notation='manual';syncPrefs()}render()};
$('settings').onclick=()=>{$('menuDialog').close();openDialog('prefs')};$('import').onclick=()=>{$('menuDialog').close();openDialog('importDialog')};
$('load').onclick=()=>{let s=$('puzzleText').value.replace(/[\s|,+-]/g,'');if(!/^[0-9.]{81}$/.test(s)){$('importError').textContent='Enter exactly 81 digits or periods.';return}let g=s.split('').map(x=>x==='.'?0:Number(x)),r=solve(g);if(r.count!==1){$('importError').textContent=r.count?'Multiple solutions. Check the clues.':'No solution. Check the clues.';return}if(!ask('Open this puzzle? Your current progress will be saved in Library.'))return;if(!load(g,r.solution)){ $('importError').textContent='Could not save current puzzle.';return }$('importError').textContent='';$('importDialog').close();message('Puzzle opened — '+currentAttempt().kind+'.')};
$('export').onclick=()=>{$('puzzleText').value=grid.join('');$('puzzleText').select()};$('original').onclick=()=>{$('puzzleText').value=givens.join('');$('puzzleText').select()};
$('check').onclick=()=>{$('menuDialog').close();countStat('checksRequested');persist();let n=grid.filter((d,i)=>d&&d!==solution[i]).length;message(n?`${n} incorrect ${n===1?'entry':'entries'}. Locations not revealed.`:'All placed numbers are correct so far.');complete()};
$('fill').onclick=()=>{if(isComplete())return;const next=grid.map((d,i)=>legal(grid,i)&~proved[i]);if(notes.some((m,i)=>m&&m!==next[i])&&!ask('Replace your existing candidate notes with all legal candidates? You can undo this change.'))return;countStat('fillNotesUses');save();prefs.notation='manual';syncPrefs();notes=next;hint=null;message('Legal candidates copied to editable notes.');render()};
$('restart').onclick=()=>{$('menuDialog').close();if(ask('Restart as practice? An unfinished attempt will be marked abandoned, and its first-attempt status cannot be regained.')){if(load(givens,solution,currentRecord().label,'replay'))message('Practice attempt started.')}};
$('hint').onclick=()=>{countStat('hintsRequested');hint=null;if(grid.some((d,i)=>d&&d!==solution[i])){message('An entry is incorrect. Correct it before asking for a logical deduction.');render();return}if(grid.every(Boolean)){complete();render();return}hint=findHint(grid,proved,Number(prefs.limit));if(hint)countStat('hintsShown');message(hint?hint.name+' — '+hint.text:'No deduction found with the enabled techniques. This does not establish that a forcing chain is necessary.');render()};
$('apply').onclick=()=>{if(!hint)return;countStat('hintsApplied');let h=hint;if(h.placement)countStat('hintPlacements');if(!h.placement)save();else future=[];if(h.placement){let {i,d}=h.placement;grid[i]=d;notes[i]=0;excluded[i]=0;if(prefs.prune)for(let j of peers[i])notes[j]&=~bit(d);selected=i;focus=d}else{for(let {i,mask} of h.elim){proved[i]|=mask;notes[i]&=~mask}if(prefs.notation==='hidden'){prefs.notation='auto';syncPrefs()}}hint=null;message(h.name+' applied.');render();complete(true)};

function libraryText(){return JSON.stringify({version:APP_VERSION,puzzles:sortedLibrary().map(r=>({code:r.code,label:r.label,clues:r.clues,lastPlayed:new Date(lastPlayed(r)).toISOString(),attempts:r.attempts.map(exportAttempt)}))},null,2)}
async function copyLibraryText(value){$('libraryText').value=value;$('libraryText').hidden=false;try{await navigator.clipboard.writeText(value);$('libraryStatus').textContent='Copied.'}catch(e){$('libraryText').select();$('libraryStatus').textContent='Select and copy the text manually.'}}
function buildLibrary(){
 const list=$('libraryList');list.replaceChildren();$('libraryText').hidden=true;$('libraryStatus').textContent='';
 for(const r of sortedLibrary()){
  const item=document.createElement('article');item.className='library-item';const title=document.createElement('strong');title.textContent=r.label+' · '+r.clues+' clues';
  const state=document.createElement('div');state.className='puzzle-state';const anyDone=r.attempts.some(t=>t.status==='completed'),unfinished=r.attempts.find(t=>t.status==='in progress'||t.status==='suspended');const status=document.createElement('span');status.className=anyDone?'puzzle-completed':'puzzle-unfinished';status.textContent=anyDone?'✓ Completed':unfinished?'Unfinished':'Not completed';state.append(status);
  if(anyDone&&unfinished){const active=document.createElement('span');active.textContent=' · '+unfinished.kind+' '+unfinished.status;state.append(active)}
  if(r.code===puzzleCode()){const current=document.createElement('span');current.textContent=' · On board';state.append(current)}
  const info=document.createElement('div');info.className='attempt-list';for(const t of r.attempts){const line=document.createElement('div');line.className='attempt-row'+(t.status==='completed'?' attempt-completed':'');line.textContent=(t.status==='completed'?'✓ ':'')+'#'+t.number+' '+t.kind+' — '+t.status+(t.status==='completed'&&t.completedAt?' ('+t.completedAt.slice(0,10)+')':'');const metrics=document.createElement('div');metrics.className='attempt-metrics';metrics.textContent=performanceSummary(t);line.append(metrics);info.append(line)}
  const buttons=document.createElement('div');buttons.className='dialogactions';
  const copy=document.createElement('button');copy.type='button';copy.textContent='Copy puzzle code';copy.onclick=()=>copyLibraryText(r.code);
  const open=document.createElement('button');open.type='button';const suspended=r.attempts.some(t=>t.status==='suspended'||t.status==='in progress');open.textContent=suspended?'Resume':'Replay';open.onclick=()=>{let g=r.code.split('').map(Number),s=solve(g);if(s.count!==1)return;if(!suspended&&!ask('Start a practice attempt? Your earlier record stays unchanged.'))return;if(load(g,s.solution,r.label,suspended?'open':'replay'))$('libraryDialog').close();else $('libraryStatus').textContent='Could not save your current puzzle.'};
  const replay=document.createElement('button');replay.type='button';replay.textContent='Restart';replay.onclick=()=>{if(!ask('Abandon the unfinished attempt and start practice?'))return;let g=r.code.split('').map(Number),s=solve(g);if(s.count===1&&load(g,s.solution,r.label,'replay'))$('libraryDialog').close();else $('libraryStatus').textContent='Could not save your current puzzle.'};
  buttons.append(copy,open);if(suspended)buttons.append(replay);item.append(title,state,info,buttons);list.append(item);
 }
}
$('library').onclick=()=>{$('menuDialog').close();persist(false);buildLibrary();openDialog('libraryDialog')};
$('copyLibrary').onclick=()=>{persist(false);return copyLibraryText(libraryText())};
$('copyPuzzle').onclick=()=>copyLibraryText(puzzleCode());

$('feedback').onclick=()=>{$('prefs').close();openDialog('feedbackDialog')};
function report(){return 'Sudoku and Friends v'+APP_VERSION+' feedback\n'+$('feedbackText').value.trim()+($('includeState').checked?'\n\nOriginal: '+givens.join('')+'\nCurrent: '+grid.join('')+'\nPreferences: '+JSON.stringify(prefs)+'\nManual notes: '+JSON.stringify(notes.map(digits))+'\nExcluded: '+JSON.stringify(excluded.map(digits))+'\nProved: '+JSON.stringify(proved.map(digits)):'')}
$('copyFeedback').onclick=async()=>{try{await navigator.clipboard.writeText(report());$('feedbackStatus').textContent='Copied. Paste into your ChatGPT conversation.'}catch(e){$('feedbackText').value=report();$('feedbackText').select();$('feedbackStatus').textContent='Select and copy the report manually.'}};
$('shareFeedback').onclick=async()=>{if(!navigator.share){$('copyFeedback').click();return}try{await navigator.share({title:'Sudoku feedback',text:report()});$('feedbackStatus').textContent='Report shared.'}catch(e){if(e.name!=='AbortError')$('feedbackStatus').textContent='Sharing unavailable. Use Copy report.'}};
document.addEventListener('keydown',e=>{if(screen!=='game'||phoneLandscape.matches||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;if(/^[1-9]$/.test(e.key)){e.preventDefault();place(Number(e.key))}else if(['Backspace','Delete'].includes(e.key)){e.preventDefault();erase()}else if(e.key.toLowerCase()==='n')$('notes').click();else if(e.key.startsWith('Arrow')){e.preventDefault();let i=Math.max(0,selected),r=Math.floor(i/9),c=i%9;if(e.key==='ArrowUp')r=Math.max(0,r-1);if(e.key==='ArrowDown')r=Math.min(8,r+1);if(e.key==='ArrowLeft')c=Math.max(0,c-1);if(e.key==='ArrowRight')c=Math.min(8,c+1);choose(r*9+c,false);cells[r*9+c].focus()}});

let availableVersion=null,checkingUpdate=false;
const updateButton=$('updateButton'),updateStatus=$('updateStatus');
function updateText(t){updateStatus.textContent=t}
function versionCompare(a,b){let x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){let d=(x[i]||0)-(y[i]||0);if(d)return Math.sign(d)}return 0}
function updateButtonState(){updateButton.disabled=checkingUpdate;updateButton.textContent=checkingUpdate?'Checking…':availableVersion?'Install version '+availableVersion:'Check for updates'}
async function checkForUpdate(){
 if(checkingUpdate)return;checkingUpdate=true;availableVersion=null;updateButtonState();updateText('Checking the published app for a newer version…');
 let timer;const controller=new AbortController();
 try{timer=setTimeout(()=>controller.abort(),12000);const url=new URL('./index.html',location.href);url.searchParams.set('update-check',Date.now()+'-'+Math.random().toString(36).slice(2));const response=await fetch(url.href,{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('Server returned '+response.status);const html=await response.text();const remote=html.match(/(?:VERSION|LOGIC LAB)\s*\/\s*(\d+(?:\.\d+)+)/i)?.[1];if(!remote)throw Error('Version unavailable');if(versionCompare(remote,APP_VERSION)>0){availableVersion=remote;updateText('Version '+remote+' is available. Tap Install to reload safely.')}else if(versionCompare(remote,APP_VERSION)<0){updateText('The server reports version '+remote+'; you are on '+APP_VERSION+'. Check again later.')}else updateText('You are up to date — version '+APP_VERSION+'.');
 }catch(e){updateText('Could not check for updates. Check your internet connection and try again.')}finally{clearTimeout(timer);checkingUpdate=false;updateButtonState()}
}
function installUpdate(){
 if(!availableVersion||checkingUpdate)return;persist();if(!storageOK){updateText('Your progress could not be saved. Update cancelled to protect your puzzle.');return}
 const target=availableVersion;checkingUpdate=true;updateButton.disabled=true;updateButton.textContent='Installing…';updateText('Progress saved. Reloading version '+target+'…');
 const url=new URL('./',location.href);url.searchParams.set('update',Date.now().toString());url.searchParams.set('target',target);
 location.replace(url.href);
}
updateButton.onclick=()=>availableVersion?installUpdate():checkForUpdate();
for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',()=>{tickClock();resetClock();persist(false)});
document.addEventListener('visibilitychange',()=>{tickClock();resetClock();persist(false)});
window.addEventListener('pagehide',()=>{tickClock();pageInactive=true;resetClock();persist(false)});
window.addEventListener('pageshow',()=>{pageInactive=false;resetClock();persist(false)});
function onOrientationChange(){tickClock();resetClock();persist(false)}
if(phoneLandscape.addEventListener)phoneLandscape.addEventListener('change',onOrientationChange);else phoneLandscape.addListener(onOrientationChange);
setInterval(()=>{if(clockRunning)persist(false);else updateTimer()},1000);
$('difficulty').onchange=()=>persist(false);render();showScreen(screen,true);
const launchURL=new URL(location.href),target=launchURL.searchParams.get('target');
if(launchURL.searchParams.has('update')&&target&&/^\d+(?:\.\d+)+$/.test(target)){
 const success=versionCompare(APP_VERSION,target)>=0;
 const status=success?'Updated to version '+APP_VERSION+'. Your puzzle and settings were retained.':'Still running version '+APP_VERSION+'. The update did not load; try Check for updates again.';
 updateText(status);if(!isComplete())message(status);launchURL.searchParams.delete('update');launchURL.searchParams.delete('target');try{window.history.replaceState(null,'',launchURL.href)}catch(e){}
}
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{reg.update().catch(()=>{})}).catch(()=>{});

})();
