const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', () => {
  resizeCanvas();
  state.hero.x = Math.max(60, Math.min(canvas.width - 60, state.hero.x || canvas.width*.45));
  state.hero.y = Math.max(90, Math.min(canvas.height - 80, state.hero.y || canvas.height*.55));
  arenaCache = null;
});
resizeCanvas();


const art = {
  background: new Image(),
  hero: new Image()
};
art.background.src = 'assets/linh-tuyen-forest-bg.jpg';
art.hero.src = 'assets/hero-linh-tuyen.png';

const assets = {
  bg: new Image(),
  charSheet: new Image(),
  mobSheet: new Image()
};
assets.bg.src = 'assets/map_bg.png';
assets.charSheet.src = 'assets/char_sheet.png';
assets.mobSheet.src = 'assets/mob_ui_sheet.png';

function createCleanSprites(img, cols, rows, bgRGB = [26, 26, 46], threshold = 48) {
  const off = document.createElement('canvas');
  off.width = img.width;
  off.height = img.height;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0);
  const imgData = octx.getImageData(0, 0, off.width, off.height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - bgRGB[0];
    const dg = d[i + 1] - bgRGB[1];
    const db = d[i + 2] - bgRGB[2];
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist < threshold) {
      d[i + 3] = Math.max(0, Math.min(255, ((dist - threshold * 0.45) / (threshold * 0.55)) * 255));
    }
  }
  octx.putImageData(imgData, 0, 0);

  const cellW = Math.floor(off.width / cols);
  const cellH = Math.floor(off.height / rows);
  const frames = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fCanvas = document.createElement('canvas');
      fCanvas.width = cellW;
      fCanvas.height = cellH;
      fCanvas.getContext('2d').drawImage(off, c * cellW, r * cellH, cellW, cellH, 0, 0, cellW, cellH);
      frames.push(fCanvas);
    }
  }
  return frames;
}

let charFrames = [];
let mobFrames = [];

assets.charSheet.onload = () => {
  charFrames = createCleanSprites(assets.charSheet, 2, 2);
};
assets.mobSheet.onload = () => {
  mobFrames = createCleanSprites(assets.mobSheet, 2, 2);
};

const state = {
  running: false,
  paused: false,
  auto: true,
  skillQueue: 0,
  skillChoiceOpen: false,
  wave: 1,
  maxWaves: 15,
  timer: 156,
  gold: 1285400,
  gem: 6890,
  kills: 0,
  potions: 99,
  hero: {
    x: 0,
    y: 0,
    hp: 152640,
    maxHp: 152640,
    atk: 24780,
    def: 12460,
    critRate: 0.185,
    critDmg: 1.65,
    speed: 230,
    lifesteal: 0.10,
    level: 58,
    exp: 37.25,
    cp: 238790,
    facing: 1,
    pose: 0,
    poseTimer: 0,
    atkCooldown: 0,
    shieldTimer: 0
  },
  skills: [
    { name: 'Kiếm Khí Trảm', cd: 3.0, curCd: 0 },
    { name: 'Vạn Kiếm Quy Tông', cd: 5.0, curCd: 0 },
    { name: 'Hộ Thể Linh Thuẫn', cd: 8.0, curCd: 0 },
    { name: 'Thiên Quang Tuyệt Kỹ', cd: 12.0, curCd: 0 }
  ],
  enemies: [],
  projectiles: [],
  drops: [],
  floatingTexts: []
};

const input = { dx: 0, dy: 0 };
const keys = {};
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

const joyZone = document.getElementById('joystick-zone');
const joyStick = document.getElementById('joystick-stick');
let joyTouchId = null;

joyZone.addEventListener('touchstart', e => {
  e.preventDefault();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  updateJoystick(t.clientX, t.clientY);
});
joyZone.addEventListener('touchmove', e => {
  e.preventDefault();
  for (let t of e.changedTouches) {
    if (t.identifier === joyTouchId) updateJoystick(t.clientX, t.clientY);
  }
});
joyZone.addEventListener('touchend', e => {
  for (let t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      input.dx = 0;
      input.dy = 0;
      joyStick.style.transform = 'translate(0px, 0px)';
    }
  }
});

function updateJoystick(cx, cy) {
  const rect = document.getElementById('joystick-base').getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let vx = cx - centerX;
  let vy = cy - centerY;
  const maxR = 38;
  const dist = Math.hypot(vx, vy);
  if (dist > maxR) {
    vx = (vx / dist) * maxR;
    vy = (vy / dist) * maxR;
  }
  joyStick.style.transform = `translate(${vx}px, ${vy}px)`;
  input.dx = vx / maxR;
  input.dy = vy / maxR;
}

