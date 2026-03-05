const qs = (sel, parent = document) => parent.querySelector(sel);
const qsa = (sel, parent = document) => Array.from(parent.querySelectorAll(sel));

const menuButtons = qsa('.menu-btn');
const panels = qsa('.panel');

menuButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    menuButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    panels.forEach((panel) => panel.classList.remove('active'));
    const target = qs(`#${btn.dataset.target}`);
    if (target) target.classList.add('active');
  });
});

const gameArea = qs('#game-area');
const gameTitle = qs('#game-title');
const gameDesc = qs('#game-desc');
const difficultySelect = qs('#difficulty');

const games = {
  tictactoe: {
    title: 'Крестики-нолики',
    desc: 'Собери линию из трёх, пока бот не опередил тебя.',
    init: initTicTacToe,
  },
  connect4: {
    title: 'Четыре в ряд',
    desc: 'Выстрой четыре фишки в линию.',
    init: initConnect4,
  },
  battleship: {
    title: 'Морской бой',
    desc: 'Найди все корабли бота.',
    init: initBattleship,
  },
  hangman: {
    title: 'Висельница',
    desc: 'Угадай слово по буквам.',
    init: initHangman,
  },
  billiard: {
    title: 'Бильярд',
    desc: 'Попади шаром в лузу точным ударом.',
    init: initBilliard,
  },
};

qsa('.puzzle-card').forEach((card) => {
  card.addEventListener('click', () => {
    const key = card.dataset.game;
    const game = games[key];
    if (!game) return;
    gameTitle.textContent = game.title;
    gameDesc.textContent = game.desc;
    gameArea.innerHTML = '';
    game.init(gameArea);
  });
});

async function loadMedia(type, container, player) {
  try {
    const resp = await fetch(`/api/media?type=${type}`);
    const data = await resp.json();
    container.innerHTML = '';
    if (!data.files || data.files.length === 0) {
      container.innerHTML =
        '<p class="status">Пока нет файлов. Добавь их в папку media.</p>';
      return;
    }
    data.files.forEach((file) => {
      const card = document.createElement('div');
      card.className = 'media-card';
      card.textContent = file.split('/').pop();
      card.addEventListener('click', () => {
        player.src = file;
        player.play();
      });
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML =
      '<p class="status">Не удалось загрузить медиа-файлы.</p>';
  }
}

loadMedia('music', qs('#music-list'), qs('#music-player'));
loadMedia('videos', qs('#video-list'), qs('#video-player'));

let photoIndex = 0;
let photoFiles = [];
const photoImg = qs('#photo-image');

async function loadPhotos() {
  const resp = await fetch('/api/media?type=photos');
  const data = await resp.json();
  photoFiles = data.files || [];
  if (photoFiles.length === 0) {
    photoImg.alt = 'Пока нет фото.';
    photoImg.removeAttribute('src');
    return;
  }
  showPhoto(0);
}

function showPhoto(index) {
  if (!photoFiles.length) return;
  photoIndex = (index + photoFiles.length) % photoFiles.length;
  photoImg.style.opacity = '0';
  setTimeout(() => {
    photoImg.src = photoFiles[photoIndex];
    photoImg.style.opacity = '1';
  }, 150);
}

qs('#photo-prev').addEventListener('click', () => showPhoto(photoIndex - 1));
qs('#photo-next').addEventListener('click', () => showPhoto(photoIndex + 1));

let touchStartX = 0;
qs('#photo-slider').addEventListener('touchstart', (e) => {
  touchStartX = e.touches[0].clientX;
});
qs('#photo-slider').addEventListener('touchend', (e) => {
  const delta = e.changedTouches[0].clientX - touchStartX;
  if (Math.abs(delta) > 40) {
    showPhoto(photoIndex + (delta < 0 ? 1 : -1));
  }
});

loadPhotos();

const chatMessages = qs('#chat-messages');
const chatText = qs('#chat-text');
const chatSend = qs('#chat-send');
const chatHistory = [];

const badWords = [
  /\bхуй\b/i,
  /\bпизд/i,
  /\bбля\b/i,
  /\bеб[а-я]*\b/i,
  /\bсука\b/i,
  /\bмудак\b/i,
  /\bмат\b/i,
  /\bидиот\b/i,
  /\bшлюх\b/i,
  /\bfuck\b/i,
  /\bshit\b/i,
  /\bbitch\b/i,
  /\bass\b/i,
  /\bidiot\b/i,
];

function appendMessage(text, who) {
  const msg = document.createElement('div');
  msg.className = `message ${who}`;
  msg.textContent = text;
  chatMessages.appendChild(msg);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendMessage() {
  const text = chatText.value.trim();
  if (!text) return;
  chatText.value = '';
  appendMessage(text, 'user');
  chatHistory.push({ role: 'user', content: text });

  if (badWords.some((re) => re.test(text))) {
    appendMessage(
      'Давай без грубых слов. Попробуй переформулировать, я внимательно слушаю.',
      'bot'
    );
    return;
  }

  appendMessage('Я думаю над ответом...', 'bot');

  try {
    const resp = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: chatHistory }),
    });
    const data = await resp.json();
    chatMessages.lastChild.remove();
    appendMessage(data.reply || 'Мне хочется тебя поддержать. Расскажи подробнее.', 'bot');
    chatHistory.push({ role: 'assistant', content: data.reply });
  } catch (err) {
    chatMessages.lastChild.remove();
    appendMessage('Сервис временно недоступен. Попробуй чуть позже.', 'bot');
  }
}

