// ==========================================
// 1. 全域變數宣告區
// ==========================================

// 存放無尾熊 GIF 圖片物件的字典
let gifs = {};

// 記錄每張 GIF 是否成功載入 (true = 已載入, false = 尚未放入檔案/載入失敗)
let gifLoaded = {
  sway: false,
  angry: false,
  study: false,
  hungry: false,
  full: false,
  toilet: false,
  adventure: false,
  happy: false,
  sleep: false
};

// 遊戲核心數值 (範圍皆為 0 ~ 100)
let stats = {
  hunger: 80,     // 飽食度：越低越餓，0 會生氣
  happiness: 80,  // 心情值：越低越無聊，0 會生氣
  energy: 80,     // 體力值：讀書與玩耍會消耗，睡覺會恢復
  bladder: 20,    // 如廁值：越高越急，100 會生氣
  iq: 0           // 智慧值：讀書完成後累積的成就數值
};

// 遊戲狀態控制變數
let currentState = 'idle';      // 目前狀態：'idle'(待機), 'studying'(讀書), 'eating'(吃飯), 'pooping'(廁所), 'playing'(冒險), 'happy_celebrate'(開心慶祝), 'sleeping'(睡覺)
let activityTimer = 0;          // 固定時間活動的剩餘秒數
let activityTotalTime = 0;      // 該活動的總秒數 (用來計算進度條)
let lastUpdateTime = 0;         // 上一次更新數值的時間戳記 (毫秒)
let statusMessage = "無尾熊正在樹枝上發呆..."; // 畫面上方的狀態提示文字

// 手機版面按鈕設定陣列 (在 setup 中初始化座標)
let actionButtons = [];
let cancelButton = {};
let wakeButton = {};

// ==========================================
// 2. p5.js 預載入階段 (對應你的「1」資料夾與中文檔名)
// ==========================================
function preload() {
  // 對應 VS Code 專案中「1」資料夾內的實際中文 GIF 檔名
  // 之後你把「冒險.gif」或「飢餓.gif」放進「1」資料夾後，就會自動載入！
  let gifPaths = {
    sway: '1/搖擺.gif',
    angry: '1/生氣.gif',
    study: '1/讀書.gif',
    hungry: '1/飢餓.gif',
    full: '1/吃飽.gif',
    toilet: '1/廁所.gif',
    adventure: '1/冒險.gif',
    happy: '1/開心.gif',
    sleep: '1/睡覺.gif'
  };

  // 逐一載入圖片，並設定成功與失敗的回呼函式
  for (let key in gifPaths) {
    gifs[key] = loadImage(
      gifPaths[key],
      // 成功載入時的回呼
      () => {
        gifLoaded[key] = true;
      },
      // 尚未放入檔案 (404) 時的回呼，切換為備援繪圖不卡死
      () => {
        gifLoaded[key] = false;
      }
    );
  }
}

// ==========================================
// 3. p5.js 初始化階段 (設定畫布與讀取存檔)
// ==========================================
function setup() {
  // 建立符合手機螢幕比例的畫布 (最大寬度限制 450px，高度佔滿螢幕)
  let canvasW = min(windowWidth, 450);
  let canvasH = windowHeight;
  createCanvas(canvasW, canvasH);

  // 初始化所有互動按鈕的座標與尺寸
  initButtons();

  // 從瀏覽器讀取上次的遊戲進度並計算離線時間
  loadGameAndCalculateOffline();

  // 記錄目前時間作為計時起點
  lastUpdateTime = millis();
}

// ==========================================
// 4. p5.js 主繪圖迴圈 (每秒執行約 60 次)
// ==========================================
function draw() {
  // 繪製柔和的森林系背景色
  background('#F4F8F3');

  // 1. 處理即時數值變化與活動倒數計時
  updateGameLogic();

  // 2. 繪製頂部狀態數值條 (飽食、心情、體力、如廁、智慧)
  drawStatusBars();

  // 3. 繪製中間無尾熊主舞台與對應的 GIF 動畫 (或備援畫面)
  drawKoalaStage();

  // 4. 繪製底部操作按鈕 (依據目前狀態顯示不同按鈕)
  drawBottomControls();
}