document.getElementById('btnAuto').onclick = function () {
  state.auto = !state.auto;
  this.classList.toggle('active', state.auto);
};

document.getElementById('btnPotion').onclick = () => {
  if (state.potions > 0 && state.hero.hp < state.hero.maxHp) {
    state.potions--;
    const heal = Math.floor(state.hero.maxHp * 0.35);
    state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + heal);
    spawnFloatingText(state.hero.x, state.hero.y - 45, `+${heal.toLocaleString()}`, '#66bb6a');
    document.getElementById('potionCount').textContent = state.potions;
  }
};

document.getElementById('btnNormalAtk').onclick = () => performSlash();
document.querySelectorAll('.skill-btn[data-skill]').forEach(btn => {
  btn.onclick = () => castSkill(Number(btn.dataset.skill));
});
document.getElementById('btnOpenCharMenu').onclick = () => openModal('nhan-vat');

function startGame() {
  document.getElementById('startOverlay').classList.add('hidden');
  state.hero.x = canvas.width * 0.45;
  state.hero.y = canvas.height * 0.55;
  state.paused=false;state.skillQueue=0;state.skillChoiceOpen=false;
  document.getElementById('levelUpOverlay').classList.add('hidden');
  state.running = true;
  spawnWave(state.wave);
}

function spawnWave(w) {
  const count = 6 + w * 2;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    const radius = Math.max(170, Math.min(canvas.width, canvas.height) * 0.42);
    const isBoar = i % 2 === 0;
    const ex = Math.max(38, Math.min(canvas.width - 38, state.hero.x + Math.cos(angle) * radius));
    const ey = Math.max(80, Math.min(canvas.height - 45, state.hero.y + Math.sin(angle) * radius));
    state.enemies.push({ x: ex, y: ey,
      type: isBoar ? 0 : 1,
      hp: (isBoar ? 45000 : 32000) * (1 + w * 0.15),
      maxHp: (isBoar ? 45000 : 32000) * (1 + w * 0.15),
      speed: isBoar ? 78 : 65,
      atk: 2600 + w * 350,
      hitFlash: 0
    });
  }
}

function performSlash() {
  const h = state.hero;
  if (h.atkCooldown > 0) return;
  h.atkCooldown = 0.45;
  h.pose = 2;
  h.poseTimer = 0.28;

  state.projectiles.push({
    x: h.x, y: h.y, vx: 0, vy: 0,
    radius: 92, dmgMult: 1.15, life: 0.12, type: 'slash'
  });
}

function castSkill(idx) {
  const sk = state.skills[idx];
  if (!sk || sk.curCd > 0) return;
  sk.curCd = sk.cd;
  const h = state.hero;

  if (idx === 0) {
    h.pose = 2; h.poseTimer = 0.35;
    for (let a = -0.35; a <= 0.35; a += 0.35) {
      state.projectiles.push({
        x: h.x, y: h.y,
        vx: Math.cos(a) * h.facing * 520,
        vy: Math.sin(a) * 520,
        radius: 45, dmgMult: 1.8, life: 0.9, type: 'wave'
      });
    }
  } else if (idx === 1) {
    h.pose = 3; h.poseTimer = 0.45;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      state.projectiles.push({
        x: h.x, y: h.y,
        vx: Math.cos(ang) * 380,
        vy: Math.sin(ang) * 380,
        radius: 40, dmgMult: 2.1, life: 1.1, type: 'blade'
      });
    }
  } else if (idx === 2) {
    h.shieldTimer = 4.0;
    spawnFloatingText(h.x, h.y - 50, 'Hộ Thể Linh Thuẫn!', '#4fc3f7');
  } else if (idx === 3) {
    h.pose = 3; h.poseTimer = 0.6;
    state.projectiles.push({
      x: h.x, y: h.y, vx: 0, vy: 0,
      radius: 210, dmgMult: 3.5, life: 0.55, type: 'ult'
    });
    spawnFloatingText(h.x, h.y - 60, 'THIÊN QUANG PHÁ TRẬN!', '#ffd54f');
  }
}

function spawnFloatingText(x, y, text, color = '#ffe082', scale = 1) {
  state.floatingTexts.push({ x, y, text, color, scale, life: 0.85 });
}