chatSend.addEventListener('click', sendMessage);
chatText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

appendMessage(
  'Привет! Я здесь, чтобы выслушать тебя. О чём ты хочешь поговорить?',
  'bot'
);

function initTicTacToe(container) {
  const board = Array(9).fill(null);
  let current = 'X';
  let active = true;

  const boardEl = document.createElement('div');
  boardEl.className = 'board';
  boardEl.style.gridTemplateColumns = 'repeat(3, 1fr)';

  const status = document.createElement('div');
  status.className = 'status';
  status.textContent = 'Твой ход.';

  function checkWinner(b) {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const [a, b1, c] of lines) {
      if (b[a] && b[a] === b[b1] && b[a] === b[c]) return b[a];
    }
    if (b.every(Boolean)) return 'draw';
    return null;
  }

  function render() {
    boardEl.innerHTML = '';
    board.forEach((cell, idx) => {
      const div = document.createElement('div');
      div.className = 'cell';
      div.textContent = cell || '';
      div.addEventListener('click', () => {
        if (!active || board[idx]) return;
        board[idx] = 'X';
        const res = checkWinner(board);
        if (res) {
          endGame(res);
        } else {
          botMove();
        }
        render();
      });
      boardEl.appendChild(div);
    });
  }

  function endGame(res) {
    active = false;
    if (res === 'draw') status.textContent = 'Ничья. Ещё раз?';
    else if (res === 'X') status.textContent = 'Ты победил!';
    else status.textContent = 'Бот победил.';
  }

  function botMove() {
    current = 'O';
    const level = difficultySelect.value;
    let move = null;
    if (level === 'easy') {
      move = randomMove(board);
    } else if (level === 'medium') {
      move = winBlockMove(board, 'O') ?? winBlockMove(board, 'X') ?? randomMove(board);
    } else {
      move = bestMoveMinimax(board, 'O');
    }
    if (move !== null && board[move] === null) board[move] = 'O';
    const res = checkWinner(board);
    if (res) endGame(res);
    else status.textContent = 'Твой ход.';
  }

  render();
  container.append(boardEl, status);
}

function randomMove(board) {
  const empty = board.map((v, i) => (v ? null : i)).filter((v) => v !== null);
  if (!empty.length) return null;
  return empty[Math.floor(Math.random() * empty.length)];
}

