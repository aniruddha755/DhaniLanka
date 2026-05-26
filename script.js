/* ==============================================
   🌶️ DHANI LANKA'S SPICY ADVENTURE - SCRIPTS
   ============================================== */

// --- AUDIO SYNTHESIS ENGINE (Web Audio API) ---
let audioCtx = null;
let isMuted = false;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playTone(frequency, type = 'sine', duration = 0.3, volume = 0.15) {
  if (isMuted) return;
  try {
    initAudio();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);

    gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (err) {
    console.warn('Audio play failed:', err);
  }
}

function playCollectSound() {
  playTone(523.25, 'triangle', 0.15, 0.15); // C5
  setTimeout(() => playTone(659.25, 'triangle', 0.15, 0.15), 80); // E5
}

function playHeartSound() {
  playTone(523.25, 'sine', 0.2, 0.15); // C5
  setTimeout(() => playTone(783.99, 'sine', 0.2, 0.15), 100); // G5
}

function playFreezeSound() {
  playTone(392.00, 'sawtooth', 0.35, 0.1); // G4
  setTimeout(() => playTone(261.63, 'sawtooth', 0.35, 0.1), 150); // C4
}

function playExplosionSound() {
  // Synthesize white noise explosion
  try {
    initAudio();
    const bufferSize = audioCtx.sampleRate * 0.3;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.25);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);

    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    noiseSource.start();
    noiseSource.stop(audioCtx.currentTime + 0.3);
  } catch (e) {
    playTone(150, 'sawtooth', 0.3, 0.15);
  }
}

function playDodgeSound() {
  playTone(880, 'sine', 0.08, 0.1); // A5
  setTimeout(() => playTone(660, 'sine', 0.08, 0.1), 40); // E5
}

function playWinSound() {
  const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
  notes.forEach((freq, idx) => {
    setTimeout(() => {
      playTone(freq, 'sine', 0.3, 0.15);
    }, idx * 120);
  });
}


// --- SCREEN NAVIGATION ---
function transitionTo(fromId, toId) {
  const fromScreen = document.getElementById(fromId);
  const toScreen = document.getElementById(toId);

  fromScreen.classList.add('exit');
  fromScreen.classList.remove('active');
  toScreen.classList.remove('hidden');

  setTimeout(() => {
    toScreen.classList.add('active');
  }, 50);

  setTimeout(() => {
    fromScreen.classList.remove('exit');
    fromScreen.classList.add('hidden');
  }, 750);

  // Initialize specific screens
  if (toId === 'screen-game') {
    startGame();
  } else if (toId === 'screen-memory') {
    startMemoryGame();
  } else if (toId === 'screen-quiz') {
    startQuiz();
  } else if (toId === 'screen-celebration') {
    startCelebration();
  }
}


// --- INITIAL LOADER SCREEN ---
window.addEventListener('DOMContentLoaded', () => {
  const loader = document.getElementById('intro-loader');
  const btnStart = document.getElementById('btn-start');

  // Trigger audio context activation on first touch/click
  window.addEventListener('click', initAudio, { once: true });
  window.addEventListener('touchstart', initAudio, { once: true });

  // Simulate loader progress bar
  setTimeout(() => {
    loader.style.width = '100%';
  }, 100);

  setTimeout(() => {
    btnStart.style.opacity = '1';
    btnStart.style.transform = 'translateY(0)';
    btnStart.style.pointerEvents = 'auto';
  }, 3600);

  btnStart.addEventListener('click', () => {
    playTone(523.25, 'sine', 0.25, 0.15); // Click beep
    transitionTo('screen-intro', 'screen-game');
  });

  // Shuffle memory game cards event
  document.getElementById('btn-shuffle-memory').addEventListener('click', () => {
    playTone(440, 'triangle', 0.2, 0.15); // Play shuffle tone (A4)
    startMemoryGame();
  });
});


// --- STAGE 1: CHILLI CATCH CANVAS GAME ---
let canvas, ctx;
let gameActive = false;
let score = 0;
let lives = 3;
let animationId = null;