function damageEnemy(enemy, mult) {
  const h = state.hero;
  const isCrit = Math.random() < h.critRate;
  let dmg = Math.floor(h.atk * mult * (0.92 + Math.random() * 0.16));
  if (isCrit) dmg = Math.floor(dmg * h.critDmg);

  enemy.hp -= dmg;
  enemy.hitFlash = 0.12;
  spawnFloatingText(
    enemy.x + (Math.random() - 0.5) * 24,
    enemy.y - 30,
    isCrit ? `-${dmg.toLocaleString()}!` : `-${dmg.toLocaleString()}`,
    isCrit ? '#ffca28' : '#ffffff',
    isCrit ? 1.25 : 1
  );

  const heal = Math.floor(dmg * h.lifesteal * 0.05);
  h.hp = Math.min(h.maxHp, h.hp + heal);

  if (enemy.hp <= 0) {
    state.kills++;
    state.gold += 350;
    h.exp += 1.4;
    while (h.exp >= 100) {
      h.exp -= 100;
      h.level++;
      h.atk += 1200;
      h.maxHp += 5000;
      h.hp = h.maxHp;
      h.cp += 8500;
      state.skillQueue++;
      spawnFloatingText(h.x, h.y - 65, 'THĂNG CẤP!', '#ffd54f', 1.3);
    }
    if (Math.random() < 0.25) {
      state.drops.push({ x: enemy.x, y: enemy.y, life: 15 });
    }
  }
}

let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  try { update(dt); render(); }
  catch (err) { console.error('[Thung Lung Linh Tuyen] Game loop error:', err); }
  finally { requestAnimationFrame(gameLoop); }
}

function update(dt) {
  if (!state.running || state.paused) return;
  const h = state.hero;

  state.timer = Math.max(0, state.timer - dt);
  if (h.atkCooldown > 0) h.atkCooldown -= dt;
  if (h.shieldTimer > 0) h.shieldTimer -= dt;
  if (h.poseTimer > 0) {
    h.poseTimer -= dt;
    if (h.poseTimer <= 0) h.pose = 0;
  }

  state.skills.forEach((sk, i) => {
    const mask = document.getElementById(`cd${i}`);
    if (sk.curCd > 0) {
      sk.curCd = Math.max(0, sk.curCd - dt);
      mask.style.opacity = 1;
      mask.textContent = sk.curCd.toFixed(1);
    } else {
      mask.style.opacity = 0;
    }
  });

  let mx = input.dx;
  let my = input.dy;
  if (keys['w'] || keys['arrowup']) my -= 1;
  if (keys['s'] || keys['arrowdown']) my += 1;
  if (keys['a'] || keys['arrowleft']) mx -= 1;
  if (keys['d'] || keys['arrowright']) mx += 1;

  let nearest = null;
  let minDist = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - h.x, e.y - h.y);
    if (d < minDist) { minDist = d; nearest = e; }
  }

  if (state.auto && mx === 0 && my === 0 && nearest) {
    const dist = Math.hypot(nearest.x - h.x, nearest.y - h.y);
    if (dist > 115) {
      mx = (nearest.x - h.x) / dist;
      my = (nearest.y - h.y) / dist;
    } else if (dist < 65) {
      mx = -(nearest.x - h.x) / dist * 0.6;
      my = -(nearest.y - h.y) / dist * 0.6;
    }
    if (dist < 220) {
      h.facing = nearest.x >= h.x ? 1 : -1;
      performSlash();
      for (let i = 0; i < state.skills.length; i++) {
        if (state.skills[i].curCd <= 0) { castSkill(i); break; }
      }
    }
  }

  const len = Math.hypot(mx, my);
  if (len > 0.05) {
    mx /= Math.max(1, len);
    my /= Math.max(1, len);
    h.x = Math.max(60, Math.min(canvas.width - 60, h.x + mx * h.speed * dt));
    h.y = Math.max(90, Math.min(canvas.height - 80, h.y + my * h.speed * dt));
    if (Math.abs(mx) > 0.1) h.facing = mx > 0 ? 1 : -1;
    if (h.poseTimer <= 0) h.pose = 1;
  } else if (h.poseTimer <= 0) {
    h.pose = 0;
  }

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    for (const e of state.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < p.radius + 26) {
        if (!p.hitSet) p.hitSet = new Set();
        if (!p.hitSet.has(e)) {
          p.hitSet.add(e);
          damageEnemy(e, p.dmgMult);
        }
      }
    }
    if (p.life <= 0) state.projectiles.splice(i, 1);
  }

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hp <= 0) {
      state.enemies.splice(i, 1);
      continue;
    }
    if (e.hitFlash > 0) e.hitFlash -= dt;
    const dx = h.x - e.x;
    const dy = h.y - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 34) {
      e.x += (dx / Math.max(.001,dist)) * e.speed * dt;
      e.y += (dy / Math.max(.001,dist)) * e.speed * dt;
    } else if (h.shieldTimer <= 0) {
      const taken = Math.max(100, (e.atk - h.def * 0.15) * dt);
      h.hp = Math.max(0, h.hp - taken);
    }
  }

  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    d.life -= dt;
    if (Math.hypot(d.x - h.x, d.y - h.y) < 55) {
      state.gem += 25;
      state.gold += 5000;
      spawnFloatingText(h.x, h.y - 45, '+25 KNB & +5,000 Vàng', '#ffd54f');
      state.drops.splice(i, 1);
    } else if (d.life <= 0) {
      state.drops.splice(i, 1);
    }
  }

  if (state.enemies.length === 0) {
    if (state.wave < state.maxWaves) {
      state.wave++;
      spawnWave(state.wave);
      spawnFloatingText(h.x, h.y - 70, `ĐỢT ${state.wave} XUẤT HIỆN!`, '#ffca28', 1.2);
    } else {
      state.wave = 1;
      spawnWave(1);
    }
  }

  if (h.hp <= 0) {
    h.hp = h.maxHp;
    spawnFloatingText(h.x, h.y - 60, 'Hồi Sinh Đan Kích Hoạt!', '#66bb6a', 1.2);
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y -= 42 * dt;
    ft.life -= dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  updateHUD();
  if(state.skillQueue>0&&!state.skillChoiceOpen)showLevelUpChoices();
}