// ==========================================
// 5. 核心遊戲邏輯與時間計算
// ==========================================
function updateGameLogic() {
  // 取得目前程式執行的毫秒數
  let now = millis();
  // 計算距離上次更新經過了幾秒
  let dt = (now - lastUpdateTime) / 1000.0;

  // 每滿 1 秒執行一次數值演算與自動存檔
  if (dt >= 1.0) {
    // 依據目前是否正在睡覺，決定數值增減速率 (每秒變化量)
    if (currentState === 'sleeping') {
      stats.energy = constrain(stats.energy + 1.5, 0, 100);        // 睡覺時體力快速恢復
      stats.hunger = constrain(stats.hunger - 0.1, 0, 100);        // 睡覺時肚子餓得較慢
      stats.happiness = constrain(stats.happiness - 0.1, 0, 100);  // 睡覺時心情掉得較慢
      stats.bladder = constrain(stats.bladder + 0.1, 0, 100);      // 睡覺時尿意累積較慢
    } else {
      // 清醒時的即時自然消耗速率
      stats.hunger = constrain(stats.hunger - 0.25, 0, 100);
      stats.happiness = constrain(stats.happiness - 0.2, 0, 100);
      stats.energy = constrain(stats.energy - 0.15, 0, 100);
      stats.bladder = constrain(stats.bladder + 0.2, 0, 100);
    }

    // 處理「固定時間活動」的倒數計時 (讀書、吃飯、廁所、冒險、慶祝)
    if (activityTimer > 0) {
      activityTimer -= 1; // 剩餘時間減 1 秒

      // 當倒數歸零時，觸發活動完成結算
      if (activityTimer <= 0) {
        completeActivity();
      }
    }

    // 更新待機狀態下的提示文字
    if (currentState === 'idle') {
      updateIdleMessage();
    }

    // 自動將最新狀態存入 localStorage，防止玩家直接關閉網頁
    saveGame();

    // 重置計時器基準點
    lastUpdateTime = now;
  }
}

// 活動時間結束後的結算邏輯
function completeActivity() {
  if (currentState === 'studying') {
    // 讀書完成：智慧上升，但因為用腦過度「讀書完就會餓」，飽食度大幅下降
    stats.iq += 10;
    stats.hunger = constrain(stats.hunger - 35, 0, 100);
    stats.energy = constrain(stats.energy - 20, 0, 100);
    statusMessage = "讀完書變聰明了，但肚子好餓啊！";
    currentState = 'idle';

  } else if (currentState === 'eating') {
    // 吃飯完成：飽食度大增，但吃飽後「如廁值上升」，且進入開心慶祝狀態
    stats.hunger = constrain(stats.hunger + 45, 0, 100);
    stats.bladder = constrain(stats.bladder + 30, 0, 100);
    statusMessage = "吃得飽飽的！無尾熊好開心～";
    startTemporaryState('happy_celebrate', 4);

  } else if (currentState === 'pooping') {
    // 上廁所完成：清空如廁值，心情微幅上升
    stats.bladder = 0;
    stats.happiness = constrain(stats.happiness + 10, 0, 100);
    statusMessage = "上完廁所全身舒暢！";
    currentState = 'idle';

  } else if (currentState === 'playing') {
    // 出去冒險完成：心情大幅上升，消耗體力與飽食，進入開心慶祝
    stats.happiness = constrain(stats.happiness + 45, 0, 100);
    stats.energy = constrain(stats.energy - 25, 0, 100);
    stats.hunger = constrain(stats.hunger - 20, 0, 100);
    statusMessage = "冒險大成功！無尾熊超開心！";
    startTemporaryState('happy_celebrate', 4);

  } else if (currentState === 'happy_celebrate') {
    // 開心慶祝結束，自動回到待機狀態
    currentState = 'idle';
  }
}

// 啟動固定時間狀態的輔助函式
function startTemporaryState(newState, durationSeconds) {
  currentState = newState;
  activityTotalTime = durationSeconds;
  activityTimer = durationSeconds;
}

// ==========================================
// 6. 離線計算與本地存檔系統 (最多 8 小時)
// ==========================================
function saveGame() {
  // 將目前時間戳記、數值與狀態打包成物件
  let saveData = {
    timestamp: Date.now(),
    stats: stats,
    currentState: currentState,
    activityTimer: activityTimer,
    activityTotalTime: activityTotalTime
  };
  // 轉成 JSON 字串寫入瀏覽器本地儲存空間
  localStorage.setItem('koalaPetSave_v1', JSON.stringify(saveData));
}

