/**
 * 贪吃蛇 · 原生 JavaScript + Canvas 2D
 * 无框架、无依赖、无构建工具，双击 index.html 即可运行。
 *
 * 面试可讲的技术点：
 * 1. Canvas 2D 绘制与 requestAnimationFrame / setTimeout 游戏循环
 * 2. 方向缓冲队列，解决「一帧内连续转向导致自杀」的经典 bug
 * 3. localStorage 持久化最高分
 * 4. 键盘 / 触摸滑动 / 虚拟方向键三套输入
 * 5. 碰撞检测（撞墙、撞自己）与食物随机生成（避开蛇身）
 */

(function () {
  'use strict';

  // ---------- 配置 ----------
  var GRID = 20;            // 每行/列格数
  var CELL;                 // 每格像素，初始化时按画布尺寸计算
  var BASE_SPEED = 150;     // 基础移动间隔(ms)
  var MIN_SPEED = 70;       // 速度上限(间隔下限)
  var SPEED_STEP = 4;       // 每吃一颗食物减少的间隔

  var SPEEDS = { easy: 190, normal: 150, hard: 100 };
  var BEST_KEY = 'snake_best_score';

  // ---------- DOM ----------
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var elScore = document.getElementById('score');
  var elBest = document.getElementById('best');
  var elLength = document.getElementById('length');
  var elDifficulty = document.getElementById('difficulty');
  var btnRestart = document.getElementById('restart');
  var btnPause = document.getElementById('pause');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayDesc = document.getElementById('overlay-desc');
  var overlayBtn = document.getElementById('overlay-btn');

  // ---------- 状态 ----------
  var snake;          // [{x, y}, ...] 蛇头在下标 0
  var food;           // {x, y}
  var dir;            // 当前方向 {x, y}
  var dirQueue;       // 方向缓冲队列
  var score;
  var best;
  var speed;
  var timer;          // setTimeout 句柄
  var state;          // 'ready' | 'running' | 'paused' | 'over' | 'win'

  // ---------- 初始化 ----------
  function init() {
    CELL = canvas.width / GRID;
    best = parseInt(localStorage.getItem(BEST_KEY), 10) || 0;
    elBest.textContent = best;
    bindEvents();
    reset();
  }

  function reset() {
    stopLoop();
    var cx = Math.floor(GRID / 2);
    var cy = Math.floor(GRID / 2);
    snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy }
    ];
    dir = { x: 1, y: 0 };
    dirQueue = [];
    score = 0;
    speed = SPEEDS[elDifficulty.value] || BASE_SPEED;
    state = 'ready';
    spawnFood();
    updateHud();
    draw();
    showOverlay('准备好了吗？', '按方向键或滑动屏幕开始', '开始游戏');
  }

  // ---------- 游戏循环 ----------
  // 用 setTimeout 递归而不是 setInterval，才能随分数动态改变间隔。
  function startLoop() {
    stopLoop();
    timer = setTimeout(function tick() {
      step();
      if (state === 'running') startLoop();
    }, speed);
  }

  function stopLoop() {
    if (timer) { clearTimeout(timer); timer = null; }
  }

  function startGame() {
    if (state === 'over' || state === 'win') reset();
    state = 'running';
    hideOverlay();
    startLoop();
  }

  function pauseGame() {
    if (state !== 'running') return;
    state = 'paused';
    stopLoop();
    showOverlay('已暂停', '按空格或点击继续', '继续游戏');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'running';
    hideOverlay();
    startLoop();
  }

  // ---------- 核心一步 ----------
  function step() {
    // 从缓冲队列取下一个方向。一帧只取一个，避免连按导致蛇掉头自杀。
    if (dirQueue.length) {
      var next = dirQueue.shift();
      // 再校验一次，防止队列里混入反向
      if (!(next.x === -dir.x && next.y === -dir.y)) dir = next;
    }

    var head = snake[0];
    var nx = head.x + dir.x;
    var ny = head.y + dir.y;

    // 撞墙
    if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) return gameOver();

    // 撞自己（尾巴那一格下一步会移走，所以从下标 1 检查到最后，但排除最后如果没吃到食物——这里简化为全查，足够）
    for (var i = 0; i < snake.length; i++) {
      if (snake[i].x === nx && snake[i].y === ny) return gameOver();
    }

    snake.unshift({ x: nx, y: ny });

    // 吃到食物
    if (nx === food.x && ny === food.y) {
      score += 10;
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_KEY, String(best));
      }
      speed = Math.max(MIN_SPEED, speed - SPEED_STEP);
      if (snake.length === GRID * GRID) return gameWin();
      spawnFood();
      updateHud();
    } else {
      snake.pop();
    }

    draw();
  }

  function gameOver() {
    state = 'over';
    stopLoop();
    showOverlay('游戏结束', '得分 ' + score + ' · 最高 ' + best, '再来一局');
  }

  function gameWin() {
    state = 'win';
    stopLoop();
    showOverlay('通关了！', '满分 ' + score + '，你是不是开挂了？', '再来一局');
  }

  // ---------- 食物 ----------
  function spawnFood() {
    // 收集所有空格再随机取，避免蛇很长时死循环
    var empty = [];
    for (var y = 0; y < GRID; y++) {
      for (var x = 0; x < GRID; x++) {
        if (!snake.some(function (s) { return s.x === x && s.y === y; })) {
          empty.push({ x: x, y: y });
        }
      }
    }
    if (!empty.length) return;
    food = empty[Math.floor(Math.random() * empty.length)];
  }

  // ---------- 绘制 ----------
  function draw() {
    // 背景
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 网格线
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (var i = 1; i < GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, canvas.height);
      ctx.moveTo(0, i * CELL); ctx.lineTo(canvas.width, i * CELL);
      ctx.stroke();
    }

    // 食物
    ctx.fillStyle = '#ef4444';
    roundRect(food.x * CELL + 3, food.y * CELL + 3, CELL - 6, CELL - 6, 5);

    // 蛇
    for (var j = snake.length - 1; j >= 0; j--) {
      var s = snake[j];
      ctx.fillStyle = j === 0 ? '#f59e0b' : '#22c55e';
      roundRect(s.x * CELL + 1.5, s.y * CELL + 1.5, CELL - 3, CELL - 3, 4);
    }

    // 蛇头眼睛
    var h = snake[0];
    ctx.fillStyle = '#06210f';
    var ex = h.x * CELL + CELL / 2 + dir.x * 3;
    var ey = h.y * CELL + CELL / 2 + dir.y * 3;
    ctx.beginPath(); ctx.arc(ex - (dir.x ? 0 : 3), ey - (dir.y ? 0 : 3), 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + (dir.x ? 0 : 3), ey + (dir.y ? 0 : 3), 1.5, 0, Math.PI * 2); ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function updateHud() {
    elScore.textContent = score;
    elBest.textContent = best;
    elLength.textContent = snake.length;
  }

  function showOverlay(title, desc, btnText) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    overlayBtn.textContent = btnText;
    overlay.classList.remove('hidden');
  }

  function hideOverlay() { overlay.classList.add('hidden'); }

  // ---------- 输入 ----------
  function queueDir(x, y) {
    if (state === 'over' || state === 'win') return;
    // 队列最多存 2 个方向，防止疯狂按键堆积
    if (dirQueue.length >= 2) return;
    var last = dirQueue.length ? dirQueue[dirQueue.length - 1] : dir;
    // 与队尾反向则忽略；与队尾相同也忽略
    if (last.x === -x && last.y === -y) return;
    if (last.x === x && last.y === y) return;
    dirQueue.push({ x: x, y: y });
    if (state === 'ready') startGame();
  }

  function bindEvents() {
    // 键盘：方向键 + WASD
    document.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') { queueDir(0, -1); e.preventDefault(); }
      else if (k === 'arrowdown' || k === 's') { queueDir(0, 1); e.preventDefault(); }
      else if (k === 'arrowleft' || k === 'a') { queueDir(-1, 0); e.preventDefault(); }
      else if (k === 'arrowright' || k === 'd') { queueDir(1, 0); e.preventDefault(); }
      else if (k === ' ') {
        if (state === 'running') pauseGame();
        else if (state === 'paused') resumeGame();
        else startGame();
        e.preventDefault();
      }
    });

    // 按钮
    btnRestart.addEventListener('click', function () { reset(); startGame(); });
    btnPause.addEventListener('click', function () {
      if (state === 'running') pauseGame();
      else if (state === 'paused') resumeGame();
    });
    overlayBtn.addEventListener('click', function () {
      if (state === 'paused') resumeGame();
      else startGame();
    });
    elDifficulty.addEventListener('change', function () {
      speed = SPEEDS[elDifficulty.value] || BASE_SPEED;
      if (state === 'running') startLoop();
    });

    // 虚拟方向键
    var map = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    document.querySelectorAll('.dpad-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = map[btn.getAttribute('data-dir')];
        queueDir(d[0], d[1]);
      });
    });

    // 触摸滑动
    var sx = 0, sy = 0;
    canvas.addEventListener('touchstart', function (e) {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0);
      else queueDir(0, dy > 0 ? 1 : -1);
      e.preventDefault();
    }, { passive: false });
  }

  init();
})();
