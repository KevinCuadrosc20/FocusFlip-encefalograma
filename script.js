const gameBoard = document.getElementById('game-board');
const timerElement = document.getElementById('timer');
const winMessageElement = document.getElementById('win-message');
const loseMessageElement = document.getElementById('lose-message');
const restartButtons = document.querySelectorAll('.restart-button');
const extraPeekButton = document.getElementById('extra-peek-button');
const extraPeekCountElement = document.getElementById('extra-peek-count');
const statsContainer = document.querySelector('.stats-container');

const splashScreen = document.getElementById('splash-screen');
const initialPrompt = document.getElementById('initial-prompt');
const startContainer = document.getElementById('start-container');
const startButton = document.getElementById('start-button');

const bgMusic = document.getElementById('bg-music');
const correctSound = document.getElementById('correct-sound');
const errorSound = document.getElementById('error-sound');
const flipSound = document.getElementById('flip-sound');

const cardValues = ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼'];
const TIME_LIMIT = 120;

let firstCard, secondCard, lockBoard, matchedPairs;
let timer, seconds, timeMultiplier, baseRate;
let consecutiveSuccesses, consecutiveErrors;
let extraPeeks;
let allCards = [];
let conc = 60;
let audioUnlocked = false;

const SECOND_PENALTY = 10;
const REWARD_TIME_MULT = 0.8;
const REWARD_DURATION_MS = 8000;
const HINT_DURATION_MS = 3000;
const FIRST_PENALTY_MULT = 1.25;
const SECOND_PENALTY_MULT = 1.5;

function initialSetup() {
    splashScreen.addEventListener('click', unlockAudio, { once: true });
    startButton.addEventListener('click', startGame);
    restartButtons.forEach(button => button.addEventListener('click', createBoard));
    extraPeekButton.addEventListener('click', useExtraPeek);
}

function unlockAudio() {
    bgMusic.play().catch(e => console.log("La reproducción de audio sigue bloqueada."));
    audioUnlocked = true;
    initialPrompt.classList.add('hidden');
    startContainer.classList.remove('hidden');
    splashScreen.style.cursor = 'default';
}

function startGame() {
    bgMusic.pause();
    bgMusic.currentTime = 0;
    splashScreen.classList.add('hidden');
    createBoard();
}

function ensureConcentrationUI() {
  if (!document.getElementById('concentration')) {
    const el = document.createElement('div');
    el.id = 'concentration';
    el.style.marginRight = '16px';
    el.style.fontWeight = '700';
    el.textContent = `Concentración: ${levelLabel(conc)} (${conc})`;
    if (statsContainer) {
      statsContainer.insertBefore(el, timerElement);
    } else {
      document.body.insertBefore(el, timerElement);
    }
  }
}

function updateConcentrationUI() {
  ensureConcentrationUI();
  const el = document.getElementById('concentration');
  if (!el) return;
  el.textContent = `Concentración: ${levelLabel(conc)} (${conc})`;
  if (conc <= 40) el.style.color = '#e74c3c';
  else if (conc < 80) el.style.color = '#f1c40f';
  else el.style.color = '#2ecc71';
}

function levelLabel(value) {
  if (value <= 40) return 'BAJO';
  if (value <= 79) return 'NORMAL';
  return 'ALTO';
}