function loadGameAndCalculateOffline() {
  // 嘗試讀取存檔
  let savedString = localStorage.getItem('koalaPetSave_v1');
  if (!savedString) return;

  let saveData = JSON.parse(savedString);
  stats = saveData.stats;
  currentState = saveData.currentState || 'idle';
  activityTimer = saveData.activityTimer || 0;
  activityTotalTime = saveData.activityTotalTime || 0;

  // 計算距離上次關閉網頁經過了幾秒
  let now = Date.now();
  let offlineSeconds = (now - saveData.timestamp) / 1000.0;

  // 規則限制：離線計算最多採計 8 小時 (8 * 3600 = 28800 秒)
  let maxOfflineSeconds = 8 * 3600;
  let effectiveSeconds = min(offlineSeconds, maxOfflineSeconds);

  if (effectiveSeconds > 5) {
    // 1. 先結算離線前尚未完成的固定時間活動
    if (activityTimer > 0) {
      if (effectiveSeconds >= activityTimer) {
        effectiveSeconds -= activityTimer;
        activityTimer = 0;
        completeActivity();
      } else {
        activityTimer -= floor(effectiveSeconds);
        effectiveSeconds = 0;
      }
    }

    // 2. 結算剩餘離線時間的數值變化 (離線時速率設為 0.1 倍)
    let offlineFactor = 0.1;
    if (currentState === 'sleeping') {
      stats.energy = constrain(stats.energy + effectiveSeconds * 1.5 * offlineFactor, 0, 100);
      stats.hunger = constrain(stats.hunger - effectiveSeconds * 0.1 * offlineFactor, 0, 100);
      stats.happiness = constrain(stats.happiness - effectiveSeconds * 0.1 * offlineFactor, 0, 100);
      stats.bladder = constrain(stats.bladder + effectiveSeconds * 0.1 * offlineFactor, 0, 100);
      statusMessage = "無尾熊還在呼呼大睡中...";
    } else {
      stats.hunger = constrain(stats.hunger - effectiveSeconds * 0.25 * offlineFactor, 0, 100);
      stats.happiness = constrain(stats.happiness - effectiveSeconds * 0.2 * offlineFactor, 0, 100);
      stats.energy = constrain(stats.energy - effectiveSeconds * 0.15 * offlineFactor, 0, 100);
      stats.bladder = constrain(stats.bladder + effectiveSeconds * 0.2 * offlineFactor, 0, 100);
      statusMessage = `歡迎回來！(已結算 ${floor(min(offlineSeconds, maxOfflineSeconds) / 60)} 分鐘離線時間)`;
    }
  }
}

// ==========================================
// 7. 畫面渲染：數值條、GIF 舞台與按鈕
// ==========================================

// 判斷無尾熊目前是否處於「生氣」條件 (疏於照顧或數值歸零)
function isKoalaAngry() {
  return (stats.hunger <= 0 || stats.happiness <= 0 || stats.energy <= 0 || stats.bladder >= 100);
}

// 更新待機狀態的提示文字
function updateIdleMessage() {
  if (isKoalaAngry()) {
    statusMessage = "無尾熊生氣了！快看看牠缺什麼！";
  } else if (stats.bladder >= 80) {
    statusMessage = "無尾熊扭來扭去，急著想上廁所！";
  } else if (stats.hunger < 30) {
    statusMessage = "肚子咕嚕咕嚕叫，無尾熊餓了！";
  } else if (stats.energy < 20) {
    statusMessage = "無尾熊眼皮好重，該讓牠睡覺囉～";
  } else if (stats.happiness < 30) {
    statusMessage = "無尾熊覺得好無聊，帶牠出去玩吧！";
  } else {
    statusMessage = "無尾熊心情很好，正在樹枝上搖擺～";
  }
}

// 繪製頂部狀態列
function drawStatusBars() {
  let padding = 16;
  let barW = (width - padding * 3) / 2;
  let barH = 14;

  // 繪製頂部白色卡片底板
  fill(255);
  noStroke();
  rect(10, 10, width - 20, 105, 16);

  // 繪製四項核心數值條
  drawSingleBar(padding, 22, barW, barH, "飽食", stats.hunger, '#FF9F43');
  drawSingleBar(padding * 2 + barW, 22, barW, barH, "心情", stats.happiness, '#FF6B81');
  drawSingleBar(padding, 52, barW, barH, "體力", stats.energy, '#2ED573');
  // 如廁值是「越高越危險」，所以顏色用警告紫紅色
  drawSingleBar(padding * 2 + barW, 52, barW, barH, "如廁", stats.bladder, '#A55EEA');

  // 繪製智慧值與狀態提示文字
  fill('#57606F');
  textSize(13);
  textAlign(LEFT, CENTER);
  text(`🎓 智慧值：${stats.iq}`, padding, 90);

  textAlign(RIGHT, CENTER);
  fill('#2F3542');
  textStyle(BOLD);
  text(statusMessage, width - padding, 90);
  textStyle(NORMAL);
}