// Game entities
let basket = {
  x: 0,
  y: 0,
  width: 70,
  height: 25,
  speed: 8,
  targetX: 0,
  isFrozen: false,
  freezeTimer: 0
};

let fallingItems = [];
const itemTypes = {
  CHILLI: { char: '🌶️', color: '#ff3344' },
  HEART: { char: '❤️', color: '#ff66aa' },
  ICE: { char: '❄️', color: '#60a5fa' },
  WATER: { char: '💧', color: '#3b82f6' }
};

// Preload gameplay image stickers
const chilliStickerImg = new Image();
chilliStickerImg.src = 'assets/chilli_sticker.png';

const catStickerImg = new Image();
catStickerImg.src = 'assets/cat_sticker.png';

function startGame() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');

  // Set canvas scale relative to wrapper size
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Reset variables
  score = 0;
  lives = 3;
  fallingItems = [];
  gameActive = false;
  basket.isFrozen = false;
  basket.freezeTimer = 0;

  document.getElementById('game-score').innerText = score;
  document.getElementById('game-lives').innerText = lives;

  // Reset overlay to original state
  const overlay = document.getElementById('game-instructions-overlay');
  overlay.innerHTML = `
    <i class="fa-solid fa-arrows-left-right-to-line" style="font-size: 2rem; color: var(--accent-pink); margin-bottom: 0.5rem; display: block;"></i>
    <h3 style="font-family: var(--font-heading); font-size: 1.1rem; font-weight: 800; margin-bottom: 0.25rem;">Control the Basket</h3>
    <p>
      Move your finger/mouse to drag the cute basket. Collect falling red chillies and hearts. Avoid catching ice cubes!
    </p>
    <span style="font-size: 0.75rem; color: var(--accent-pink); font-weight: 800; display: inline-block; margin-top: 1rem; text-transform: uppercase; letter-spacing: 0.1em; animation: pulse-icon 1s infinite alternate;">Tap anywhere to play</span>
  `;
  overlay.style.opacity = '1';
  overlay.style.pointerEvents = 'auto';

  // Attach controls
  setupGameControls();

  // Draw initial state
  drawGame();
}

function resizeCanvas() {
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;

  // Reposition basket to bottom
  basket.width = Math.max(60, canvas.width * 0.18);
  basket.height = 20;
  basket.x = canvas.width / 2 - basket.width / 2;
  basket.y = canvas.height - basket.height - 15;
  basket.targetX = basket.x;
}

function setupGameControls() {
  const overlay = document.getElementById('game-instructions-overlay');

  // Clicking the instructions starts the game
  overlay.parentElement.onclick = () => {
    if (!gameActive) {
      gameActive = true;
      overlay.style.opacity = '0';
      overlay.style.pointerEvents = 'none';
      playTone(523.25, 'sine', 0.25, 0.15);
      gameLoop();
    }
  };

  // Keyboard controls
  window.addEventListener('keydown', (e) => {
    if (!gameActive) return;
    if (e.key === 'ArrowLeft' || e.key === 'a') {
      basket.targetX = Math.max(0, basket.x - 30);
    } else if (e.key === 'ArrowRight' || e.key === 'd') {
      basket.targetX = Math.min(canvas.width - basket.width, basket.x + 30);
    }
  });

  // Mouse / Touch drag control
  const handlePointerMove = (clientX) => {
    if (!gameActive || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const relativeX = clientX - rect.left;
    basket.targetX = Math.min(Math.max(0, relativeX - basket.width / 2), canvas.width - basket.width);
  };

  canvas.addEventListener('mousemove', (e) => handlePointerMove(e.clientX));
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length > 0) {
      handlePointerMove(e.touches[0].clientX);
    }
    e.preventDefault();
  }, { passive: false });

  // Mobile On-Screen Buttons
  const btnLeft = document.getElementById('btn-move-left');
  const btnRight = document.getElementById('btn-move-right');

  // Detect touch device and show buttons
  if ('ontouchstart' in window) {
    btnLeft.style.display = 'block';
    btnRight.style.display = 'block';
  }

  let moveInterval = null;
  const triggerMove = (direction) => {
    if (!gameActive) return;
    const moveStep = 20;
    if (direction === 'left') {
      basket.targetX = Math.max(0, basket.x - moveStep);
    } else {
      basket.targetX = Math.min(canvas.width - basket.width, basket.x + moveStep);
    }
  };

  btnLeft.ontouchstart = (e) => {
    e.preventDefault();
    triggerMove('left');
    moveInterval = setInterval(() => triggerMove('left'), 50);
  };
  btnRight.ontouchstart = (e) => {
    e.preventDefault();
    triggerMove('right');
    moveInterval = setInterval(() => triggerMove('right'), 50);
  };
  btnLeft.ontouchend = btnRight.ontouchend = () => {
    clearInterval(moveInterval);
  };
}

