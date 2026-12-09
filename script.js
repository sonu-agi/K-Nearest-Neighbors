const CLASSES = [
  {
    id: 0,
    name: 'Mage',
    emoji: '🧙',
    color: '#5a7487',
    bgTint: [166, 181, 192],
  },
  {
    id: 1,
    name: 'Warrior',
    emoji: '⚔️',
    color: '#9c6a76',
    bgTint: [205, 178, 184],
  },
  {
    id: 2,
    name: 'Archer',
    emoji: '🏹',
    color: '#4e6950',
    bgTint: [146, 163, 147],
  },
];

const PADDING = { top: 24, right: 24, bottom: 48, left: 54 };
const LOGICAL_W = 600;
const LOGICAL_H = 460;

const canvas = document.getElementById('knnCanvas');
const ctx = canvas.getContext('2d');

const kSlider = document.getElementById('kSlider');
const kValueEl = document.getElementById('kValue');
const kListCountEl = document.getElementById('kListCount');
const kInsightEl = document.getElementById('kInsight');
const queryCoordsEl = document.getElementById('queryCoords');
const predictionPill = document.getElementById('predictionPill');
const predEmojiEl = document.getElementById('predEmoji');
const predLabelEl = document.getElementById('predLabel');
const voteBarsEl = document.getElementById('voteBars');
const neighborsListEl = document.getElementById('neighborsList');
const unlockQueryBtn = document.getElementById('unlockQueryBtn');

const toggleBoundary = document.getElementById('toggleBoundary');
const toggleRadius = document.getElementById('toggleRadius');
const toggleLines = document.getElementById('toggleLines');

let state = {
  points: [],
  k: 3,
  metric: 'euclidean',
  weightMode: 'uniform',
  mode: 'query', // 'query' | 'add' | 'erase'
  brushClass: 0,
  hoverPoint: null,
  pinnedQuery: null,
  dragIndex: -1,
  showBoundary: true,
  showRadius: true,
  showLines: true,
};

function setupHiDPI() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = LOGICAL_W * dpr;
  canvas.height = LOGICAL_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Convert normalized [0..100] feature coordinates <-> canvas pixel coordinates
function dataToCanvas(hx, sy) {
  const plotW = LOGICAL_W - PADDING.left - PADDING.right;
  const plotH = LOGICAL_H - PADDING.top - PADDING.bottom;
  return {
    px: PADDING.left + (hx / 100) * plotW,
    py: PADDING.top + ((100 - sy) / 100) * plotH,
  };
}

function canvasToData(px, py) {
  const plotW = LOGICAL_W - PADDING.left - PADDING.right;
  const plotH = LOGICAL_H - PADDING.top - PADDING.bottom;
  const hx = ((px - PADDING.left) / plotW) * 100;
  const sy = 100 - ((py - PADDING.top) / plotH) * 100;
  return {
    x: Math.max(0, Math.min(100, hx)),
    y: Math.max(0, Math.min(100, sy)),
  };
}

function insidePlot(px, py) {
  return (
    px >= PADDING.left &&
    px <= LOGICAL_W - PADDING.right &&
    py >= PADDING.top &&
    py <= LOGICAL_H - PADDING.bottom
  );
}

function distanceBetween(a, b, metric) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (metric === 'manhattan') return dx + dy;
  return Math.hypot(dx, dy);
}

function classify(query, points, k, metric, weightMode) {
  if (!points.length) return null;

  const effectiveK = Math.min(k, points.length);
  const ranked = points
    .map((pt, idx) => ({
      idx,
      point: pt,
      dist: distanceBetween(query, pt, metric),
    }))
    .sort((a, b) => a.dist - b.dist);

  const neighbors = ranked.slice(0, effectiveK);
  const scores = { 0: 0, 1: 0, 2: 0 };

  neighbors.forEach((n) => {
    const w = weightMode === 'distance' ? 1 / Math.max(n.dist, 0.5) : 1;
    scores[n.point.cls] += w;
  });

  // Determine winning class (ties resolved by closest neighbor)
  let bestCls = neighbors[0].point.cls;
  let bestScore = -1;
  Object.keys(scores).forEach((key) => {
    const clsId = Number(key);
    if (scores[clsId] > bestScore) {
      bestScore = scores[clsId];
      bestCls = clsId;
    } else if (scores[clsId] === bestScore && bestScore > 0) {
      const firstOfCurrent = neighbors.findIndex((n) => n.point.cls === clsId);
      const firstOfBest = neighbors.findIndex((n) => n.point.cls === bestCls);
      if (firstOfCurrent !== -1 && (firstOfBest === -1 || firstOfCurrent < firstOfBest)) {
        bestCls = clsId;
      }
    }
  });

  const totalScore = Object.values(scores).reduce((acc, val) => acc + val, 0) || 1;
  return {
    predictedClass: bestCls,
    neighbors,
    scores,
    totalScore,
    radiusData: neighbors[neighbors.length - 1].dist,
  };
}

