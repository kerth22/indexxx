
let audioCtx = null;
let soundOn = true;

function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function toggleSound() {
  soundOn = !soundOn;
  document.getElementById('soundBtn').textContent = soundOn ? '🔊' : '🔇';
}
function playTone(freq, type='sine', dur=0.12, vol=0.15, delay=0) {
  if (!soundOn) return;
  try {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(0, ctx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + dur + 0.05);
  } catch(e) {}
}
function playKeyClick() { playTone(700, 'triangle', 0.06, 0.08); }
function playCorrect()  { [523,659,784].forEach((f,i) => playTone(f,'sine',0.18,0.15,i*0.1)); }
function playPresent()  { playTone(440,'sine',0.1,0.12); }
function playWrong()    { playTone(180,'sawtooth',0.22,0.12); }
function playReveal()   { [392,523,659,784,1047].forEach((f,i) => playTone(f,'sine',0.2,0.18,i*0.08)); }
function playOpen()     { [261,329,392,523].forEach((f,i) => playTone(f,'triangle',0.18,0.14,i*0.09)); }
function playSuccess()  { [523,659,784,1047,784,1047,1319].forEach((f,i) => playTone(f,'sine',0.25,0.2,i*0.12)); }




let envelopeOpened = false;
function openEnvelope() {
  if (envelopeOpened) return;
  envelopeOpened = true;
  playOpen();
  document.getElementById('envelope').style.animation = 'none';
  document.getElementById('envFlap').classList.add('open');
  setTimeout(() => document.getElementById('letterPaper').classList.add('out'), 400);
  setTimeout(() => {
    const btn = document.getElementById('startBtn');
    btn.style.display = 'inline-block';
  }, 1000);
}
function startGame() { playOpen(); showScreen('gameScreen'); initPuzzle(); }


const PUZZLES = [
  { word:'HEART', hint:'💡 Hint: What I give to you',  maxGuesses:6 },
  { word:'LOVER', hint:'💡 Hint: What you are to me',  maxGuesses:6 },
  { word:'YOURS', hint:'💡 Hint: What I am 💕',         maxGuesses:6 }
];

let currentPuzzleIdx = 0;
let currentGuess = [];
let guesses = [];
let gameOver = false;

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0,0);
}
function showToast(msg, dur=1800) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}
function buildGrid() {
  const p = PUZZLES[currentPuzzleIdx];
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  for (let r=0; r<p.maxGuesses; r++) {
    const row = document.createElement('div');
    row.className='row'; row.id=`row-${r}`;
    for (let c=0; c<p.word.length; c++) {
      const tile = document.createElement('div');
      tile.className='tile'; tile.id=`tile-${r}-${c}`;
      row.appendChild(tile);
    }
    grid.appendChild(row);
  }
  document.getElementById('wordLen').textContent = p.word.length;
  document.getElementById('puzzleNum').textContent = currentPuzzleIdx+1;
  document.getElementById('puzzleTotal').textContent = PUZZLES.length;
  document.getElementById('hintText').textContent = p.hint;
}
function resetKeyboard() {
  document.querySelectorAll('#keyboard .key').forEach(k => {
    const w = k.dataset.key==='ENTER'||k.dataset.key==='BACKSPACE';
    k.className='key'+(w?' wide':'');
  });
}
function initPuzzle() { currentGuess=[]; guesses=[]; gameOver=false; buildGrid(); resetKeyboard(); }