// 繪製單一進度條的輔助函式
function drawSingleBar(x, y, w, h, label, value, barColor) {
  fill('#2F3542');
  textSize(12);
  textAlign(LEFT, CENTER);
  text(label, x, y + h / 2);

  let trackX = x + 32;
  let trackW = w - 32;

  // 進度條底槽
  fill('#DFE4EA');
  rect(trackX, y, trackW, h, 7);

  // 進度條實際數值填充
  fill(barColor);
  let fillW = map(value, 0, 100, 0, trackW);
  rect(trackX, y, fillW, h, 7);

  // 顯示數值百分比文字
  fill('#2F3542');
  textSize(10);
  textAlign(CENTER, CENTER);
  text(`${floor(value)}%`, trackX + trackW / 2, y + h / 2);
}

// 繪製中間無尾熊 GIF 舞台 (若 GIF 尚未放入則畫出備援無尾熊)
function drawKoalaStage() {
  let stageTop = 125;
  let stageBottom = height - 155;
  let stageH = stageBottom - stageTop;
  let stageW = width - 20;

  // 決定目前對應的 GIF 鍵名與中文狀態名稱
  let gifKey = 'sway';
  let stateLabel = '搖擺 (待機)';

  if (currentState === 'studying') {
    gifKey = 'study';
    stateLabel = '讀書中';
  } else if (currentState === 'eating') {
    gifKey = 'full';
    stateLabel = '吃飽中';
  } else if (currentState === 'pooping') {
    gifKey = 'toilet';
    stateLabel = '上廁所中';
  } else if (currentState === 'playing') {
    gifKey = 'adventure';
    stateLabel = '冒險中';
  } else if (currentState === 'happy_celebrate') {
    gifKey = 'happy';
    stateLabel = '好開心';
  } else if (currentState === 'sleeping') {
    gifKey = 'sleep';
    stateLabel = '睡覺中';
  } else {
    // 待機狀態下，依數值條件自動切換表情
    if (isKoalaAngry()) {
      gifKey = 'angry';
      stateLabel = '生氣了';
    } else if (stats.hunger < 30) {
      gifKey = 'hungry';
      stateLabel = '肚子餓';
    } else {
      gifKey = 'sway';
      stateLabel = '搖擺 (待機)';
    }
  }

  // 若 GIF 已成功載入，舞台底色配合你的 GIF 黑色背景設為純黑 (#000000)，讓畫面無縫融合；否則用白色底板
  if (gifLoaded[gifKey] && gifs[gifKey]) {
    fill('#000000');
  } else {
    fill(255);
  }
  stroke('#DCE7D9');
  strokeWeight(2);
  rect(10, stageTop, stageW, stageH, 20);
  noStroke();

  // 檢查該 GIF 是否已成功載入；若尚未放入檔案，改畫備援無尾熊
  if (gifLoaded[gifKey] && gifs[gifKey]) {
    let img = gifs[gifKey];
    // 依據 GIF 原始長寬比 (例如 16:9 或 1:1) 等比例縮放，避免無尾熊變形
    let availW = stageW - 24;
    let availH = stageH - 50;
    let imgRatio = img.width / img.height;
    let drawW = availW;
    let drawH = availW / imgRatio;

    // 若高度超出可用空間，改以高度為基準縮放
    if (drawH > availH) {
      drawH = availH;
      drawW = availH * imgRatio;
    }

    let gifX = 10 + (stageW - drawW) / 2;
    let gifY = stageTop + (stageH - drawH) / 2 - 10;
    image(img, gifX, gifY, drawW, drawH);
  } else {
    let centerY = stageTop + stageH / 2 - 10;
    drawPlaceholderKoala(width / 2, centerY, gifKey, stateLabel);
  }

  // 若正在進行「固定時間活動」，在下方繪製活動倒數進度條
  if (activityTimer > 0 && activityTotalTime > 0) {
    let progW = width * 0.65;
    let progH = 16;
    let progX = (width - progW) / 2;
    let progY = stageBottom - 32;

    fill('#E8F0E6');
    rect(progX, progY, progW, progH, 8);

    fill('#4CAF50');
    let currentProgW = map(activityTotalTime - activityTimer, 0, activityTotalTime, 0, progW);
    rect(progX, progY, currentProgW, progH, 8);

    fill('#2F3542');
    textSize(11);
    textAlign(CENTER, CENTER);
    text(`進行中... 剩餘 ${activityTimer} 秒`, width / 2, progY + progH / 2);
  }
}