function loadPreset(name) {
  state.pinnedQuery = null;
  unlockQueryBtn.hidden = true;

  if (name === 'clear') {
    state.points = [];
    updateAll();
    return;
  }

  if (name === 'arena') {
    state.points = [
      { x: 18, y: 78, cls: 0 }, { x: 24, y: 66, cls: 0 }, { x: 14, y: 58, cls: 0 },
      { x: 32, y: 84, cls: 0 }, { x: 28, y: 72, cls: 0 }, { x: 38, y: 61, cls: 0 },
      { x: 22, y: 88, cls: 0 }, { x: 42, y: 76, cls: 0 }, { x: 12, y: 71, cls: 0 },
      { x: 64, y: 26, cls: 1 }, { x: 74, y: 34, cls: 1 }, { x: 82, y: 20, cls: 1 },
      { x: 70, y: 44, cls: 1 }, { x: 86, y: 38, cls: 1 }, { x: 60, y: 18, cls: 1 },
      { x: 78, y: 52, cls: 1 }, { x: 90, y: 26, cls: 1 }, { x: 56, y: 34, cls: 1 },
    ];
  } else if (name === 'outlier') {
    state.points = [
      { x: 20, y: 75, cls: 0 }, { x: 26, y: 68, cls: 0 }, { x: 15, y: 62, cls: 0 },
      { x: 32, y: 80, cls: 0 }, { x: 28, y: 86, cls: 0 }, { x: 36, y: 70, cls: 0 },
      // Single Warrior outlier inside Mage territory
      { x: 27, y: 74, cls: 1 },
      { x: 72, y: 28, cls: 1 }, { x: 80, y: 36, cls: 1 }, { x: 66, y: 22, cls: 1 },
      { x: 84, y: 24, cls: 1 }, { x: 76, y: 42, cls: 1 }, { x: 62, y: 36, cls: 1 },
    ];
    state.pinnedQuery = { x: 24, y: 75 };
    unlockQueryBtn.hidden = false;
  } else if (name === 'party') {
    state.points = [
      { x: 18, y: 80, cls: 0 }, { x: 26, y: 70, cls: 0 }, { x: 14, y: 64, cls: 0 },
      { x: 32, y: 84, cls: 0 }, { x: 24, y: 88, cls: 0 }, { x: 35, y: 73, cls: 0 },
      { x: 74, y: 76, cls: 1 }, { x: 82, y: 68, cls: 1 }, { x: 68, y: 86, cls: 1 },
      { x: 88, y: 80, cls: 1 }, { x: 78, y: 60, cls: 1 }, { x: 64, y: 72, cls: 1 },
      { x: 46, y: 22, cls: 2 }, { x: 54, y: 30, cls: 2 }, { x: 40, y: 34, cls: 2 },
      { x: 60, y: 18, cls: 2 }, { x: 48, y: 14, cls: 2 }, { x: 56, y: 38, cls: 2 },
    ];
  } else if (name === 'spiral') {
    state.points = [
      { x: 24, y: 30, cls: 0 }, { x: 34, y: 44, cls: 0 }, { x: 48, y: 52, cls: 0 },
      { x: 62, y: 58, cls: 0 }, { x: 72, y: 70, cls: 0 }, { x: 64, y: 84, cls: 0 },
      { x: 48, y: 86, cls: 0 }, { x: 30, y: 78, cls: 0 },
      { x: 74, y: 24, cls: 1 }, { x: 62, y: 32, cls: 1 }, { x: 48, y: 34, cls: 1 },
      { x: 38, y: 24, cls: 1 }, { x: 22, y: 52, cls: 1 }, { x: 34, y: 62, cls: 1 },
      { x: 52, y: 68, cls: 1 }, { x: 84, y: 50, cls: 1 },
    ];
  }

  updateAll();
}