function winBlockMove(board, player) {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const line of lines) {
    const vals = line.map((i) => board[i]);
    if (vals.filter((v) => v === player).length === 2 && vals.includes(null)) {
      return line[vals.indexOf(null)];
    }
  }
  return null;
}

function bestMoveMinimax(board, bot) {
  let bestScore = -Infinity;
  let move = null;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) {
      board[i] = bot;
      const score = minimax(board, 0, false, bot);
      board[i] = null;
      if (score > bestScore) {
        bestScore = score;
        move = i;
      }
    }
  }
  return move;
}

function minimax(board, depth, isMax, bot) {
  const result = (function check() {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const [a, b, c] of lines) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
    }
    if (board.every(Boolean)) return 'draw';
    return null;
  })();

  if (result) {
    if (result === 'draw') return 0;
    return result === bot ? 10 - depth : depth - 10;
  }

  const player = bot === 'O' ? 'X' : 'O';
  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < board.length; i++) {
      if (!board[i]) {
        board[i] = bot;
        best = Math.max(best, minimax(board, depth + 1, false, bot));
        board[i] = null;
      }
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < board.length; i++) {
    if (!board[i]) {
      board[i] = player;
      best = Math.min(best, minimax(board, depth + 1, true, bot));
      board[i] = null;
    }
  }
  return best;
}

function initConnect4(container) {
  const rows = 6;
  const cols = 7;
  const board = Array.from({ length: rows }, () => Array(cols).fill(null));
  let active = true;
  const status = document.createElement('div');
  status.className = 'status';
  status.textContent = 'Твой ход.';

  const boardEl = document.createElement('div');
  boardEl.className = 'board board-7x6';
  boardEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

  function drop(col, player) {
    for (let r = rows - 1; r >= 0; r--) {
      if (!board[r][col]) {
        board[r][col] = player;
        return true;
      }
    }
    return false;
  }

  function checkWin(player) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (
          c + 3 < cols &&
          board[r][c] === player &&
          board[r][c + 1] === player &&
          board[r][c + 2] === player &&
          board[r][c + 3] === player
        )
          return true;
        if (
          r + 3 < rows &&
          board[r][c] === player &&
          board[r + 1][c] === player &&
          board[r + 2][c] === player &&
          board[r + 3][c] === player
        )
          return true;
        if (
          r + 3 < rows &&
          c + 3 < cols &&
          board[r][c] === player &&
          board[r + 1][c + 1] === player &&
          board[r + 2][c + 2] === player &&
          board[r + 3][c + 3] === player
        )
          return true;
        if (
          r - 3 >= 0 &&
          c + 3 < cols &&
          board[r][c] === player &&
          board[r - 1][c + 1] === player &&
          board[r - 2][c + 2] === player &&
          board[r - 3][c + 3] === player
        )
          return true;
      }
    }
    return false;
  }

  function isDraw() {
    return board[0].every(Boolean);
  }

  function render() {
    boardEl.innerHTML = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const div = document.createElement('div');
        div.className = 'cell';
        div.style.background = board[r][c]
          ? board[r][c] === 'R'
            ? 'linear-gradient(135deg, #ff7a59, #ffb27b)'
            : 'linear-gradient(135deg, #3ea7a0, #6dd5c7)'
          : 'rgba(255,255,255,0.9)';
        div.dataset.col = c;
        div.addEventListener('click', () => {
          if (!active) return;
          if (drop(c, 'R')) {
            if (checkWin('R')) {
              status.textContent = 'Ты победил!';
              active = false;
            } else if (isDraw()) {
              status.textContent = 'Ничья.';
              active = false;
            } else {
              botMove();
            }
            render();
          }
        });
        boardEl.appendChild(div);
      }
    }
  }

  function botMove() {
    const level = difficultySelect.value;
    let col = null;
    if (level === 'easy') {
      col = randomValidColumn();
    } else if (level === 'medium') {
      col = winBlockColumn('Y') ?? winBlockColumn('R') ?? randomValidColumn();
    } else {
      col = bestColumnMinimax(4);
    }
    if (col !== null) {
      drop(col, 'Y');
      if (checkWin('Y')) {
        status.textContent = 'Бот победил.';
        active = false;
      } else if (isDraw()) {
        status.textContent = 'Ничья.';
        active = false;
      } else {
        status.textContent = 'Твой ход.';
      }
    }
  }

  function randomValidColumn() {
    const valid = [];
    for (let c = 0; c < cols; c++) {
      if (!board[0][c]) valid.push(c);
    }
    if (!valid.length) return null;
    return valid[Math.floor(Math.random() * valid.length)];
  }

  function winBlockColumn(player) {
    for (let c = 0; c < cols; c++) {
      const tempRow = findRow(c);
      if (tempRow === -1) continue;
      board[tempRow][c] = player;
      const win = checkWin(player);
      board[tempRow][c] = null;
      if (win) return c;
    }
    return null;
  }

  function findRow(col) {
    for (let r = rows - 1; r >= 0; r--) {
      if (!board[r][col]) return r;
    }
    return -1;
  }

  function bestColumnMinimax(depth) {
    let bestScore = -Infinity;
    let bestCol = null;
    for (let c = 0; c < cols; c++) {
      const r = findRow(c);
      if (r === -1) continue;
      board[r][c] = 'Y';
      const score = minimaxConnect(depth - 1, false);
      board[r][c] = null;
      if (score > bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }
    return bestCol ?? randomValidColumn();
  }

  function minimaxConnect(depth, isMax) {
    if (checkWin('Y')) return 100 + depth;
    if (checkWin('R')) return -100 - depth;
    if (depth === 0 || isDraw()) return evaluateBoard();

    if (isMax) {
      let best = -Infinity;
      for (let c = 0; c < cols; c++) {
        const r = findRow(c);
        if (r === -1) continue;
        board[r][c] = 'Y';
        best = Math.max(best, minimaxConnect(depth - 1, false));
        board[r][c] = null;
      }
      return best;
    }

    let best = Infinity;
    for (let c = 0; c < cols; c++) {
      const r = findRow(c);
      if (r === -1) continue;
      board[r][c] = 'R';
      best = Math.min(best, minimaxConnect(depth - 1, true));
      board[r][c] = null;
    }
    return best;
  }

  function evaluateBoard() {
    let score = 0;
    const center = Math.floor(cols / 2);
    for (let r = 0; r < rows; r++) {
      if (board[r][center] === 'Y') score += 3;
      if (board[r][center] === 'R') score -= 3;
    }
    return score;
  }

  render();
  container.append(boardEl, status);
}