// 當 GIF 尚未放好 (例如「冒險.gif」或「飢餓.gif」) 時的備援繪圖函式
function drawPlaceholderKoala(cx, cy, gifKey, stateLabel) {
  // 對應中文檔名對照表，方便提示你還缺哪一張
  let chineseNames = {
    sway: '搖擺',
    angry: '生氣',
    study: '讀書',
    hungry: '飢餓',
    full: '吃飽',
    toilet: '廁所',
    adventure: '冒險',
    happy: '開心',
    sleep: '睡覺'
  };

  // 讓備援無尾熊有輕微的呼吸/晃動動畫
  let wobble = sin(frameCount * 0.08) * 6;

  push();
  translate(cx + wobble, cy);

  // 兩側大耳朵
  fill('#8C9BA5');
  ellipse(-58, -42, 46, 46);
  ellipse(58, -42, 46, 46);
  fill('#DCE2E6');
  ellipse(-58, -42, 26, 26);
  ellipse(58, -42, 26, 26);

  // 無尾熊頭部
  fill('#9AAAB5');
  ellipse(0, 0, 118, 104);

  // 大鼻子
  fill('#3A404A');
  ellipse(0, 6, 26, 34);

  // 眼睛依狀態改變表情
  fill('#2F3542');
  if (gifKey === 'sleep') {
    stroke('#2F3542');
    strokeWeight(3);
    line(-34, -10, -18, -10);
    line(18, -10, 34, -10);
    noStroke();
  } else if (gifKey === 'happy' || gifKey === 'full') {
    stroke('#2F3542');
    strokeWeight(3);
    noFill();
    arc(-26, -8, 16, 12, PI, TWO_PI);
    arc(26, -8, 16, 12, PI, TWO_PI);
    noStroke();
  } else {
    circle(-26, -10, 12);
    circle(26, -10, 12);
    fill(255);
    circle(-28, -12, 4);
    circle(24, -12, 4);
  }

  // 提示目前狀態與缺少的中文 GIF 檔名
  fill('#2F3542');
  textSize(15);
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  text(`🐨 狀態：${stateLabel}`, 0, 74);

  fill('#E74C3C');
  textSize(11);
  textStyle(NORMAL);
  text(`尚未放入 1/${chineseNames[gifKey]}.gif (已啟用預覽模式)`, 0, 96);

  pop();
}

// 初始化底部按鈕座標
function initButtons() {
  let btnAreaY = height - 140;
  let btnH = 54;
  let gap = 10;
  let margin = 12;

  // 待機狀態下的 5 個主功能按鈕 (上排 3 個，下排 2 個)
  let topBtnW = (width - margin * 2 - gap * 2) / 3;
  let botBtnW = (width - margin * 2 - gap) / 2;

  actionButtons = [
    { id: 'feed', label: '🌿 餵食', x: margin, y: btnAreaY, w: topBtnW, h: btnH, color: '#FF9F43' },
    { id: 'study', label: '📚 讀書', x: margin + topBtnW + gap, y: btnAreaY, w: topBtnW, h: btnH, color: '#54A0FF' },
    { id: 'toilet', label: '🚽 廁所', x: margin + (topBtnW + gap) * 2, y: btnAreaY, w: topBtnW, h: btnH, color: '#A55EEA' },
    { id: 'play', label: '🎒 出去玩', x: margin, y: btnAreaY + btnH + gap, w: botBtnW, h: btnH, color: '#FF6B81' },
    { id: 'sleep', label: '💤 睡覺', x: margin + botBtnW + gap, y: btnAreaY + btnH + gap, w: botBtnW, h: btnH, color: '#576574' }
  ];

  // 活動進行中的「中途取消」按鈕
  cancelButton = {
    label: '✖ 取消目前活動',
    x: margin + 20,
    y: btnAreaY + 25,
    w: width - (margin + 20) * 2,
    h: 60,
    color: '#EE5253'
  };

  // 睡覺狀態下的「起床」按鈕
  wakeButton = {
    label: '☀️ 叫無尾熊起床',
    x: margin + 20,
    y: btnAreaY + 25,
    w: width - (margin + 20) * 2,
    h: 60,
    color: '#FECA57'
  };
}