function typeLetter(l) {
  if (gameOver) return;
  if (currentGuess.length >= PUZZLES[currentPuzzleIdx].word.length) return;
  playKeyClick();
  currentGuess.push(l);
  const r=guesses.length, c=currentGuess.length-1;
  const tile=document.getElementById(`tile-${r}-${c}`);
  tile.textContent=l; tile.classList.add('filled');
}
function backspace() {
  if (gameOver||!currentGuess.length) return;
  playKeyClick();
  currentGuess.pop();
  const r=guesses.length, c=currentGuess.length;
  const tile=document.getElementById(`tile-${r}-${c}`);
  tile.textContent=''; tile.classList.remove('filled');
}
function evaluateGuess() {
  if (gameOver) return;
  const p=PUZZLES[currentPuzzleIdx];
  if (currentGuess.length<p.word.length) { shakeRow(guesses.length); showToast('Not enough letters!'); playWrong(); return; }
  const guess=currentGuess.join('');
  const result=calcResult(guess,p.word);
  const r=guesses.length;
  result.forEach((state,i) => {
    setTimeout(() => {
      const tile=document.getElementById(`tile-${r}-${i}`);
      tile.classList.remove('filled'); tile.classList.add('revealed',state);
      if (state==='correct') playCorrect();
      else if (state==='present') playPresent();
    }, i*120);
  });
  setTimeout(() => updateKeyboard(guess,result), p.word.length*120+200);
  guesses.push(guess);
  const won=guess===p.word;
  setTimeout(() => {
    if (won) {
      gameOver=true; showToast('✨ Nice!',1200); playReveal();
      setTimeout(() => { currentPuzzleIdx++; currentPuzzleIdx>=PUZZLES.length?showRevealScreen():initPuzzle(); }, 1500);
    } else if (guesses.length>=p.maxGuesses) {
      gameOver=true; showToast(`The word was ${p.word}`,2500); playWrong();
      setTimeout(() => { currentPuzzleIdx++; currentPuzzleIdx>=PUZZLES.length?showRevealScreen():initPuzzle(); }, 2800);
    }
  }, p.word.length*120+400);
  currentGuess=[];
}
function calcResult(guess,word) {
  const result=Array(word.length).fill('absent');
  const wa=word.split(''),ga=guess.split(''),used=Array(word.length).fill(false);
  ga.forEach((l,i)=>{ if(l===wa[i]){result[i]='correct';used[i]=true;} });
  ga.forEach((l,i)=>{ if(result[i]==='correct') return; const j=wa.findIndex((wl,wi)=>wl===l&&!used[wi]); if(j!==-1){result[i]='present';used[j]=true;} });
  return result;
}
function updateKeyboard(guess,result) {
  const pr={correct:3,present:2,absent:1};
  guess.split('').forEach((l,i)=>{
    const key=document.querySelector(`#keyboard .key[data-key="${l}"]`);
    if(!key) return;
    const cur=key.className.includes('correct')?'correct':key.className.includes('present')?'present':key.className.includes('absent')?'absent':'';
    if(!cur||pr[result[i]]>(pr[cur]||0)){
      const w=key.dataset.key==='ENTER'||key.dataset.key==='BACKSPACE';
      key.className='key'+(w?' wide':'')+' '+result[i];
    }
  });
}
function shakeRow(r) {
  document.getElementById(`row-${r}`)?.querySelectorAll('.tile').forEach(t=>{
    t.classList.add('shake');
    t.addEventListener('animationend',()=>t.classList.remove('shake'),{once:true});
  });
}

document.getElementById('keyboard').addEventListener('click', e=>{
  const key=e.target.closest('.key'); if(!key) return;
  const k=key.dataset.key;
  if(k==='ENTER') evaluateGuess(); else if(k==='BACKSPACE') backspace(); else typeLetter(k);
});
document.addEventListener('keydown', e=>{
  const active=document.querySelector('.screen.active')?.id;
  if(active==='gameScreen'){
    if(e.key==='Enter') evaluateGuess();
    else if(e.key==='Backspace') backspace();
    else if(/^[a-zA-Z]$/.test(e.key)) typeLetter(e.key.toUpperCase());
  } else if(active==='proposalScreen'){
    if(e.key==='Enter') submitProposal();
    else if(e.key==='Backspace') proposalBackspace();
    else if(/^[a-zA-Z]$/.test(e.key)) proposalType(e.key.toUpperCase());
  }
});


function showRevealScreen() {
  showScreen('revealScreen');
  const mg=document.getElementById('messageGrid'); mg.innerHTML='';
  const lines=[['W','I','L','L'],['Y','O','U'],['B','E'],['M','Y'],['V','A','L','E','N','T','I','N','E','?']];
  let delay=200;
  lines.forEach(line=>{
    const row=document.createElement('div'); row.className='message-row';
    line.forEach(letter=>{
      const tile=document.createElement('div'); tile.className='msg-tile'; tile.textContent=letter;
      row.appendChild(tile);
      setTimeout(()=>{ tile.classList.add('show'); playTone(350+Math.random()*350,'sine',0.1,0.1); }, delay);
      delay+=80;
    });
    mg.appendChild(row);
  });
}


