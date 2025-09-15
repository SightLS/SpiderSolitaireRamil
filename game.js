(() => {
  const COLS = 10;
  const CARD_W = 90;
  const CARD_H = 120;
  const FACE_GAP = 26; // gap between stacked cards in a column
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

  const CARD_IMAGE_BASE_PATH = 'card_images';
  const RANK_IMAGE_NAMES = ['ace','2','3','4','5','6','7','8','9','10','jack','queen','king'];
  const SUIT_IMAGE_INFO = {};
  SUIT_IMAGE_INFO[SUITS[0]] = { folder: 'Spades', slug: 'spades' };
  SUIT_IMAGE_INFO[SUITS[1]] = { folder: 'Hearts', slug: 'hearts' };
  SUIT_IMAGE_INFO[SUITS[2]] = { folder: 'Clubs', slug: 'clubs' };
  SUIT_IMAGE_INFO[SUITS[3]] = { folder: 'Diamonds', slug: 'diamonds' };

  const el = {
    columns: document.getElementById('columns'),
    stock: document.getElementById('stock'),
    moves: document.getElementById('moves'),
    time: document.getElementById('time'),
    completed: document.getElementById('completed'),
    deal: document.getElementById('deal'),
    newGame: document.getElementById('newGame'),
    difficulty: document.getElementById('difficulty'),
    completedPiles: document.getElementById('completedPiles'),
  };

  let state = {
    columns: [], // array of arrays (stacks bottom->top)
    stock: [],
    moves: 0,
    startedAt: 0,
    timerId: null,
    completed: 0,
    dragging: null, // {cards, fromCol, fromIndex, offsetX, offsetY, ghost}
    difficulty: 1, // 1,2,4 suits
  };

  function randInt(n){ return Math.floor(Math.random()*n); }
  function shuffle(arr){ for(let i=arr.length-1;i>0;i--){ const j=randInt(i+1); [arr[i],arr[j]]=[arr[j],arr[i]]; } return arr; }

  function makeDeck(difficulty){
    // Spider uses 104 cards = 8 decks of one suit per 1-suit mode
    // For 2 suits: 4 decks of two suits; For 4 suits: 2 decks of each suit
    let suitsPool = [];
    if (difficulty === 1) suitsPool = ['♠'];
    else if (difficulty === 2) suitsPool = ['♠','♥'];
    else suitsPool = ['♠','♥','♦','♣'];

    const perSuitDecks = ({1:8, 2:4, 4:2})[difficulty];
    const deck = [];
    for (const suit of suitsPool){
      for (let d=0; d<perSuitDecks; d++){
        for (let r=0; r<13; r++){
          deck.push({ id: `${suit}${r}-${d}` , suit, rank: r, faceUp: false });
        }
      }
    }
    return shuffle(deck);
  }

  function newGame(){
    state.difficulty = parseInt(el.difficulty.value,10) || 1;
    state.columns = Array.from({length: COLS}, () => []);
    state.stock = makeDeck(state.difficulty);
    state.moves = 0;
    state.completed = 0;
    state.startedAt = Date.now();
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(updateTimer, 1000);

    // Deal initial 54 cards: 6 to first 4 cols, 5 to rest; top cards face up
    for (let c=0; c<COLS; c++){
      const count = (c < 4) ? 6 : 5;
      for (let i=0; i<count; i++){
        const card = state.stock.pop();
        state.columns[c].push(card);
      }
      // flip top
      if (state.columns[c].length) state.columns[c][state.columns[c].length-1].faceUp = true;
    }
    renderAll();
  }

  function updateTimer(){
    const secs = Math.floor((Date.now()-state.startedAt)/1000);
    const mm = String(Math.floor(secs/60)).padStart(2,'0');
    const ss = String(secs%60).padStart(2,'0');
    el.time.textContent = `${mm}:${ss}`;
  }

  function cardLabel(card){
    return `${RANKS[card.rank]}${card.suit}`;
  }

  function canMoveStack(stack){
    // stack must be descending by one and same suit
    for (let i=0; i<stack.length-1; i++){
      const a = stack[i], b = stack[i+1];
      if (a.suit !== b.suit) return false;
      if (a.rank !== b.rank+1) return false;
    }
    return true;
  }

  function canPlaceOn(card, target){
    if (!target) return true; // empty column
    return target.rank === card.rank + 1; // any suit is fine for placement
  }

  function topFaceUpSequence(col){
    const stack = state.columns[col];
    let i = stack.length - 1;
    while (i>0 && stack[i-1].faceUp && stack[i-1].rank === stack[i].rank+1 && stack[i-1].suit === stack[i].suit) i--;
    return stack.slice(i);
  }

  function tryComplete(col){
    // if top 13 cards form K..A same suit, remove them
    const stack = state.columns[col];
    if (stack.length < 13) return;
    // find longest same-suit descending at top
    let i = stack.length - 1;
    while (i>0 && stack[i-1].faceUp && stack[i-1].rank === stack[i].rank+1 && stack[i-1].suit === stack[i].suit) i--;
    const run = stack.slice(i);
    if (run.length === 13 && run[0].rank === 12) { // starts with K
      // remove
      state.columns[col] = stack.slice(0, i);
      state.completed++;
      bumpMoves();
      renderCompleted();
      // flip new top if exists
      const top = state.columns[col][state.columns[col].length-1];
      if (top && !top.faceUp) top.faceUp = true;
    }
  }

  function bumpMoves(){
    state.moves++;
    el.moves.textContent = String(state.moves);
  }

  function dealRow(){
    // cannot deal if any empty column
    if (state.columns.some(c => c.length === 0)){
      flashStock('Нельзя раздать при пустом столбце');
      return;
    }
    // need 10 cards in stock
    if (state.stock.length < COLS){
      flashStock('Колода пуста');
      return;
    }
    for (let c=0; c<COLS; c++){
      const card = state.stock.pop();
      card.faceUp = true;
      state.columns[c].push(card);
    }
    bumpMoves();
    renderColumns();
    checkWin();
  }

  function flashStock(msg){
    el.stock.textContent = msg;
    setTimeout(() => { el.stock.textContent = ''; }, 900);
  }

  function checkWin(){
    if (state.completed === 8){
      setTimeout(() => alert(`Победа! Ходы: ${state.moves}, Время: ${el.time.textContent}`), 10);
    }
  }

  // Rendering
  function renderAll(){
    el.moves.textContent = String(state.moves);
    renderColumns();
    renderCompleted();
    renderStock();
  }

  function renderStock(){
    el.stock.textContent = state.stock.length ? `${state.stock.length}` : '';
  }

  function renderCompleted(){
    el.completed.textContent = String(state.completed);
    el.completedPiles.innerHTML = '';
    for (let i=0;i<state.completed;i++){
      const b = document.createElement('div');
      b.className = 'badge';
      b.textContent = 'K..A';
      el.completedPiles.appendChild(b);
    }
  }

  function ensureColumns(){
    if (el.columns.children.length !== COLS){
      el.columns.innerHTML = '';
      for (let i=0;i<COLS;i++){
        const col = document.createElement('div');
        col.className = 'col';
        col.dataset.col = String(i);
        el.columns.appendChild(col);
      }
    }
  }

  function renderColumns(){
    ensureColumns();
    for (let c=0; c<COLS; c++){
      const colEl = el.columns.children[c];
      // clear current cards
      colEl.querySelectorAll('.card').forEach(n => n.remove());

      const stack = state.columns[c];
      let y = 6; // top padding
      for (let i=0; i<stack.length; i++){
        const card = stack[i];
        const node = renderCard(card);
        node.style.left = '6px';
        node.style.top = `${y}px`;
        node.dataset.col = String(c);
        node.dataset.index = String(i);
        colEl.appendChild(node);
        y += card.faceUp ? FACE_GAP : 16;
      }
    }
  }

  function renderCard(card){
    const node = document.createElement('div');
    node.className = 'card ' + (card.faceUp ? 'faceup' : 'facedown');
    node.style.width = CARD_W+'px';
    node.style.height = CARD_H+'px';
    const img = document.createElement('img');
    img.draggable = false;
    img.alt = card.faceUp ? cardLabel(card) : 'Card back';
    if (card.faceUp){
      const faceSrc = cardFaceSrc(card);
      img.src = faceSrc || dataUri(svgFace(card));
      node.appendChild(img);
      node.addEventListener('pointerdown', onPointerDown);
    } else {
      img.src = dataUri(svgBack());
      node.appendChild(img);
      node.addEventListener('click', onFaceDownClick);
    }
    return node;
  }

  function cardFaceSrc(card){
    const info = SUIT_IMAGE_INFO[card.suit];
    const rankName = RANK_IMAGE_NAMES[card.rank];
    if (!info || !rankName) return null;
    return `${CARD_IMAGE_BASE_PATH}/${info.folder}/${rankName}_${info.slug}.png`;
  }

  // --- SVG generation ---
  function suitColor(s){ return (s==='♥'||s==='♦') ? '#c0392b' : '#222'; }
  function dataUri(svg){
    // encode minimal set to keep file small and safe
    const enc = encodeURIComponent(svg)
      .replace(/'/g, '%27')
      .replace(/\(/g, '%28')
      .replace(/\)/g, '%29');
    return 'data:image/svg+xml;utf8,' + enc;
  }
  function svgFace(card){
    const W = 300, H = 400, R = 20;
    const label = RANKS[card.rank];
    const color = suitColor(card.suit);
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>
  <defs>
    <linearGradient id='g' x1='0' x2='0' y1='0' y2='1'>
      <stop offset='0%' stop-color='#ffffff'/>
      <stop offset='100%' stop-color='#f2f4f8'/>
    </linearGradient>
    <filter id='soft' x='-10%' y='-10%' width='120%' height='120%'>
      <feDropShadow dx='0' dy='2' stdDeviation='2' flood-color='rgba(0,0,0,0.25)'/>
    </filter>
  </defs>
  <rect x='1' y='1' rx='${R}' ry='${R}' width='${W-2}' height='${H-2}' fill='url(#g)' stroke='#dfe5ee' stroke-width='2'/>
  <text x='18' y='40' font-family='Segoe UI, Roboto, Arial' font-size='34' font-weight='700' fill='${color}'>${label}</text>
  <text x='${W-28}' y='${H-16}' text-anchor='end' font-family='Segoe UI, Roboto, Arial' font-size='34' font-weight='700' fill='${color}'>${label}</text>
  <text x='${W/2}' y='${H/2+18}' text-anchor='middle' font-family='Segoe UI Symbol, Noto Color Emoji, Arial' font-size='150' fill='${color}'>${card.suit}</text>
</svg>`;
  }
  function svgBack(){
    const W = 300, H = 400, R = 20;
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>
  <defs>
    <pattern id='p' width='12' height='12' patternUnits='userSpaceOnUse'>
      <rect width='12' height='12' fill='#172a45'/>
      <circle cx='6' cy='6' r='2' fill='#2a436a'/>
      <rect x='0' y='0' width='12' height='12' fill='none' stroke='#0f1b2d' stroke-width='0.5'/>
    </pattern>
  </defs>
  <rect x='1' y='1' rx='${R}' ry='${R}' width='${W-2}' height='${H-2}' fill='url(#p)' stroke='#0f1b2d' stroke-width='2'/>
</svg>`;
  }

  function onFaceDownClick(e){
    const cardEl = e.currentTarget;
    const col = parseInt(cardEl.parentElement.dataset.col,10);
    const idx = state.columns[col].length - 1;
    // only top facedown can flip
    if (idx >= 0 && !state.columns[col][idx].faceUp){
      state.columns[col][idx].faceUp = true;
      bumpMoves();
      renderColumns();
    }
  }

  function onPointerDown(e){
    const cardEl = e.currentTarget;
    const col = parseInt(cardEl.dataset.col,10);
    const idx = parseInt(cardEl.dataset.index,10);
    const stack = state.columns[col];
    const pick = stack.slice(idx);
    if (!pick.length) return;
    if (!canMoveStack(pick)) return; // only same-suit descending can be moved together

    // Prepare drag
    const rect = cardEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const offsetX = startX - rect.left;
    const offsetY = startY - rect.top;

    const ghost = document.createElement('div');
    ghost.className = 'dragging';
    ghost.style.position = 'fixed';
    ghost.style.left = (startX - offsetX) + 'px';
    ghost.style.top = (startY - offsetY) + 'px';
    ghost.style.width = CARD_W + 'px';
    ghost.style.height = (CARD_H + FACE_GAP*(pick.length-1)) + 'px';
    ghost.style.pointerEvents = 'none';

    // clone visible stack for ghost
    for (let i=0; i<pick.length; i++){
      const c = pick[i];
      const n = renderCard(c);
      n.style.position = 'absolute';
      n.style.left = '0px';
      n.style.top = (i*FACE_GAP) + 'px';
      ghost.appendChild(n);
    }
    document.body.appendChild(ghost);

    state.dragging = { cards: pick, fromCol: col, fromIndex: idx, offsetX, offsetY, ghost };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }

  function onPointerMove(e){
    const d = state.dragging; if (!d) return;
    const x = e.clientX - d.offsetX;
    const y = e.clientY - d.offsetY;
    d.ghost.style.left = x+'px';
    d.ghost.style.top = y+'px';
  }

  function hitTestColumn(x,y){
    // find which column under pointer by DOM hit test
    const elAt = document.elementFromPoint(x,y);
    if (!elAt) return null;
    const colEl = elAt.closest('.col');
    if (!colEl) return null;
    return parseInt(colEl.dataset.col,10);
  }

  function onPointerUp(e){
    const d = state.dragging; if (!d) return;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);

    d.ghost.remove();
    state.dragging = null;

    const toCol = hitTestColumn(e.clientX, e.clientY);
    if (toCol == null){ renderColumns(); return; }

    // validate drop
    const fromCol = d.fromCol;
    if (fromCol === toCol){ renderColumns(); return; }

    const destStack = state.columns[toCol];
    const target = destStack[destStack.length-1];
    const movingTop = d.cards[0];
    if (!canPlaceOn(movingTop, target)) { renderColumns(); return; }

    // perform move
    const src = state.columns[fromCol];
    const moved = src.splice(d.fromIndex);
    for (const c of moved) destStack.push(c);
    // flip new top on source if needed
    const top = src[src.length-1];
    if (top && !top.faceUp) top.faceUp = true;

    bumpMoves();
    renderColumns();
    tryComplete(toCol);
    tryComplete(fromCol);
    checkWin();
  }

  // Events
  el.deal.addEventListener('click', dealRow);
  el.newGame.addEventListener('click', () => { newGame(); });
  el.difficulty.addEventListener('change', () => { newGame(); });

  // Init
  newGame();
})();