// 繪製底部控制區
function drawBottomControls() {
  if (currentState === 'sleeping') {
    drawSingleButton(wakeButton, '#2F3542');
  } else if (activityTimer > 0) {
    drawSingleButton(cancelButton, '#FFFFFF');
  } else {
    for (let btn of actionButtons) {
      drawSingleButton(btn, '#FFFFFF');
    }
  }
}

// 繪製單一按鈕外觀
function drawSingleButton(btn, textColor) {
  fill(btn.color);
  noStroke();
  rect(btn.x, btn.y, btn.w, btn.h, 14);

  fill(textColor);
  textSize(16);
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  text(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  textStyle(NORMAL);
}

// ==========================================
// 8. 觸控與滑鼠點擊互動處理
// ==========================================
function mousePressed() {
  // 1. 睡覺狀態：偵測是否點擊「起床」
  if (currentState === 'sleeping') {
    if (isInside(mouseX, mouseY, wakeButton)) {
      currentState = 'idle';
      statusMessage = "早安！無尾熊伸了個懶腰起床了！";
      saveGame();
    }
    return;
  }

  // 2. 活動進行中：偵測是否點擊「中途取消」
  if (activityTimer > 0) {
    if (isInside(mouseX, mouseY, cancelButton)) {
      activityTimer = 0;
      activityTotalTime = 0;
      currentState = 'idle';
      statusMessage = "活動已中途取消，回到樹枝上休息。";
      saveGame();
    }
    return;
  }

  // 3. 待機狀態：偵測 5 個主功能按鈕點擊
  for (let btn of actionButtons) {
    if (isInside(mouseX, mouseY, btn)) {
      handleActionClick(btn.id);
      return;
    }
  }

  // 4. 彩蛋互動：待機時直接點擊無尾熊，摸摸牠增加一點心情
  if (mouseY > 130 && mouseY < height - 160 && currentState === 'idle') {
    if (!isKoalaAngry()) {
      stats.happiness = constrain(stats.happiness + 3, 0, 100);
      statusMessage = "你摸了摸無尾熊，牠開心地晃了晃耳朵！";
      saveGame();
    } else {
      statusMessage = "無尾熊正在生氣，現在不想被摸！";
    }
  }
}

// 處理各項指令的觸發條件與限制
function handleActionClick(actionId) {
  if (actionId === 'feed') {
    if (stats.hunger >= 95) {
      statusMessage = "無尾熊已經吃太飽了，吃不下囉！";
      return;
    }
    statusMessage = "無尾熊正在大口吃尤加利葉...";
    startTemporaryState('eating', 5);

  } else if (actionId === 'toilet') {
    if (stats.bladder <= 10) {
      statusMessage = "無尾熊現在還不想上廁所喔！";
      return;
    }
    statusMessage = "無尾熊正在專心上廁所...";
    startTemporaryState('pooping', 5);

  } else if (actionId === 'sleep') {
    currentState = 'sleeping';
    statusMessage = "無尾熊抱著樹枝睡著了... (點擊下方按鈕起床)";

  } else if (actionId === 'study') {
    if (isKoalaAngry()) {
      statusMessage = "無尾熊正在生氣，不肯乖乖讀書！";
      return;
    }
    if (stats.energy < 25 || stats.hunger < 35) {
      statusMessage = "太累或太餓了，沒辦法專心讀書！";
      return;
    }
    statusMessage = "無尾熊戴上眼鏡認真讀書中...";
    startTemporaryState('studying', 15);

  } else if (actionId === 'play') {
    if (isKoalaAngry()) {
      statusMessage = "無尾熊正在生氣，不想出門玩！";
      return;
    }
    if (stats.energy < 25 || stats.hunger < 25) {
      statusMessage = "體力或飽食度不足，沒力氣出去冒險！";
      return;
    }
    statusMessage = "無尾熊背上小背包出門冒險去！";
    startTemporaryState('playing', 15);
  }

  // 每次點擊按鈕後立刻存檔
  saveGame();
}

// 判斷點擊座標是否在按鈕矩形範圍內的輔助函式
function isInside(px, py, btn) {
  return px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h;
}

// 當手機旋轉或視窗大小改變時，自動調整畫布與按鈕位置
function windowResized() {
  let canvasW = min(windowWidth, 450);
  let canvasH = windowHeight;
  resizeCanvas(canvasW, canvasH);
  initButtons();
}