function createBoard() {
  gameBoard.innerHTML = '';
  winMessageElement.classList.add('hidden');
  loseMessageElement.classList.add('hidden');
  splashScreen.classList.add('hidden');
  gameBoard.classList.remove('distraction');
  [firstCard, secondCard, matchedPairs] = [null, null, 0];
  [seconds, baseRate, timeMultiplier] = [TIME_LIMIT, 1, 1];
  [consecutiveSuccesses, consecutiveErrors] = [0, 0];
  extraPeeks = 3;
  conc = 60;
  extraPeekCountElement.textContent = `x${extraPeeks}`;
  extraPeekButton.disabled = true;
  if (timer) clearInterval(timer);
  const gameCards = [...cardValues, ...cardValues];
  gameCards.sort(() => Math.random() - 0.5);
  allCards = gameCards.map((value) => {
    const card = document.createElement('div');
    card.classList.add('card');
    card.dataset.value = value;
    card.dataset.matched = 'false';
    card.innerHTML = `<div class="card-face card-front">${value}</div><div class="card-face card-back"></div>`;
    card.addEventListener('click', flipCard);
    gameBoard.appendChild(card);
    return card;
  });
  lockBoard = true;
  timerElement.textContent = `Tiempo: ${TIME_LIMIT}s`;
  allCards.forEach(card => card.classList.add('flipped'));
  updateConcentrationUI();
  setTimeout(() => {
    allCards.forEach(card => card.classList.remove('flipped'));
    lockBoard = false;
    if (extraPeeks > 0) extraPeekButton.disabled = false;
    startTimer();
  }, 5000);
}

function flipCard() {
  if (lockBoard) return;
  if (this === firstCard) return;
  if (this.dataset.matched === 'true') return;

  if (audioUnlocked) {
    flipSound.currentTime = 0;
    flipSound.play();
  }

  this.classList.add('flipped');
  if (!firstCard) {
    firstCard = this;
    return;
  }
  secondCard = this;
  lockBoard = true;
  checkForMatch();
}

function checkForMatch() {
  const isMatch = firstCard.dataset.value === secondCard.dataset.value;
  if (isMatch) handleSuccess();
  else handleError();
}

function handleSuccess() {
  if (audioUnlocked) {
    correctSound.currentTime = 0;
    correctSound.play();
  }

  consecutiveErrors = 0;
  consecutiveSuccesses++;
  firstCard.dataset.matched = 'true';
  secondCard.dataset.matched = 'true';
  firstCard.classList.add('matched');
  secondCard.classList.add('matched');
  conc = Math.max(41, Math.min(79, 60));
  updateConcentrationUI();
  timeMultiplier = baseRate;
  gameBoard.classList.remove('distraction');
  if (consecutiveSuccesses >= 2) {
    conc = 85;
    updateConcentrationUI();
    const prevRate = timeMultiplier;
    timeMultiplier = REWARD_TIME_MULT;
    setTimeout(() => {
      if (timeMultiplier === REWARD_TIME_MULT) {
        timeMultiplier = baseRate;
      }
      updateTimerUI();
    }, REWARD_DURATION_MS);
    giveHint();
    consecutiveSuccesses = 0;
  }
  disableCards();
}

function handleError() {
  if (audioUnlocked) {
    errorSound.currentTime = 0;
    errorSound.play();
  }

  consecutiveSuccesses = 0;
  consecutiveErrors++;
  conc = Math.max(1, Math.min(40, 30));
  updateConcentrationUI();
  if (consecutiveErrors === 1) {
    timeMultiplier = FIRST_PENALTY_MULT;
    gameBoard.classList.add('distraction');
  } else if (consecutiveErrors >= 2) {
    timeMultiplier = SECOND_PENALTY_MULT;
    seconds = Math.max(0, seconds - SECOND_PENALTY);
    shuffleUnmatchedDerangement();
    consecutiveErrors = 0;
  }
  unflipCards();
}

function disableCards() {
  firstCard.removeEventListener('click', flipCard);
  secondCard.removeEventListener('click', flipCard);
  matchedPairs++;
  if (matchedPairs === cardValues.length) {
    stopGame();
    winMessageElement.classList.remove('hidden');
  }
  resetBoard();
}

function unflipCards() {
  setTimeout(() => {
    if (firstCard && firstCard.dataset.matched !== 'true') firstCard.classList.remove('flipped');
    if (secondCard && secondCard.dataset.matched !== 'true') secondCard.classList.remove('flipped');
    resetBoard();
  }, 1200);
}

function resetBoard() {
  [firstCard, secondCard, lockBoard] = [null, null, false];
}