function gameLoop() {
  if (!gameActive) return;

  updateGame();
  drawGame();

  animationId = requestAnimationFrame(gameLoop);
}

function updateGame() {
  // Smoothly move basket towards targetX
  const currentSpeed = basket.isFrozen ? basket.speed * 0.45 : basket.speed;
  const diff = basket.targetX - basket.x;
  if (Math.abs(diff) > 2) {
    basket.x += Math.sign(diff) * Math.min(Math.abs(diff), currentSpeed);
  }

  // Handle freeze duration countdown
  if (basket.isFrozen) {
    basket.freezeTimer--;
    if (basket.freezeTimer <= 0) {
      basket.isFrozen = false;
    }
  }

  // Spawning items
  if (Math.random() < 0.022 && fallingItems.length < 8) {
    spawnItem();
  }

  // Move items and check collisions
  for (let i = fallingItems.length - 1; i >= 0; i--) {
    let item = fallingItems[i];
    item.y += item.speed;

    // Boundary check bottom
    if (item.y > canvas.height + 20) {
      // If we missed a chilli or heart, we don't penalize too harshly, but missing hearts is fine
      fallingItems.splice(i, 1);
      continue;
    }

    // Collision check with basket
    if (
      item.y + item.size / 2 >= basket.y &&
      item.y - item.size / 2 <= basket.y + basket.height &&
      item.x + item.size / 2 >= basket.x &&
      item.x - item.size / 2 <= basket.x + basket.width
    ) {
      // Collected!
      handleCollision(item);
      fallingItems.splice(i, 1);
    }
  }
}

function spawnItem() {
  const rand = Math.random();
  let type;

  if (rand < 0.6) {
    type = 'CHILLI';
  } else if (rand < 0.75) {
    type = 'HEART';
  } else if (rand < 0.875) {
    type = 'ICE';
  } else {
    type = 'WATER';
  }

  fallingItems.push({
    x: Math.random() * (canvas.width - 40) + 20,
    y: -20,
    size: 24,
    speed: Math.random() * 2 + 3,
    type: type
  });
}

function handleCollision(item) {
  if (item.type === 'CHILLI') {
    score++;
    document.getElementById('game-score').innerText = score;
    playCollectSound();

    // Victory Condition!
    if (score >= 10) {
      winGame();
    }
  } else if (item.type === 'HEART') {
    playHeartSound();
    if (lives < 5) {
      lives++;
      document.getElementById('game-lives').innerText = lives;
    } else {
      score++; // Score bonus if full health
      document.getElementById('game-score').innerText = score;
    }
  } else if (item.type === 'ICE') {
    basket.isFrozen = true;
    basket.freezeTimer = 180; // 3 seconds at 60fps
    playFreezeSound();
  } else if (item.type === 'WATER') {
    lives--;
    document.getElementById('game-lives').innerText = lives;
    playExplosionSound(); // Play negative sound

    if (lives <= 0) {
      failGame();
    }
  }
}