let proposalGuess=[];
const ANSWER='YES';
let wrongAttempts=0;

function showProposal() { proposalGuess=[]; buildAnsTiles(); showScreen('proposalScreen'); }
function buildAnsTiles() {
  const c=document.getElementById('ansTiles'); c.innerHTML='';
  for(let i=0;i<ANSWER.length;i++){
    const t=document.createElement('div'); t.className='ans-tile'; t.id=`ans-${i}`; c.appendChild(t);
  }
}
function proposalType(l) {
  if(proposalGuess.length>=ANSWER.length) return;
  playKeyClick(); proposalGuess.push(l);
  const i=proposalGuess.length-1;
  const t=document.getElementById(`ans-${i}`); t.textContent=l; t.classList.add('filled');
}
function proposalBackspace() {
  if(!proposalGuess.length) return;
  playKeyClick(); proposalGuess.pop();
  const i=proposalGuess.length;
  const t=document.getElementById(`ans-${i}`); t.textContent=''; t.classList.remove('filled');
}
function submitProposal() {
  if(proposalGuess.length<ANSWER.length){ showToast('Type your answer!'); return; }
  if(proposalGuess.join('')===ANSWER){ showSuccess(); return; }
  wrongAttempts++; playWrong();
  for(let i=0;i<ANSWER.length;i++){
    const t=document.getElementById(`ans-${i}`); t.classList.add('wrong');
    setTimeout(()=>t.classList.remove('wrong'),600);
  }
  const hints=['Hint: Already there hehe 💕',"Hint: It's only 3 letters... 😏",'Hint: Y-E-S spells something special 😘','Hint: The answer is YES!! 🥹💕'];
  const hint=document.getElementById('proposalHint');
  hint.textContent=hints[Math.min(wrongAttempts-1,hints.length-1)];
  hint.classList.add('show');
  showToast('Only one right answer! 💕');
  setTimeout(()=>{
    proposalGuess=[];
    for(let i=0;i<ANSWER.length;i++){
      const t=document.getElementById(`ans-${i}`); t.textContent=''; t.classList.remove('filled','wrong');
    }
  },700);
}
document.getElementById('proposalKeyboard').addEventListener('click', e=>{
  const key=e.target.closest('.key'); if(!key) return;
  const k=key.dataset.key;
  if(k==='ENTER') submitProposal(); else if(k==='BACKSPACE') proposalBackspace(); else proposalType(k);
});


function showSuccess() {
  showScreen('successScreen'); playSuccess();
  const c=document.getElementById('successWord'); c.innerHTML='';
  'YES'.split('').forEach((l,i)=>{
    const t=document.createElement('span'); t.className='confetti-tile'; t.textContent=l;
    t.style.animationDelay=(i*0.15)+'s'; c.appendChild(t);
  });
}


function showLetter() {
  playOpen();
  showScreen('letterScreen');

  setTimeout(() => {
    for(let i = 0; i < 8; i++) {
      setTimeout(() => {
        const petal = document.createElement('div');
        petal.className = 'rose-petal';
        petal.textContent = '🌹';
        petal.style.left = Math.random() * 100 + '%';
        petal.style.animationDelay = Math.random() * 2 + 's';
        petal.style.animationDuration = (3 + Math.random() * 2) + 's';
        document.getElementById('letterScreen').appendChild(petal);
        

        setTimeout(() => petal.remove(), 6000);
      }, i * 300);
    }
  }, 500);
}

function resetGame() {
  currentPuzzleIdx=0; wrongAttempts=0; envelopeOpened=false;
  document.getElementById('proposalHint').classList.remove('show');
  document.getElementById('envFlap').classList.remove('open');
  document.getElementById('letterPaper').classList.remove('out');
  document.getElementById('envelope').style.animation='';
  document.getElementById('startBtn').style.display='none';
  showScreen('introScreen');
}