function initBattleship(container) {
  const size = 6;
  const ships = [3, 2, 2];
  const playerBoard = Array.from({ length: size }, () => Array(size).fill(null));
  let botBoard = null;
  const playerShots = Array.from({ length: size }, () => Array(size).fill(null));
  const botShots = Array.from({ length: size }, () => Array(size).fill(null));
  let active = false;
  let placing = true;
  let currentShipIndex = 0;
  let horizontal = true;

  const wrap = document.createElement('div');
  wrap.className = 'battleship-wrap';

  const status = document.createElement('div');
  status.className = 'status';
  status.textContent =
    'Расставь свои корабли. Клик — поставить, кнопка ниже меняет направление.';

  const rotateBtn = document.createElement('button');
  rotateBtn.textContent = 'Повернуть корабль';

  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.append(rotateBtn);

  const playerBlock = document.createElement('div');
  const botBlock = document.createElement('div');
  const playerLabel = document.createElement('div');
  const botLabel = document.createElement('div');
  playerLabel.className = 'board-label';
  botLabel.className = 'board-label';
  playerLabel.textContent = 'Твоё поле';
  botLabel.textContent = 'Поле бота';

  const playerGrid = createGrid(playerBoard, true);
  const botGrid = createGrid(playerBoard, false);

  playerBlock.append(playerLabel, playerGrid);
  botBlock.append(botLabel, botGrid);
  wrap.append(playerBlock, botBlock);

  function createGrid(board, showShips) {
    const grid = document.createElement('div');
    grid.className = 'board';
    grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    grid.style.gap = '2px';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.style.width = '44px';
        cell.style.height = '44px';
        if (showShips && board[r][c] === 'S') {
          cell.style.background = 'rgba(62, 167, 160, 0.3)';
        }
        cell.dataset.r = r;
        cell.dataset.c = c;
        grid.appendChild(cell);
      }
    }
    return grid;
  }

  function refreshPlayerGrid() {
    qsa('.cell', playerGrid).forEach((cell) => {
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      cell.style.background =
        playerBoard[r][c] === 'S' ? 'rgba(62, 167, 160, 0.35)' : 'rgba(255,255,255,0.9)';
    });
  }

  function renderShots() {
    qsa('.cell', playerGrid).forEach((cell) => {
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      if (botShots[r][c] === 'hit') cell.textContent = '✕';
      if (botShots[r][c] === 'miss') cell.textContent = '•';
    });
    qsa('.cell', botGrid).forEach((cell) => {
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      if (playerShots[r][c] === 'hit') cell.textContent = '✕';
      if (playerShots[r][c] === 'miss') cell.textContent = '•';
    });
  }

  function canPlaceShip(r, c, len) {
    if (horizontal) {
      if (c + len > size) return false;
      for (let i = 0; i < len; i++) if (playerBoard[r][c + i]) return false;
    } else {
      if (r + len > size) return false;
      for (let i = 0; i < len; i++) if (playerBoard[r + i][c]) return false;
    }
    return true;
  }

  function placeShip(r, c, len) {
    if (horizontal) {
      for (let i = 0; i < len; i++) playerBoard[r][c + i] = 'S';
    } else {
      for (let i = 0; i < len; i++) playerBoard[r + i][c] = 'S';
    }
  }

  playerGrid.addEventListener('click', (e) => {
    if (!placing) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const len = ships[currentShipIndex];
    if (!canPlaceShip(r, c, len)) return;
    placeShip(r, c, len);
    currentShipIndex += 1;
    refreshPlayerGrid();
    if (currentShipIndex >= ships.length) {
      placing = false;
      active = true;
      botBoard = createBoard(size, ships);
      status.textContent = 'Твой ход: кликай по полю бота.';
    } else {
      status.textContent = `Поставь корабль длиной ${ships[currentShipIndex]}.`;
    }
  });

  rotateBtn.addEventListener('click', () => {
    horizontal = !horizontal;
    rotateBtn.textContent = horizontal ? 'Повернуть корабль' : 'Повернуть обратно';
  });

  botGrid.addEventListener('click', (e) => {
    if (!active || placing) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    if (playerShots[r][c]) return;
    if (botBoard[r][c] === 'S') {
      playerShots[r][c] = 'hit';
      status.textContent = 'Попадание!';
    } else {
      playerShots[r][c] = 'miss';
      status.textContent = 'Мимо. Ход бота.';
      botTurn();
    }
    if (allSunk(botBoard, playerShots)) {
      status.textContent = 'Ты выиграл морской бой!';
      active = false;
    }
    renderShots();
  });

  function botTurn() {
    if (!active) return;
    const level = difficultySelect.value;
    let target;
    if (level === 'easy') {
      target = randomShot(botShots);
    } else if (level === 'medium') {
      target = huntShot(botShots);
    } else {
      target = smartShot(botShots, playerBoard);
    }
    if (!target) return;
    const { r, c } = target;
    if (playerBoard[r][c] === 'S') {
      botShots[r][c] = 'hit';
      status.textContent = 'Бот попал. Твой ход.';
    } else {
      botShots[r][c] = 'miss';
      status.textContent = 'Бот промахнулся. Твой ход.';
    }
    if (allSunk(playerBoard, botShots)) {
      status.textContent = 'Бот выиграл морской бой.';
      active = false;
    }
    renderShots();
  }

  status.textContent = `Поставь корабль длиной ${ships[currentShipIndex]}.`;
  container.append(wrap, controls, status);
}