function drawDecisionBoundary() {
  if (!state.showBoundary || state.points.length === 0) return;

  const step = 10;
  const plotW = LOGICAL_W - PADDING.left - PADDING.right;
  const plotH = LOGICAL_H - PADDING.top - PADDING.bottom;

  for (let py = PADDING.top; py < PADDING.top + plotH; py += step) {
    for (let px = PADDING.left; px < PADDING.left + plotW; px += step) {
      const sample = canvasToData(px + step / 2, py + step / 2);
      const res = classify(sample, state.points, state.k, state.metric, state.weightMode);
      if (!res) continue;
      const [r, g, b] = CLASSES[res.predictedClass].bgTint;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.24)`;
      ctx.fillRect(px, py, step, step);
    }
  }
}

function drawAxes() {
  const rightX = LOGICAL_W - PADDING.right;
  const bottomY = LOGICAL_H - PADDING.bottom;

  ctx.save();
  ctx.strokeStyle = 'rgba(37, 41, 46, 0.08)';
  ctx.lineWidth = 1;

  for (let val = 20; val <= 100; val += 20) {
    const { px } = dataToCanvas(val, 0);
    const { py } = dataToCanvas(0, val);
    ctx.beginPath();
    ctx.moveTo(px, PADDING.top);
    ctx.lineTo(px, bottomY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(PADDING.left, py);
    ctx.lineTo(rightX, py);
    ctx.stroke();
  }

  // Main X & Y Axes
  ctx.strokeStyle = 'rgba(37, 41, 46, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PADDING.left, PADDING.top);
  ctx.lineTo(PADDING.left, bottomY);
  ctx.lineTo(rightX, bottomY);
  ctx.stroke();

  ctx.fillStyle = '#5d6672';
  ctx.font = '12px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let val = 0; val <= 100; val += 20) {
    const { px } = dataToCanvas(val, 0);
    ctx.fillText(String(val), px, bottomY + 7);
  }

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let val = 0; val <= 100; val += 20) {
    const { py } = dataToCanvas(0, val);
    ctx.fillText(String(val), PADDING.left - 8, py);
  }

  ctx.fillStyle = '#25292e';
  ctx.font = '600 12px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Health (X Feature) →', PADDING.left + (rightX - PADDING.left) / 2, LOGICAL_H - 18);

  ctx.save();
  ctx.translate(16, PADDING.top + (bottomY - PADDING.top) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Strength (Y Feature) →', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawPoints() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  state.points.forEach((pt) => {
    const { px, py } = dataToCanvas(pt.x, pt.y);
    const meta = CLASSES[pt.cls];

    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = meta.color;
    ctx.stroke();

    ctx.font = '16px sans-serif';
    ctx.fillText(meta.emoji, px, py + 1);
  });
  ctx.restore();
}

function drawQueryOverlay(query, result) {
  if (!query || !result) return;
  const qPos = dataToCanvas(query.x, query.y);
  const plotW = LOGICAL_W - PADDING.left - PADDING.right;
  const plotH = LOGICAL_H - PADDING.top - PADDING.bottom;

  // Clip radius inside plot area
  ctx.save();
  ctx.beginPath();
  ctx.rect(PADDING.left, PADDING.top, plotW, plotH);
  ctx.clip();

  if (state.showRadius) {
    const rx = (result.radiusData / 100) * plotW;
    const ry = (result.radiusData / 100) * plotH;

    ctx.beginPath();
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(37, 41, 46, 0.5)';

    if (state.metric === 'manhattan') {
      ctx.moveTo(qPos.px, qPos.py - ry);
      ctx.lineTo(qPos.px + rx, qPos.py);
      ctx.lineTo(qPos.px, qPos.py + ry);
      ctx.lineTo(qPos.px - rx, qPos.py);
      ctx.closePath();
    } else {
      ctx.ellipse(qPos.px, qPos.py, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (state.showLines) {
    result.neighbors.forEach((n, idx) => {
      const nPos = dataToCanvas(n.point.x, n.point.y);
      const clsMeta = CLASSES[n.point.cls];

      ctx.beginPath();
      ctx.moveTo(qPos.px, qPos.py);
      ctx.lineTo(nPos.px, nPos.py);
      ctx.strokeStyle = clsMeta.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Highlight neighbor ring
      ctx.beginPath();
      ctx.arc(nPos.px, nPos.py, 17, 0, Math.PI * 2);
      ctx.strokeStyle = clsMeta.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rank pill near neighbor
      ctx.fillStyle = '#25292e';
      ctx.beginPath();
      ctx.arc(nPos.px + 12, nPos.py - 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 9px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), nPos.px + 12, nPos.py - 12);
    });
  }

  ctx.restore();

  // Draw Query Marker
  const predMeta = CLASSES[result.predictedClass];
  ctx.save();
  ctx.beginPath();
  ctx.arc(qPos.px, qPos.py, 17, 0, Math.PI * 2);
  ctx.fillStyle = predMeta.color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(predMeta.emoji, qPos.px, qPos.py + 1);
  ctx.restore();
}

function updateInsightText() {
  const k = state.k;
  if (k === 1) {
    kInsightEl.textContent =
      'K = 1 only checks the single closest neighbor — very sensitive to noisy outliers!';
  } else if (k <= 5) {
    kInsightEl.textContent =
      `K = ${k} balances local detail with stability against lone outliers.`;
  } else {
    kInsightEl.textContent =
      `K = ${k} smooths the boundary wide, which reduces noise but can blur smaller clusters.`;
  }
}

function updateInspector(query, result) {
  kValueEl.textContent = String(state.k);
  kListCountEl.textContent = String(Math.min(state.k, state.points.length));

  if (!state.points.length) {
    queryCoordsEl.textContent = 'Add points on the canvas or choose a preset!';
    predEmojiEl.textContent = '🧩';
    predLabelEl.textContent = 'No Data Yet';
    voteBarsEl.innerHTML = '';
    neighborsListEl.innerHTML = '<li class="empty-msg">Canvas is empty — click "+ Add / Drag Points" to drop characters.</li>';
    return;
  }

  if (!query || !result) {
    queryCoordsEl.textContent = 'Query: Move cursor inside plot';
    predEmojiEl.textContent = '✨';
    predLabelEl.textContent = 'Hover Plot';
    voteBarsEl.innerHTML = '';
    neighborsListEl.innerHTML = '<li class="empty-msg">Hover or click on the plot to inspect the nearest neighbors.</li>';
    return;
  }

  queryCoordsEl.textContent = `Query: Health ${query.x.toFixed(1)}, Strength ${query.y.toFixed(1)}`;
  const predMeta = CLASSES[result.predictedClass];
  predEmojiEl.textContent = predMeta.emoji;
  predLabelEl.textContent = `Predicted: ${predMeta.name}`;
  predictionPill.style.background = `rgba(${predMeta.bgTint.join(',')}, 0.35)`;

  const activeClasses = CLASSES.filter(
    (c) => state.points.some((p) => p.cls === c.id) || result.scores[c.id] > 0
  );

  voteBarsEl.innerHTML = activeClasses
    .map((cls) => {
      const score = result.scores[cls.id] || 0;
      const pct = Math.round((score / result.totalScore) * 100);
      const formattedScore =
        state.weightMode === 'distance' ? score.toFixed(2) : `${score} vote${score === 1 ? '' : 's'}`;
      return `
        <div class="vote-row">
          <div class="vote-meta">
            <span>${cls.emoji} ${cls.name}</span>
            <span>${formattedScore} (${pct}%)</span>
          </div>
          <div class="vote-track">
            <div class="vote-fill" style="width:${pct}%; background:${cls.color};"></div>
          </div>
        </div>
      `;
    })
    .join('');

  neighborsListEl.innerHTML = result.neighbors
    .map((n, idx) => {
      const cls = CLASSES[n.point.cls];
      return `
        <li class="neighbor-item">
          <span><strong>#${idx + 1}</strong> ${cls.emoji} ${cls.name} (${n.point.x.toFixed(0)}, ${n.point.y.toFixed(0)})</span>
          <span>d = ${n.dist.toFixed(1)}</span>
        </li>
      `;
    })
    .join('');
}

function updateAll() {
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
  drawDecisionBoundary();
  drawAxes();
  drawPoints();

  const activeQuery = state.pinnedQuery || state.hoverPoint;
  const result = activeQuery
    ? classify(activeQuery, state.points, state.k, state.metric, state.weightMode)
    : null;

  drawQueryOverlay(activeQuery, result);
  updateInsightText();
  updateInspector(activeQuery, result);
}

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = LOGICAL_W / rect.width;
  const scaleY = LOGICAL_H / rect.height;
  return {
    px: (e.clientX - rect.left) * scaleX,
    py: (e.clientY - rect.top) * scaleY,
  };
}

function findPointIndexAt(px, py) {
  for (let i = state.points.length - 1; i >= 0; i--) {
    const pos = dataToCanvas(state.points[i].x, state.points[i].y);
    if (Math.hypot(pos.px - px, pos.py - py) <= 16) return i;
  }
  return -1;
}

canvas.addEventListener('pointerdown', (e) => {
  const { px, py } = getCanvasCoords(e);
  if (!insidePlot(px, py)) return;

  const hitIdx = findPointIndexAt(px, py);

  if (e.button === 2 || state.mode === 'erase') {
    if (hitIdx !== -1) {
      state.points.splice(hitIdx, 1);
      updateAll();
    }
    return;
  }

  if (hitIdx !== -1) {
    state.dragIndex = hitIdx;
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  if (state.mode === 'add') {
    const pt = canvasToData(px, py);
    state.points.push({ x: pt.x, y: pt.y, cls: state.brushClass });
    updateAll();
    return;
  }

  if (state.mode === 'query') {
    if (state.pinnedQuery) {
      state.pinnedQuery = null;
      unlockQueryBtn.hidden = true;
    } else {
      state.pinnedQuery = canvasToData(px, py);
      unlockQueryBtn.hidden = false;
    }
    updateAll();
  }
});

canvas.addEventListener('pointermove', (e) => {
  const { px, py } = getCanvasCoords(e);

  if (state.dragIndex !== -1) {
    const clamped = canvasToData(px, py);
    state.points[state.dragIndex].x = clamped.x;
    state.points[state.dragIndex].y = clamped.y;
    updateAll();
    return;
  }

  if (insidePlot(px, py)) {
    state.hoverPoint = canvasToData(px, py);
  } else {
    state.hoverPoint = null;
  }
  updateAll();
});

canvas.addEventListener('pointerup', () => {
  state.dragIndex = -1;
});

canvas.addEventListener('pointerleave', () => {
  if (state.dragIndex === -1) {
    state.hoverPoint = null;
    updateAll();
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

kSlider.addEventListener('input', (e) => {
  state.k = Number(e.target.value);
  updateAll();
});

document.querySelectorAll('#metricGroup .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#metricGroup .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.metric = btn.dataset.metric;
    updateAll();
  });
});

document.querySelectorAll('#weightGroup .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#weightGroup .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.weightMode = btn.dataset.weight;
    updateAll();
  });
});

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.mode = btn.dataset.mode;
  });
});

document.querySelectorAll('.class-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.class-chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.brushClass = Number(btn.dataset.class);
    // Switch straight to add mode when picking a character brush
    state.mode = 'add';
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === 'add');
    });
  });
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.preset;
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    if (preset !== 'clear') btn.classList.add('active');
    loadPreset(preset);
  });
});

toggleBoundary.addEventListener('change', (e) => {
  state.showBoundary = e.target.checked;
  updateAll();
});

toggleRadius.addEventListener('change', (e) => {
  state.showRadius = e.target.checked;
  updateAll();
});

toggleLines.addEventListener('change', (e) => {
  state.showLines = e.target.checked;
  updateAll();
});

unlockQueryBtn.addEventListener('click', () => {
  state.pinnedQuery = null;
  unlockQueryBtn.hidden = true;
  updateAll();
});

setupHiDPI();
loadPreset('arena');