function giveHint() {
  const unmatched = allCards.filter(card => card.dataset.matched !== 'true');
  const map = {};
  for (const c of unmatched) {
    const v = c.dataset.value;
    if (!map[v]) map[v] = [];
    map[v].push(c);
  }
  const candidatePairs = Object.values(map).filter(arr => arr.length >= 2);
  if (candidatePairs.length === 0) return;
  const chosen = candidatePairs[Math.floor(Math.random() * candidatePairs.length)];
  chosen.forEach(card => {
    card.classList.add('hint');
    card.classList.add('flipped');
  });
  setTimeout(() => {
    chosen.forEach(card => {
      card.classList.remove('hint');
      if (card.dataset.matched !== 'true') card.classList.remove('flipped');
    });
  }, HINT_DURATION_MS);
}

function shuffleUnmatchedDerangement() {
  lockBoard = true;
  if (timer) clearInterval(timer);
  const finalOrder = new Array(allCards.length).fill(null);
  const indicesUnmatched = [];
  allCards.forEach((card, idx) => {
    if (card.dataset.matched === 'true') {
      finalOrder[idx] = card;
    } else {
      indicesUnmatched.push(idx);
    }
  });
  if (indicesUnmatched.length <= 1) {
    const elems = indicesUnmatched.map(i => allCards[i]);
    shuffleArray(elems);
    for (let k = 0; k < indicesUnmatched.length; k++) {
      finalOrder[indicesUnmatched[k]] = elems[k];
    }
  } else {
    const origIndices = indicesUnmatched.slice();
    const cardsToPlace = origIndices.map(i => allCards[i]);
    let permuted = cardsToPlace.slice();
    let attempts = 0;
    do {
      shuffleArray(permuted);
      attempts++;
      let hasFixedPoint = false;
      for (let j = 0; j < permuted.length; j++) {
        if (permuted[j] === allCards[origIndices[j]]) {
          hasFixedPoint = true;
          break;
        }
      }
      if (!hasFixedPoint) break;
      if (attempts > 200) {
        permuted = cardsToPlace.slice();
        permuted.push(permuted.shift());
        break;
      }
    } while (true);
    for (let j = 0; j < origIndices.length; j++) {
      finalOrder[origIndices[j]] = permuted[j];
    }
  }
  allCards = finalOrder.slice();
  gameBoard.innerHTML = '';
  allCards.forEach(card => {
    gameBoard.appendChild(card);
  });
  setTimeout(() => {
    allCards.forEach(card => {
      if (card.dataset.matched !== 'true') {
        card.classList.remove('flipped');
      } else {
        card.classList.add('flipped');
      }
    });
    if (timer) clearInterval(timer);
    startTimer();
    lockBoard = false;
    if (extraPeeks > 0) extraPeekButton.disabled = false;
  }, 600);
}

function shuffleArray(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

function startTimer() {
  updateTimerUI();
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    seconds -= (timeMultiplier * 0.1);
    if (seconds < 0) seconds = 0;
    updateTimerUI();
    if (seconds === 0) {
      stopGame();
      loseMessageElement.classList.remove('hidden');
    }
  }, 100);
}

function updateTimerUI() {
  timerElement.textContent = `Tiempo: ${Math.round(seconds)}s`;
}

function stopGame() {
  if (timer) clearInterval(timer);
  lockBoard = true;
}

function useExtraPeek() {
  if (extraPeeks <= 0 || lockBoard) return;
  extraPeeks--;
  extraPeekCountElement.textContent = `x${extraPeeks}`;
  if (extraPeeks === 0) extraPeekButton.disabled = true;
  lockBoard = true;
  const toReveal = allCards.filter(card => card.dataset.matched !== 'true');
  toReveal.forEach(card => card.classList.add('flipped'));
  setTimeout(() => {
    toReveal.forEach(card => {
      if (card.dataset.matched !== 'true') card.classList.remove('flipped');
    });
    lockBoard = false;
    seconds = Math.max(0, seconds - 5);
    updateTimerUI();
  }, 5000);
}

initialSetup();