function createBoard(size, ships) {
  const board = Array.from({ length: size }, () => Array(size).fill(null));
  ships.forEach((len) => {
    let placed = false;
    while (!placed) {
      const horizontal = Math.random() > 0.5;
      const r = Math.floor(Math.random() * size);
      const c = Math.floor(Math.random() * size);
      if (horizontal) {
        if (c + len > size) continue;
        if (board[r].slice(c, c + len).some((v) => v === 'S')) continue;
        for (let i = 0; i < len; i++) board[r][c + i] = 'S';
      } else {
        if (r + len > size) continue;
        let ok = true;
        for (let i = 0; i < len; i++) if (board[r + i][c] === 'S') ok = false;
        if (!ok) continue;
        for (let i = 0; i < len; i++) board[r + i][c] = 'S';
      }
      placed = true;
    }
  });
  return board;
}

function allSunk(board, shots) {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board.length; c++) {
      if (board[r][c] === 'S' && shots[r][c] !== 'hit') return false;
    }
  }
  return true;
}

function randomShot(shots) {
  const options = [];
  for (let r = 0; r < shots.length; r++) {
    for (let c = 0; c < shots.length; c++) {
      if (!shots[r][c]) options.push({ r, c });
    }
  }
  if (!options.length) return null;
  return options[Math.floor(Math.random() * options.length)];
}