const levelUpOptions = [
  {id:'atk',name:'Kiếm Tâm',desc:'Công kích +12%',apply(){state.hero.atk=Math.round(state.hero.atk*1.12);}},
  {id:'hp',name:'Hộ Thể',desc:'Sinh lực tối đa +15%, hồi đầy máu',apply(){state.hero.maxHp=Math.round(state.hero.maxHp*1.15);state.hero.hp=state.hero.maxHp;}},
  {id:'speed',name:'Thân Pháp',desc:'Tốc độ di chuyển +10%',apply(){state.hero.speed*=1.10;}},
  {id:'crit',name:'Bạo Kích',desc:'Tỷ lệ chí mạng +3%',apply(){state.hero.critRate=Math.min(.65,state.hero.critRate+.03);}},
  {id:'def',name:'Kim Cang',desc:'Phòng ngự +12%',apply(){state.hero.def=Math.round(state.hero.def*1.12);}},
  {id:'cooldown',name:'Lưu Quang',desc:'Giảm hồi chiêu kỹ năng 8%',apply(){state.skills.forEach(s=>s.cd=Math.max(2,s.cd*.92));}}
];
function showLevelUpChoices(){
  if(!state.running||state.skillChoiceOpen||state.skillQueue<=0)return;
  state.paused=true;state.skillChoiceOpen=true;
  const panel=document.getElementById('levelUpOverlay');
  const host=document.getElementById('levelUpChoices');
  const picks=[...levelUpOptions].sort(()=>Math.random()-.5).slice(0,3);
  host.innerHTML=picks.map(o=>`<div class="level-choice"><strong>${o.name}</strong><small>${o.desc}</small><button type="button" data-level-choice="${o.id}">Chọn bí pháp</button></div>`).join('');
  panel.classList.remove('hidden');panel.style.display='flex';
}
document.getElementById('levelUpChoices').addEventListener('click',e=>{
  const btn=e.target.closest('[data-level-choice]');
  if(!btn||!state.skillChoiceOpen)return;
  const opt=levelUpOptions.find(o=>o.id===btn.dataset.levelChoice);if(!opt)return;
  opt.apply();state.skillQueue=Math.max(0,state.skillQueue-1);state.skillChoiceOpen=false;
  const panel=document.getElementById('levelUpOverlay');panel.classList.add('hidden');panel.style.display='none';
  updateHUD();
  if(state.skillQueue>0)showLevelUpChoices();else state.paused=false;
});