function drawGame() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw basket
  ctx.save();
  ctx.shadowColor = basket.isFrozen ? 'rgba(96, 165, 250, 0.6)' : 'rgba(255, 102, 170, 0.5)';
  ctx.shadowBlur = 15;

  const bGrad = ctx.createLinearGradient(basket.x, basket.y, basket.x, basket.y + basket.height);
  if (basket.isFrozen) {
    bGrad.addColorStop(0, '#60a5fa');
    bGrad.addColorStop(1, '#1d4ed8');
  } else {
    bGrad.addColorStop(0, '#ff66aa');
    bGrad.addColorStop(1, '#ff3344');
  }

  ctx.fillStyle = bGrad;
  // Round rect basket shape
  ctx.beginPath();
  ctx.roundRect(basket.x, basket.y, basket.width, basket.height, [8]);
  ctx.fill();

  // Cute handle lines on basket
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Draw falling items
  fallingItems.forEach(item => {
    ctx.save();

    // Font styling
    ctx.font = `${item.size}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Glow shadows
    ctx.shadowColor = itemTypes[item.type].color;
    ctx.shadowBlur = 8;

    ctx.fillText(itemTypes[item.type].char, item.x, item.y);
    ctx.restore();
  });
}

function winGame() {
  gameActive = false;
  cancelAnimationFrame(animationId);
  playWinSound();

  // Show victory next level button overlay
  const overlay = document.getElementById('game-instructions-overlay');
  overlay.innerHTML = `
    <i class="fa-solid fa-trophy" style="font-size: 2.2rem; color: #fbbf24; margin-bottom: 0.5rem; display: block;"></i>
    <h3 style="font-family: var(--font-heading); font-size: 1.1rem; font-weight: 800; margin-bottom: 0.25rem;">Level 1 Completed! 🎉</h3>
    <p>You caught 10 chillies! Ready for Level 2, Dhani Lanka?</p>
    <button id="btn-to-level-2" class="btn-primary" style="margin-top: 1.25rem; font-size: 0.8rem; padding: 0.8rem 1.2rem; pointer-events: auto;">GO TO LEVEL 2 <i class="fa-solid fa-arrow-right"></i></button>
  `;
  overlay.style.opacity = '1';
  overlay.style.pointerEvents = 'auto';

  // Disable default clicks on overlay parent
  overlay.parentElement.onclick = null;

  document.getElementById('btn-to-level-2').onclick = (e) => {
    e.stopPropagation();
    playTone(523.25, 'sine', 0.2, 0.15);
    transitionTo('screen-game', 'screen-memory');
  };
}

function failGame() {
  gameActive = false;
  cancelAnimationFrame(animationId);
  playExplosionSound();

  // Sassy prompt for restart
  const overlay = document.getElementById('game-instructions-overlay');
  overlay.innerHTML = `
    <i class="fa-solid fa-cloud-showers-heavy" style="font-size: 2.5rem; color: #ff3344; margin-bottom: 0.5rem; display: block;"></i>
    <h3 style="font-family: var(--font-heading); font-size: 1.1rem; font-weight: 800; margin-bottom: 0.25rem;">Oops, Dhani Lanka! 🌶️</h3>
    <p>You burnt the kitchen! But a special chilli never gives up!</p>
    <span style="font-size: 0.75rem; color: var(--accent-pink); font-weight: 800; display: inline-block; margin-top: 1.25rem; text-transform: uppercase; letter-spacing: 0.1em; animation: pulse-icon 1s infinite alternate;">Tap to try again</span>
  `;
  overlay.style.opacity = '1';
  overlay.style.pointerEvents = 'auto';

  // Enable click to restart
  overlay.parentElement.onclick = () => {
    startGame();
  };
}


// --- STAGE 1.5: SPICY MATCH (MEMORY CARD GAME) ---
let memoryCards = [];
let flippedCards = [];
let matchedPairsCount = 0;
let isMemoryGridBusy = false;

const memorySymbols = [
  'assets/memory1.jpeg', 'assets/memory1.jpeg',
  'assets/memory2.jpeg', 'assets/memory2.jpeg',
  'assets/memory3.jpeg', 'assets/memory3.jpeg',
  'assets/memory4.jpeg', 'assets/memory4.jpeg'
];

function startMemoryGame() {
  const grid = document.getElementById('memory-cards-grid');
  grid.innerHTML = '';
  flippedCards = [];
  matchedPairsCount = 0;
  isMemoryGridBusy = false;

  // Reset next button state
  document.getElementById('memory-next-container').style.display = 'none';
  document.getElementById('memory-bottom-spacer').style.display = 'block';
  document.getElementById('btn-shuffle-memory').style.display = 'inline-flex';

  // Shuffle symbols
  const shuffledSymbols = [...memorySymbols].sort(() => Math.random() - 0.5);

  shuffledSymbols.forEach((symbol, index) => {
    const card = document.createElement('div');
    card.className = 'memory-card';
    card.dataset.symbol = symbol;
    card.dataset.index = index;

    card.innerHTML = `
      <div class="memory-card-inner">
        <div class="memory-card-back"><i class="fa-solid fa-pepper-hot" style="font-size: 1.25rem;"></i></div>
        <div class="memory-card-front"><img src="${symbol}" alt="Anisha Photo"></div>
      </div>
    `;

    card.addEventListener('click', () => {
      handleCardFlip(card);
    });

    grid.appendChild(card);
  });
}

function handleCardFlip(card) {
  if (isMemoryGridBusy) return;
  if (card.classList.contains('flipped') || card.classList.contains('matched')) return;
  if (flippedCards.length >= 2) return;

  // Flip card
  card.classList.add('flipped');
  playTone(600, 'triangle', 0.15, 0.15); // Card flip audio note
  flippedCards.push(card);

  if (flippedCards.length === 2) {
    isMemoryGridBusy = true;
    const card1 = flippedCards[0];
    const card2 = flippedCards[1];

    if (card1.dataset.symbol === card2.dataset.symbol) {
      // Matched!
      setTimeout(() => {
        card1.classList.add('matched');
        card2.classList.add('matched');
        playTone(783.99, 'sine', 0.25, 0.15); // Match success note (G5)
        matchedPairsCount++;
        flippedCards = [];
        isMemoryGridBusy = false;

        if (matchedPairsCount === 4) {
          playWinSound();

          // Display the Next Level and Play Again buttons
          setTimeout(() => {
            const nextContainer = document.getElementById('memory-next-container');
            nextContainer.style.display = 'flex';
            document.getElementById('memory-bottom-spacer').style.display = 'none';
            // Shuffle button remains visible!

            document.getElementById('btn-to-level-3').onclick = () => {
              playTone(523.25, 'sine', 0.2, 0.15);
              transitionTo('screen-memory', 'screen-quiz');
            };

            document.getElementById('btn-restart-memory').onclick = () => {
              playTone(392, 'sine', 0.2, 0.15); // Play restart chime
              startMemoryGame();
            };
          }, 800);
        }
      }, 400);
    } else {
      // Not Matched!
      setTimeout(() => {
        card1.classList.remove('flipped');
        card2.classList.remove('flipped');
        playTone(220, 'sawtooth', 0.25, 0.1); // Match failure note (A3)
        flippedCards = [];
        isMemoryGridBusy = false;
      }, 1000);
    }
  }
}


// --- STAGE 2: SPICY QUIZ WITH DODGING BUTTON ---
const quizQuestions = [
  "তুমি কি পুরো মহাবিশ্বের সবচেয়ে কিউট ধানি লঙ্কা নাকি? 🌶️✨",
  "জানো কি, তুমি আমার জীবনে এমন ঝাল-মিষ্টি রং এনে দাও, যা কখনো পারবে না… 🌶️❤️",
  "প্রমিস করো না, তুমি সারাজীবন আমার এই মিষ্টি আর ঝাল ধানি লঙ্কা হয়েই থাকবে? 🥺💞",
  "তুমি কি আমার সাথে একটা সুপার ঘুরু ঘুরু যাবে? (Ice-cream কিন্তু আমার তরফ থেকে ) ☕🍦"
];

const sassyLines = [
  "Not an option! 😜",
  "Nice try, Dhani Lanka! 🌶️",
  "No way! Click Yes! ❤️",
  "Dodge! ⚡",
  "Denied! ❌",
  "Yes is right there! 👉",
  "Aha! Too slow! 🏃‍♀️",
  "Nope, try again! 💕"
];

let currentQuestionIndex = 0;
let noButtonDodgedCount = 0;

function startQuiz() {
  currentQuestionIndex = 0;
  noButtonDodgedCount = 0;
  displayQuestion();
  setupQuizButtons();
}

function displayQuestion() {
  const questionText = document.getElementById('quiz-question-text');
  const dots = document.querySelectorAll('.quiz-dot');

  // Fade transition question
  questionText.style.opacity = '0';
  setTimeout(() => {
    questionText.innerText = quizQuestions[currentQuestionIndex];
    questionText.style.opacity = '1';
  }, 250);

  // Update dots indicator
  dots.forEach((dot, idx) => {
    dot.className = 'quiz-dot';
    if (idx === currentQuestionIndex) {
      dot.className = 'quiz-dot active';
    } else if (idx < currentQuestionIndex) {
      dot.className = 'quiz-dot completed';
    }
  });

  // Reset the No button position
  resetNoButton();
}

function resetNoButton() {
  const btnNo = document.getElementById('btn-no');
  btnNo.classList.remove('dodge');
  btnNo.style.position = '';
  btnNo.style.top = '';
  btnNo.style.left = '';
  btnNo.style.transform = '';
  btnNo.innerText = "NO 😢";
}

function setupQuizButtons() {
  const btnYes = document.getElementById('btn-yes');
  const btnNo = document.getElementById('btn-no');
  const container = document.querySelector('.quiz-container');

  btnYes.onclick = () => {
    playTone(660, 'sine', 0.18, 0.15);
    setTimeout(() => playTone(880, 'sine', 0.25, 0.15), 60);

    currentQuestionIndex++;
    if (currentQuestionIndex < quizQuestions.length) {
      displayQuestion();
    } else {
      // Completed all questions!
      playWinSound();
      transitionTo('screen-quiz', 'screen-celebration');
    }
  };

  // Dodge function
  const dodgeNoButton = (e) => {
    // Make absolute if not already
    if (!btnNo.classList.contains('dodge')) {
      btnNo.classList.add('dodge');
    }

    // Get parent bounds
    const parentRect = container.getBoundingClientRect();
    const btnRect = btnNo.getBoundingClientRect();

    // Generate random positions (avoid edges and keep in center panel)
    const padding = 15;
    const maxX = parentRect.width - btnRect.width - padding * 2;
    const maxY = parentRect.height - btnRect.height - padding * 2;

    const randomX = Math.random() * maxX + padding;
    const randomY = Math.random() * maxY + padding;

    // Apply values relative to container origin
    btnNo.style.left = `${randomX}px`;
    btnNo.style.top = `${randomY}px`;

    // Sassy lines index cycle
    const randSassy = sassyLines[Math.floor(Math.random() * sassyLines.length)];
    btnNo.innerText = randSassy;

    // Show bubble
    showSassyBubble(randSassy);
    playDodgeSound();

    noButtonDodgedCount++;
    e.preventDefault();
  };

  // Mouse and touch move listeners
  btnNo.onmouseenter = dodgeNoButton;
  btnNo.onpointerenter = dodgeNoButton;
  btnNo.ontouchstart = dodgeNoButton;
  btnNo.ontouchmove = dodgeNoButton;
}

function showSassyBubble(text) {
  const bubble = document.getElementById('quiz-sassy-speech');
  bubble.innerText = text;
  bubble.classList.add('show');

  // Auto-hide bubble
  clearTimeout(bubble.timeout);
  bubble.timeout = setTimeout(() => {
    bubble.classList.remove('show');
  }, 1000);
}


// --- STAGE 3: CELEBRATION & LOVE CARD CUSTOMIZER ---
const flirtyLines = [
  "\"You are my favorite kind of spice — hot, cute, and absolutely addictive. 🌶️❤️\"",
  "\"They call you Dhani Lanka because you're small, spicy, and pack a punch that stole my heart. 🥰\"",
  "\"A life without you would be like food without spice — completely bland. Thank you for adding flavor to my world! 🌎✨\"",
  "\"Are you a chilli? Because you make my heart beat super fast and my face turn red. 😳🔥\"",
  "\"You might be small like a Dhani Lanka, but your impact on my life is massive. 💖🌶️\"",
  "\"My love for you is like a good spicy curry — warm, comforting, and it keeps me coming back for more! 🍛❤️\""
];

let flirtyIndex = 0;
let confettiActive = false;
let confettiParticles = [];
let cCanvas, cCtx;

function startCelebration() {
  flirtyIndex = 0;
  displayFlirtyLine();

  // Set up Confetti Canvas background
  setupConfettiCanvas();

  // Setup button events
  document.getElementById('btn-next-message').onclick = () => {
    flirtyIndex = (flirtyIndex + 1) % flirtyLines.length;
    displayFlirtyLine();
    playTone(523.25, 'sine', 0.15, 0.12);
  };

  document.getElementById('btn-restart').onclick = () => {
    playTone(392, 'sine', 0.2, 0.15);
    // Restart logic
    confettiActive = false;
    transitionTo('screen-celebration', 'screen-intro');
  };
}

function displayFlirtyLine() {
  const display = document.getElementById('flirty-line-display');
  display.style.opacity = '0';
  setTimeout(() => {
    display.innerText = flirtyLines[flirtyIndex];
    display.style.opacity = '1';
  }, 200);
}

// Confetti System
function setupConfettiCanvas() {
  cCanvas = document.getElementById('confetti-canvas');
  cCtx = cCanvas.getContext('2d');

  const container = document.getElementById('screen-celebration');
  cCanvas.width = container.clientWidth;
  cCanvas.height = container.clientHeight;

  confettiActive = true;
  confettiParticles = [];

  // Generate 80 particles
  for (let i = 0; i < 80; i++) {
    confettiParticles.push({
      x: Math.random() * cCanvas.width,
      y: Math.random() * cCanvas.height - cCanvas.height,
      r: Math.random() * 6 + 4,
      d: Math.random() * cCanvas.height,
      color: `hsl(${Math.random() * 360}, 90%, 65%)`,
      tilt: Math.random() * 10 - 5,
      tiltAngleIncremental: Math.random() * 0.07 + 0.02,
      tiltAngle: 0
    });
  }

  requestAnimationFrame(drawConfetti);
}

function drawConfetti() {
  if (!confettiActive || !cCtx) return;

  cCtx.clearRect(0, 0, cCanvas.width, cCanvas.height);

  confettiParticles.forEach((p, idx) => {
    p.tiltAngle += p.tiltAngleIncremental;
    p.y += (Math.cos(p.d) + 3 + p.r / 2) / 2;
    p.x += Math.sin(p.tiltAngle);
    p.tilt = Math.sin(p.tiltAngle - idx / 3) * 15;

    // If particle off bottom, reset to top
    if (p.y > cCanvas.height) {
      p.x = Math.random() * cCanvas.width;
      p.y = -20;
      p.tilt = Math.random() * 10 - 5;
    }

    cCtx.beginPath();
    cCtx.lineWidth = p.r / 2;
    cCtx.strokeStyle = p.color;
    cCtx.moveTo(p.x + p.tilt + p.r / 2, p.y);
    cCtx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
    cCtx.stroke();
  });

  requestAnimationFrame(drawConfetti);
}