function huntShot(shots) {
  for (let r = 0; r < shots.length; r++) {
    for (let c = 0; c < shots.length; c++) {
      if (shots[r][c] === 'hit') {
        const neighbors = [
          { r: r + 1, c },
          { r: r - 1, c },
          { r, c: c + 1 },
          { r, c: c - 1 },
        ].filter((p) => p.r >= 0 && p.r < shots.length && p.c >= 0 && p.c < shots.length);
        const target = neighbors.find((p) => !shots[p.r][p.c]);
        if (target) return target;
      }
    }
  }
  return randomShot(shots);
}

function smartShot(shots, board) {
  const level = [];
  for (let r = 0; r < shots.length; r++) {
    for (let c = 0; c < shots.length; c++) {
      if (!shots[r][c]) level.push({ r, c, score: board[r][c] === 'S' ? 2 : 1 });
    }
  }
  if (!level.length) return null;
  level.sort((a, b) => b.score - a.score);
  return level[0];
}

function initHangman(container) {
  const words = {
    easy: ['дом', 'мир', 'кот', 'шар', 'луна', 'сон'],
    medium: ['компас', 'улыбка', 'тетрадь', 'солнце', 'кофейня'],
    hard: ['безмятежность', 'вдохновение', 'самоуважение', 'соучастие'],
  };

  const level = difficultySelect.value;
  const word = words[level][Math.floor(Math.random() * words[level].length)];
  let attempts = 6;
  const guessed = new Set();

  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');

  const wordEl = document.createElement('h3');
  const status = document.createElement('div');
  status.className = 'status';

  const input = document.createElement('input');
  input.maxLength = 1;
  input.placeholder = 'Буква';

  const btn = document.createElement('button');
  btn.textContent = 'Угадать';

  const used = document.createElement('div');
  used.className = 'status';

  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.append(input, btn);

  function render() {
    wordEl.textContent = word
      .split('')
      .map((ch) => (guessed.has(ch) ? ch : '•'))
      .join(' ');
    used.textContent = `Использовано: ${Array.from(guessed).join(', ')}`;
    status.textContent = `Попыток осталось: ${attempts}`;
    drawHangman(6 - attempts);
  }

  btn.addEventListener('click', () => {
    const letter = input.value.toLowerCase();
    input.value = '';
    if (!letter || guessed.has(letter)) return;
    guessed.add(letter);
    if (!word.includes(letter)) attempts -= 1;
    if (attempts <= 0) {
      status.textContent = `Ты почти справился. Слово было: ${word}`;
      btn.disabled = true;
    } else if (word.split('').every((ch) => guessed.has(ch))) {
      status.textContent = 'Ты угадал слово!';
      btn.disabled = true;
    }
    render();
  });

  function drawHangman(fails) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#2f2a25';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(20, 200);
    ctx.lineTo(140, 200);
    ctx.moveTo(60, 200);
    ctx.lineTo(60, 20);
    ctx.lineTo(120, 20);
    ctx.lineTo(120, 40);
    ctx.stroke();

    if (fails > 0) {
      ctx.beginPath();
      ctx.arc(120, 60, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (fails > 1) {
      ctx.beginPath();
      ctx.moveTo(120, 76);
      ctx.lineTo(120, 120);
      ctx.stroke();
    }
    if (fails > 2) {
      ctx.beginPath();
      ctx.moveTo(120, 90);
      ctx.lineTo(98, 110);
      ctx.stroke();
    }
    if (fails > 3) {
      ctx.beginPath();
      ctx.moveTo(120, 90);
      ctx.lineTo(142, 110);
      ctx.stroke();
    }
    if (fails > 4) {
      ctx.beginPath();
      ctx.moveTo(120, 120);
      ctx.lineTo(100, 150);
      ctx.stroke();
    }
    if (fails > 5) {
      ctx.beginPath();
      ctx.moveTo(120, 120);
      ctx.lineTo(140, 150);
      ctx.stroke();
    }
  }

  render();
  container.append(canvas, wordEl, status, controls, used);
}

function initBilliard(container) {
  const canvas = document.createElement('canvas');
  canvas.width = 520;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  let turn = 'player';
  let botPending = false;
  let scorePlayer = 0;
  let scoreBot = 0;
  let round = 1;
  const maxRounds = 5;

  const cue = { x: 120, y: 160, vx: 0, vy: 0, r: 10 };
  const target = { x: 380, y: 160, vx: 0, vy: 0, r: 12 };
  const pockets = [
    { x: 20, y: 20 },
    { x: canvas.width - 20, y: 20 },
    { x: 20, y: canvas.height - 20 },
    { x: canvas.width - 20, y: canvas.height - 20 },
  ];

  const angleInput = document.createElement('input');
  angleInput.type = 'range';
  angleInput.min = '0';
  angleInput.max = '360';
  angleInput.value = '0';

  const powerInput = document.createElement('input');
  powerInput.type = 'range';
  powerInput.min = '2';
  powerInput.max = '10';
  powerInput.value = '6';

  const hitBtn = document.createElement('button');
  hitBtn.textContent = 'Удар';

  const status = document.createElement('div');
  status.className = 'status';

  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.append(
    labelWrap('Угол', angleInput),
    labelWrap('Сила', powerInput),
    hitBtn
  );

  function labelWrap(text, el) {
    const wrap = document.createElement('label');
    wrap.textContent = text;
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '4px';
    wrap.appendChild(el);
    return wrap;
  }

  function resetBalls() {
    cue.x = 120;
    cue.y = 160;
    cue.vx = 0;
    cue.vy = 0;
    target.x = 380;
    target.y = 160;
    target.vx = 0;
    target.vy = 0;
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f1e4d4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#2d3b36';
    pockets.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fill();
    });

    drawBall(cue, '#ff7a59');
    drawBall(target, '#3ea7a0');

    if (turn === 'player' && isStopped()) {
      const angle = (Number(angleInput.value) * Math.PI) / 180;
      const length = 60;
      ctx.strokeStyle = '#8b5a2b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cue.x - Math.cos(angle) * 8, cue.y - Math.sin(angle) * 8);
      ctx.lineTo(cue.x - Math.cos(angle) * length, cue.y - Math.sin(angle) * length);
      ctx.stroke();
    }
  }

  function drawBall(ball, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function update() {
    moveBall(cue);
    moveBall(target);
    handleCollision();
    if (checkPocket(cue)) {
      if (turn === 'player') scoreBot += 1; else scorePlayer += 1;
      nextRound();
      return;
    }
    if (checkPocket(target)) {
      if (turn === 'player') scorePlayer += 1; else scoreBot += 1;
      nextRound();
      return;
    }

    if (isStopped()) {
      if (turn === 'bot' && botPending) {
        botPending = false;
        botShot();
        status.textContent = `Раунд ${round}/${maxRounds}. Ход бота.`;
        return;
      }
      if (turn === 'bot') {
        turn = 'player';
        status.textContent = `Раунд ${round}/${maxRounds}. Твой ход.`;
      }
    }
  }

  function isStopped() {
    return (
      Math.abs(cue.vx) < 0.01 &&
      Math.abs(cue.vy) < 0.01 &&
      Math.abs(target.vx) < 0.01 &&
      Math.abs(target.vy) < 0.01
    );
  }

  function moveBall(ball) {
    ball.x += ball.vx;
    ball.y += ball.vy;
    ball.vx *= 0.98;
    ball.vy *= 0.98;
    if (ball.x - ball.r < 0 || ball.x + ball.r > canvas.width) ball.vx *= -1;
    if (ball.y - ball.r < 0 || ball.y + ball.r > canvas.height) ball.vy *= -1;
  }

  function handleCollision() {
    const dx = target.x - cue.x;
    const dy = target.y - cue.y;
    const dist = Math.hypot(dx, dy);
    if (dist < cue.r + target.r) {
      const angle = Math.atan2(dy, dx);
      const totalVx = cue.vx - target.vx;
      const totalVy = cue.vy - target.vy;
      const impact = totalVx * Math.cos(angle) + totalVy * Math.sin(angle);
      cue.vx -= impact * Math.cos(angle);
      cue.vy -= impact * Math.sin(angle);
      target.vx += impact * Math.cos(angle);
      target.vy += impact * Math.sin(angle);
    }
  }

  function checkPocket(ball) {
    return pockets.some((p) => Math.hypot(ball.x - p.x, ball.y - p.y) < 12);
  }

  function nextRound() {
    round += 1;
    if (round > maxRounds) {
      const result = scorePlayer === scoreBot ? 'Ничья!' : scorePlayer > scoreBot ? 'Ты победил!' : 'Бот победил.';
      status.textContent = `Игра завершена. ${result}`;
      hitBtn.disabled = true;
      return;
    }
    resetBalls();
    turn = turn === 'player' ? 'bot' : 'player';
    status.textContent = `Раунд ${round}/${maxRounds}. Ход ${turn === 'player' ? 'твой' : 'бота'}.`;
    if (turn === 'bot') botShot();
  }

  function botShot() {
    const level = difficultySelect.value;
    const pocket = pockets[Math.floor(Math.random() * pockets.length)];
    const angleToTarget = Math.atan2(target.y - cue.y, target.x - cue.x);
    const angleToPocket = Math.atan2(pocket.y - target.y, pocket.x - target.x);
    let angle = angleToTarget + (angleToPocket - angleToTarget) * 0.6;
    const noise = level === 'easy' ? 0.5 : level === 'medium' ? 0.25 : 0.1;
    angle += (Math.random() - 0.5) * noise;
    const power = level === 'easy' ? 4 : level === 'medium' ? 6 : 8;
    cue.vx = Math.cos(angle) * power;
    cue.vy = Math.sin(angle) * power;
  }

  hitBtn.addEventListener('click', () => {
    if (turn !== 'player') return;
    const angle = (Number(angleInput.value) * Math.PI) / 180;
    const power = Number(powerInput.value);
    cue.vx = Math.cos(angle) * power;
    cue.vy = Math.sin(angle) * power;
    turn = 'bot';
    botPending = true;
  });

  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  status.textContent = `Раунд ${round}/${maxRounds}. Твой ход.`;
  loop();

  const wrap = document.createElement('div');
  wrap.className = 'canvas-wrap';
  wrap.appendChild(canvas);
  container.append(wrap, controls, status);
}