function updateHUD() {
  const h = state.hero;
  document.getElementById('uiLevel').textContent = h.level;
  document.getElementById('uiCP').textContent = h.cp.toLocaleString();
  document.getElementById('hpFill').style.width = `${(h.hp / h.maxHp) * 100}%`;
  document.getElementById('hpText').textContent = `${Math.floor(h.hp).toLocaleString()} / ${h.maxHp.toLocaleString()}`;
  document.getElementById('expFill').style.width = `${h.exp}%`;
  document.getElementById('expText').textContent = `EXP ${h.exp.toFixed(2)}%`;
  document.getElementById('uiWave').textContent = state.wave;
  const mins = String(Math.floor(state.timer / 60)).padStart(2, '0');
  const secs = String(Math.floor(state.timer % 60)).padStart(2, '0');
  document.getElementById('uiTimer').textContent = `${mins}:${secs}`;
  document.getElementById('uiGold').textContent = state.gold.toLocaleString();
  document.getElementById('uiGem').textContent = state.gem.toLocaleString();
  document.getElementById('qWaveProg').textContent = `Tiến độ: ${state.wave}/15`;
  document.getElementById('qKillProg').textContent = `Diệt quái (${state.kills}/500)`;
}


let arenaCache=null;
function buildArena(){
 const bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;const c=bg.getContext('2d');const w=bg.width,h=bg.height;
 const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1c493d');g.addColorStop(.55,'#28634b');g.addColorStop(1,'#163d37');c.fillStyle=g;c.fillRect(0,0,w,h);
 c.save();c.lineCap='round';c.lineJoin='round';c.strokeStyle='#b8aa83';c.lineWidth=Math.max(54,w*.075);c.beginPath();c.moveTo(-40,h*.67);c.bezierCurveTo(w*.24,h*.54,w*.35,h*.33,w*.56,h*.47);c.bezierCurveTo(w*.74,h*.58,w*.82,h*.74,w+40,h*.55);c.stroke();c.strokeStyle='rgba(70,65,49,.55)';c.lineWidth=3;c.stroke();c.restore();
 c.fillStyle='#176c78';c.beginPath();c.ellipse(w*.86,h*.78,w*.16,h*.13,-.2,0,Math.PI*2);c.fill();c.strokeStyle='#69b9b5';c.lineWidth=5;c.stroke();
 let seed=431;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<180;i++){const x=rnd()*w,y=rnd()*h;c.fillStyle=i%3?'rgba(9,40,35,.28)':'rgba(111,147,91,.22)';c.beginPath();c.ellipse(x,y,5+rnd()*18,3+rnd()*10,rnd()*3,0,Math.PI*2);c.fill();}
 for(let i=0;i<70;i++){const x=rnd()*w,y=rnd()*h;c.fillStyle=['#d4b1d1','#f2c7a0','#f3d66c'][i%3];c.beginPath();c.arc(x,y,1.5+rnd()*2.2,0,Math.PI*2);c.fill();}
 for(let i=0;i<34;i++){const x=rnd()*w,y=rnd()*h;c.fillStyle='#61766a';c.beginPath();c.ellipse(x,y,5+rnd()*9,3+rnd()*5,rnd(),0,Math.PI*2);c.fill();c.strokeStyle='rgba(220,220,190,.25)';c.stroke();}
 return bg;
}
function drawArena(){
  const w=canvas.width,h=canvas.height;
  if(art.background.complete && art.background.naturalWidth){
    const iw=art.background.naturalWidth,ih=art.background.naturalHeight;
    const scale=Math.max(w/iw,h/ih),sw=w/scale,sh=h/scale;
    const sx=(iw-sw)/2,sy=(ih-sh)/2;
    ctx.drawImage(art.background,sx,sy,sw,sh,0,0,w,h);
    const shade=ctx.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'rgba(5,18,20,.10)');shade.addColorStop(1,'rgba(4,20,18,.30)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
  }else{
    ctx.fillStyle='#183f35';ctx.fillRect(0,0,w,h);
  }
}
function drawCreature(e){
  ctx.save();
  const bob=Math.sin(performance.now()/170+e.x)*3;
  ctx.translate(e.x,e.y+bob);
  ctx.fillStyle='rgba(0,0,0,.28)';
  ctx.beginPath();ctx.ellipse(0,18,25,9,0,0,Math.PI*2);ctx.fill();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='46px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
  ctx.fillText(e.type===0?'🐺':'🐗',0,0);
  ctx.restore();
}
function drawHero(){
  const h=state.hero;
  ctx.save();
  const bob=Math.sin(performance.now()/145)*3;
  ctx.translate(h.x,h.y+bob);
  if(h.shieldTimer>0){
    ctx.save();ctx.strokeStyle='rgba(80,205,255,.85)';ctx.lineWidth=4;
    ctx.shadowColor='#36cfff';ctx.shadowBlur=18;
    ctx.beginPath();ctx.arc(0,0,48,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(art.hero.complete && art.hero.naturalWidth){
    const facing=(h.facing||1)<0?-1:1;
    ctx.scale(facing,1);
    ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=12;ctx.shadowOffsetY=6;
    ctx.drawImage(art.hero,-49,-76,98,124);
  }else{
    ctx.fillStyle='#e9d6c4';ctx.beginPath();ctx.arc(0,-20,12,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#244a83';ctx.fillRect(-13,-8,26,38);
  }
  ctx.restore();
}
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawArena();

  state.drops.forEach(d => {ctx.save();ctx.translate(d.x,d.y);ctx.rotate(performance.now()/350);ctx.fillStyle='#66e8ff';ctx.strokeStyle='#d7fbff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(9,0);ctx.lineTo(0,12);ctx.lineTo(-9,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();});

  [...state.enemies].sort((a,b)=>a.y-b.y).forEach(e => {
    drawCreature(e);
    const bw=46;ctx.fillStyle='rgba(0,0,0,.75)';ctx.fillRect(e.x-bw/2,e.y-34,bw,5);
    ctx.fillStyle='#e84c54';ctx.fillRect(e.x-bw/2,e.y-34,bw*Math.max(0,e.hp/e.maxHp),5);
  });

  drawHero();

  state.projectiles.forEach(p => {
    ctx.save();
    ctx.translate(p.x, p.y);
    const grad = ctx.createRadialGradient(0, 0, p.radius * 0.2, 0, 0, p.radius);
    grad.addColorStop(0, 'rgba(224, 247, 250, 0.85)');
    grad.addColorStop(0.6, 'rgba(0, 229, 255, 0.5)');
    grad.addColorStop(1, 'rgba(0, 176, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  state.floatingTexts.forEach(ft => {
    ctx.save();
    ctx.font = `bold ${Math.round(15 * ft.scale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });
}

function openModal(type) {
  const modal = document.getElementById('modalOverlay');
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const h = state.hero;

  if (type === 'nhan-vat' || type === 'trang-bi') {
    title.textContent = 'Nhân Vật - Bộ Trang Bị Thiên Quang (6/6)';
    body.innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><span>❤️ Máu</span><b>${h.maxHp.toLocaleString()}</b></div>
        <div class="stat-card"><span>⚔️ Công</span><b>${h.atk.toLocaleString()}</b></div>
        <div class="stat-card"><span>🛡️ Phòng</span><b>${h.def.toLocaleString()}</b></div>
        <div class="stat-card"><span>💥 Chí mạng</span><b>${(h.critRate*100).toFixed(1)}%</b></div>
        <div class="stat-card"><span>🔥 ST Chí mạng</span><b>${Math.round(h.critDmg*100)}%</b></div>
        <div class="stat-card"><span>🩸 Hút máu</span><b>${(h.lifesteal*100).toFixed(1)}%</b></div>
      </div>
      <p style="color:#81c784; font-size:12px;">
        ✔ (2 món) Công +8%, Tốc độ tấn công +10%<br/>
        ✔ (4 món) Máu +15%, Hút máu +5%<br/>
        ✔ (6 món) Sát thương kỹ năng +20%, Phản sát thương +10%
      </p>
      <button class="gold-cta-btn" onclick="upgradeGear()">CƯỜNG HÓA TRANG BỊ (+10,000 Vàng)</button>
    `;
  } else {
    title.textContent = 'Rèn & Phúc Lợi Tiên Hiệp';
    body.innerHTML = `
      <p>Sử dụng Vàng để đột phá cảnh giới và tăng mạnh <b>Lực Chiến</b> cho <b>Tài Võ Đang</b>.</p>
      <button class="gold-cta-btn" onclick="upgradeGear()">ĐỘT PHÁ CẢNH GIỚI (+5,000 Lực Chiến)</button>
    `;
  }
  modal.classList.remove('hidden');
}

function upgradeGear() {
  if (state.gold >= 10000) {
    state.gold -= 10000;
    state.hero.atk += 1800;
    state.hero.maxHp += 8000;
    state.hero.hp = state.hero.maxHp;
    state.hero.cp += 12500;
    openModal('nhan-vat');
  }
}

function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
}

requestAnimationFrame(gameLoop);
