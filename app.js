import {
  DEFAULT_GRADE,
  CROP_ASPECTS,
  PRESETS,
  cloneGrade,
  computeCropRect,
  applyGradeToBuffer,
  applyPerspectiveWarpToBuffer,
  detectAutoLevelAngle,
  applySharpenRGBA,
  parseCubeLut,
  analyzeImageForSuggestions
} from './grading.js';

const STORAGE_WM_KEY = 'lumagrade_mobile_wm_v1';

const MOBILE_CATS = [
  { id: 'all', name: 'Tümü' },
  { id: 'iphone', name: 'iPhone' },
  { id: 'sony-a7r4', name: 'Sony A7R IV' },
  { id: 'osmo-pocket', name: 'Osmo' },
  { id: 'general', name: 'Film' }
];

const LIGHT_PARAMS = [
  { key: 'exposure', name: 'Pozlama', min: -2, max: 2, step: 0.05, fmt: (v) => (v >= 0 ? '+' : '') + Number(v).toFixed(2) },
  { key: 'contrast', name: 'Kontrast', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'highlights', name: 'Parlaklar', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'shadows', name: 'Gölgeler', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'whites', name: 'Beyazlar', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'blacks', name: 'Siyahlar', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) }
];

const COLOR_PARAMS = [
  { key: 'temperature', name: 'Sıcaklık', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'tint', name: 'Renk Tonu', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'vibrance', name: 'Canlılık', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'saturation', name: 'Doygunluk', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'dehaze', name: 'Pus Gider', min: -50, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'clarity', name: 'Netlik', min: -50, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'sharpen', name: 'Keskinlik', min: 0, max: 100, step: 1, fmt: (v) => String(Math.round(v)) },
  { key: 'vignette', name: 'Vinyet', min: -100, max: 100, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'grain', name: 'Film Greni', min: 0, max: 100, step: 1, fmt: (v) => String(Math.round(v)) },
  { key: 'fade', name: 'Mat Siyah', min: 0, max: 100, step: 1, fmt: (v) => String(Math.round(v)) }
];

const GEOM_PARAMS = [
  { key: 'straighten', name: 'Ufuk', min: -15, max: 15, step: 0.1, fmt: (v) => `${v > 0 ? '+' : ''}${Number(v).toFixed(1)}°` },
  { key: 'perspectiveY', name: 'Dikey Y', min: -40, max: 40, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) },
  { key: 'perspectiveX', name: 'Yatay X', min: -40, max: 40, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) }
];

const state = {
  items: [], // [{ id, name, file, thumbUrl, previewImageData, grade, presetId, customCube, undoStack, analysis }]
  activeIdx: -1,
  activeTab: 'lut',
  lutCat: 'all',
  activeLightKey: 'exposure',
  activeColorKey: 'temperature',
  activeGeomKey: 'straighten',
  splitMode: false,
  splitPos: 0.5,
  holdingOriginal: false,
  gradedImageData: null,
  renderQueued: false,
  toastTimer: null
};

const $ = (id) => document.getElementById(id);

const els = {
  photoInput: $('photoInput'),
  cubeInput: $('cubeInput'),
  btnUndo: $('btnUndo'),
  btnSplitToggle: $('btnSplitToggle'),
  btnResetAll: $('btnResetAll'),
  btnOpenExport: $('btnOpenExport'),

  emptyState: $('emptyState'),
  viewerArea: $('viewerArea'),
  canvasWrap: $('canvasWrap'),
  canvasHolder: $('canvasHolder'),
  previewCanvas: $('previewCanvas'),
  cropOverlay: $('cropOverlay'),
  cropBox: $('cropBox'),
  alignGrid: $('alignGrid'),
  splitLine: $('splitLine'),
  originalPill: $('originalPill'),

  suggestBar: $('suggestBar'),
  suggestChips: $('suggestChips'),
  multiBar: $('multiBar'),
  multiThumbs: $('multiThumbs'),

  lutCatPills: $('lutCatPills'),
  activeCubeRow: $('activeCubeRow'),
  activeCubeLabel: $('activeCubeLabel'),
  lutStrip: $('lutStrip'),
  ctrlLutStrength: $('ctrlLutStrength'),
  valLutStrength: $('valLutStrength'),

  lightParamTitle: $('lightParamTitle'),
  lightParamVal: $('lightParamVal'),
  lightSlider: $('lightSlider'),
  lightParamStrip: $('lightParamStrip'),

  colorParamTitle: $('colorParamTitle'),
  colorParamVal: $('colorParamVal'),
  colorSlider: $('colorSlider'),
  colorParamStrip: $('colorParamStrip'),

  cropRatioStrip: $('cropRatioStrip'),
  geomParamTitle: $('geomParamTitle'),
  geomParamVal: $('geomParamVal'),
  geomSlider: $('geomSlider'),
  geomModeStrip: $('geomModeStrip'),
  btnRotate90: $('btnRotate90'),
  btnFlipX: $('btnFlipX'),
  btnFlipY: $('btnFlipY'),

  exportSheet: $('exportSheet'),
  expQuality: $('expQuality'),
  expQualityVal: $('expQualityVal'),
  expMaxDim: $('expMaxDim'),
  expWatermark: $('expWatermark'),
  exportStatus: $('exportStatus'),
  btnSharePhoto: $('btnSharePhoto'),
  btnDownloadPhoto: $('btnDownloadPhoto'),
  btnDownloadAll: $('btnDownloadAll'),

  toastEl: $('toastEl')
};

const previewCtx = els.previewCanvas.getContext('2d', { willReadFrequently: true });

function showToast(msg, type = 'info') {
  els.toastEl.textContent = msg;
  els.toastEl.className = `m-toast show ${type}`;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    els.toastEl.classList.remove('show');
  }, 2800);
}

function getActiveItem() {
  if (state.activeIdx < 0 || state.activeIdx >= state.items.length) return null;
  return state.items[state.activeIdx];
}

function pushUndo(item) {
  if (!item) return;
  item.undoStack.push({
    grade: cloneGrade(item.grade),
    presetId: item.presetId,
    customCube: item.customCube
  });
  if (item.undoStack.length > 30) item.undoStack.shift();
  updateTopButtons();
}

function performUndo() {
  const item = getActiveItem();
  if (!item || !item.undoStack.length) return;
  const prev = item.undoStack.pop();
  item.grade = prev.grade;
  item.presetId = prev.presetId;
  item.customCube = prev.customCube;
  syncAllUi();
  scheduleRender();
}

function updateTopButtons() {
  const item = getActiveItem();
  const hasItem = Boolean(item);
  els.btnUndo.disabled = !hasItem || item.undoStack.length === 0;
  els.btnSplitToggle.disabled = !hasItem;
  els.btnResetAll.disabled = !hasItem;
  els.btnOpenExport.disabled = !hasItem;
  els.btnSplitToggle.classList.toggle('active', state.splitMode);
}

// --- GÖRSEL YÜKLEME (EXIF DOĞRU YÖNLÜ) ---
async function decodeImageFile(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // Fallback below
    }
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Görsel okunamadı (JPEG/PNG/WebP desteklenir).'));
    el.src = url;
  });
  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    close: () => URL.revokeObjectURL(url)
  };
}

function makeScaledCanvas(source, srcW, srcH, maxDim, maxPixels = 16_000_000) {
  let scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  if (srcW * scale * srcH * scale > maxPixels) {
    scale = Math.min(scale, Math.sqrt(maxPixels / (srcW * srcH)));
  }
  const w = Math.max(2, Math.round(srcW * scale));
  const h = Math.max(2, Math.round(srcH * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return { canvas: c, ctx, width: w, height: h };
}

async function handleSelectedFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
  if (!files.length) {
    showToast('Lütfen en az bir fotoğraf seçin.', 'error');
    return;
  }

  let added = 0;
  let firstAddedIdx = -1;

  for (const file of files) {
    try {
      const decoded = await decodeImageFile(file);
      const prev = makeScaledCanvas(decoded.source, decoded.width, decoded.height, 1080, 1_500_000);
      const previewImageData = prev.ctx.getImageData(0, 0, prev.width, prev.height);

      const thumb = makeScaledCanvas(decoded.source, decoded.width, decoded.height, 110, 20_000);
      const thumbUrl = thumb.canvas.toDataURL('image/jpeg', 0.72);
      decoded.close();

      // Basit kamera ipucu (dosya adından)
      const lower = file.name.toLowerCase();
      let cameraHint = null;
      if (lower.startsWith('dsc') || lower.includes('a7r')) cameraHint = 'sony-a7r4';
      else if (lower.startsWith('img_') || lower.includes('iphone')) cameraHint = 'iphone';
      else if (lower.startsWith('dji_')) cameraHint = 'osmo-pocket';

      const analysis = analyzeImageForSuggestions(previewImageData, {
        mediaType: 'photo',
        isRaw: false,
        cameraHint
      });

      const newItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        file,
        origWidth: decoded.width,
        origHeight: decoded.height,
        thumbUrl,
        previewImageData,
        grade: cloneGrade(DEFAULT_GRADE),
        presetId: 'original',
        customCube: null,
        undoStack: [],
        analysis,
        suggestDismissed: false
      };

      if (firstAddedIdx === -1) firstAddedIdx = state.items.length;
      state.items.push(newItem);
      added++;
    } catch (err) {
      showToast(`"${file.name}" açılamadı.`, 'error');
    }
  }

  if (added > 0) {
    selectPhoto(firstAddedIdx);
    showToast(added === 1 ? 'Fotoğraf yüklendi.' : `${added} fotoğraf yüklendi.`, 'success');
  }
}

function selectPhoto(idx) {
  if (idx < 0 || idx >= state.items.length) return;
  state.activeIdx = idx;
  const item = getActiveItem();
  els.emptyState.style.display = 'none';
  els.viewerArea.style.display = 'flex';
  els.previewCanvas.width = item.previewImageData.width;
  els.previewCanvas.height = item.previewImageData.height;

  renderMultiBar();
  renderSuggestBar();
  syncAllUi();
  scheduleRender();
}

function renderMultiBar() {
  if (state.items.length <= 1) {
    els.multiBar.style.display = 'none';
    return;
  }
  els.multiBar.style.display = 'flex';
  els.multiThumbs.innerHTML = '';
  state.items.forEach((it, i) => {
    const btn = document.createElement('button');
    btn.className = `m-thumb ${i === state.activeIdx ? 'active' : ''}`;
    btn.innerHTML = `<img src="${it.thumbUrl}" alt="" />`;
    btn.addEventListener('click', () => selectPhoto(i));
    els.multiThumbs.appendChild(btn);
  });
}

function renderSuggestBar() {
  const item = getActiveItem();
  if (!item || !item.analysis || item.suggestDismissed) {
    els.suggestBar.style.display = 'none';
    return;
  }
  els.suggestChips.innerHTML = '';

  const btnSmart = document.createElement('button');
  btnSmart.className = 'm-suggest-chip primary';
  btnSmart.textContent = `✨ Akıllı Denge`;
  btnSmart.addEventListener('click', () => applySmartTone());
  els.suggestChips.appendChild(btnSmart);

  for (const pid of (item.analysis.recommendedPresetIds || []).slice(0, 2)) {
    const preset = PRESETS.find((p) => p.id === pid);
    if (!preset) continue;
    const chip = document.createElement('button');
    chip.className = 'm-suggest-chip';
    chip.textContent = `LUT: ${preset.name.replace(/^[^—]+—\s*/, '')}`;
    chip.addEventListener('click', () => applyPreset(preset));
    els.suggestChips.appendChild(chip);
  }

  els.suggestBar.style.display = 'flex';
}

// --- CANLI RENDER ---
function scheduleRender() {
  if (state.renderQueued) return;
  state.renderQueued = true;
  requestAnimationFrame(() => {
    state.renderQueued = false;
    renderPreview();
  });
}

function renderPreview() {
  const item = getActiveItem();
  if (!item) return;
  const { width, height, data: srcData } = item.previewImageData;

  if (!state.gradedImageData || state.gradedImageData.width !== width || state.gradedImageData.height !== height) {
    state.gradedImageData = new ImageData(width, height);
  }

  if (state.holdingOriginal) {
    previewCtx.putImageData(item.previewImageData, 0, 0);
    return;
  }

  applyGradeToBuffer(srcData, state.gradedImageData.data, width, height, 4, item.grade, item.customCube);
  applyPerspectiveWarpToBuffer(state.gradedImageData.data, width, height, 4, item.grade);

  const effSharpen = (item.grade.sharpen || 0) * ((item.grade.lutStrength ?? 100) / 100);
  if (effSharpen > 0) {
    applySharpenRGBA(state.gradedImageData.data, width, height, effSharpen);
  }

  if (state.splitMode) {
    const splitX = Math.max(0, Math.min(width, Math.round(width * state.splitPos)));
    const combined = new ImageData(new Uint8ClampedArray(state.gradedImageData.data), width, height);
    for (let y = 0; y < height; y++) {
      const row = y * width * 4;
      combined.data.set(srcData.subarray(row, row + splitX * 4), row);
    }
    previewCtx.putImageData(combined, 0, 0);
  } else {
    previewCtx.putImageData(state.gradedImageData, 0, 0);
  }
}

function applyCanvasPreviewGeometry() {
  const item = getActiveItem();
  if (!item) return;
  const g = item.grade;
  const angle = Number(g.straighten || 0);
  const rot90 = ((Number(g.rotate90 || 0) % 360) + 360) % 360;
  const rad = Math.abs((angle * Math.PI) / 180);
  const autoScale = rad > 0.001 ? 1 + Math.sin(rad) * 1.15 : 1;
  els.previewCanvas.style.transform = `scale(${autoScale}) rotate(${angle + rot90}deg)`;
  updateCropOverlay();
}

function updateCropOverlay() {
  const item = getActiveItem();
  if (!item) return;
  const aspect = item.grade.cropAspect || 'original';
  const cw = els.previewCanvas.width;
  const ch = els.previewCanvas.height;
  if (aspect === 'original' || !cw || !ch) {
    els.cropOverlay.style.display = 'none';
    return;
  }
  const rect = computeCropRect(cw, ch, aspect);
  els.cropOverlay.style.display = 'block';
  els.cropBox.style.left = `${(rect.left / cw) * 100}%`;
  els.cropBox.style.top = `${(rect.top / ch) * 100}%`;
  els.cropBox.style.width = `${(rect.width / cw) * 100}%`;
  els.cropBox.style.height = `${(rect.height / ch) * 100}%`;
}

// --- LUT KATEGORİLERİ & KARTLAR ---
function getPhotoPresets() {
  // Mobil fotoğraf sürümünde Log-video-only LUT'ları hariç tut, fotoğraf LUT'larını göster
  const photoOnly = PRESETS.filter((p) => p.media !== 'video');
  if (state.lutCat === 'all') return photoOnly;
  return photoOnly.filter((p) => p.camera === state.lutCat || p.id === 'original');
}

function renderLutCategories() {
  els.lutCatPills.innerHTML = '';
  for (const cat of MOBILE_CATS) {
    const btn = document.createElement('button');
    btn.className = `m-cat-pill ${state.lutCat === cat.id ? 'active' : ''}`;
    btn.textContent = cat.name;
    btn.addEventListener('click', () => {
      state.lutCat = cat.id;
      renderLutCategories();
      renderLutStrip();
    });
    els.lutCatPills.appendChild(btn);
  }
}

function renderLutStrip() {
  const item = getActiveItem();
  const activePreset = item?.presetId || 'original';
  els.lutStrip.innerHTML = '';
  for (const preset of getPhotoPresets()) {
    const card = document.createElement('button');
    card.className = `m-lut-card ${activePreset === preset.id ? 'active' : ''}`;
    const [c1, c2] = preset.accent || ['#f59e0b', '#334155'];
    const shortName = preset.name.replace(/^[^—]+—\s*/, '');
    card.innerHTML = `
      <div class="m-lut-swatch" style="background:linear-gradient(135deg, ${c1}, ${c2});">
        ${preset.badge ? `<span class="m-lut-badge">${preset.badge}</span>` : ''}
      </div>
      <div class="m-lut-name">${shortName}</div>
    `;
    card.addEventListener('click', () => applyPreset(preset));
    els.lutStrip.appendChild(card);
  }
}

function applyPreset(preset) {
  const item = getActiveItem();
  if (!item) {
    showToast('Önce bir fotoğraf seçin.', 'error');
    return;
  }
  pushUndo(item);
  const kept = {
    cropAspect: item.grade.cropAspect,
    straighten: item.grade.straighten,
    perspectiveX: item.grade.perspectiveX,
    perspectiveY: item.grade.perspectiveY,
    flipX: item.grade.flipX,
    flipY: item.grade.flipY,
    rotate90: item.grade.rotate90
  };
  item.grade = cloneGrade({ ...preset.grade, ...kept });
  item.presetId = preset.id;
  item.customCube = null;
  syncAllUi();
  scheduleRender();
}

function applySmartTone() {
  const item = getActiveItem();
  if (!item || !item.analysis?.smartGrade) return;
  pushUndo(item);
  const kept = {
    cropAspect: item.grade.cropAspect,
    straighten: item.grade.straighten,
    perspectiveX: item.grade.perspectiveX,
    perspectiveY: item.grade.perspectiveY,
    flipX: item.grade.flipX,
    flipY: item.grade.flipY,
    rotate90: item.grade.rotate90
  };
  item.grade = cloneGrade({ ...item.analysis.smartGrade, ...kept });
  item.presetId = null;
  item.customCube = null;
  syncAllUi();
  scheduleRender();
  showToast(`Akıllı denge uygulandı (${item.analysis.sceneTag})`, 'success');
}

// --- PARAMETRE ŞERİTLERİ (IŞIK / RENK / KIRP) ---
function renderParamStrip(container, list, activeKey, onSelect) {
  const item = getActiveItem();
  container.innerHTML = '';
  for (const p of list) {
    const val = item ? Number(item.grade[p.key] || 0) : 0;
    const btn = document.createElement('button');
    btn.className = `m-param-pill ${activeKey === p.key ? 'active' : ''} ${Math.abs(val) > 0.001 ? 'has-val' : ''}`;
    btn.innerHTML = `<span class="m-param-dot"></span><span>${p.name}</span>`;
    btn.addEventListener('click', () => onSelect(p.key));
    container.appendChild(btn);
  }
}

function syncLightControls() {
  const item = getActiveItem();
  const meta = LIGHT_PARAMS.find((p) => p.key === state.activeLightKey) || LIGHT_PARAMS[0];
  const val = item ? Number(item.grade[meta.key] || 0) : 0;
  els.lightParamTitle.textContent = meta.name;
  els.lightSlider.min = String(meta.min);
  els.lightSlider.max = String(meta.max);
  els.lightSlider.step = String(meta.step);
  els.lightSlider.value = String(val);
  els.lightParamVal.textContent = meta.fmt(val);
  els.lightParamVal.classList.toggle('modified', Math.abs(val) > 0.001);
  renderParamStrip(els.lightParamStrip, LIGHT_PARAMS, state.activeLightKey, (k) => {
    state.activeLightKey = k;
    syncLightControls();
  });
}

function syncColorControls() {
  const item = getActiveItem();
  const meta = COLOR_PARAMS.find((p) => p.key === state.activeColorKey) || COLOR_PARAMS[0];
  const val = item ? Number(item.grade[meta.key] || 0) : 0;
  els.colorParamTitle.textContent = meta.name;
  els.colorSlider.min = String(meta.min);
  els.colorSlider.max = String(meta.max);
  els.colorSlider.step = String(meta.step);
  els.colorSlider.value = String(val);
  els.colorParamVal.textContent = meta.fmt(val);
  els.colorParamVal.classList.toggle('modified', Math.abs(val) > 0.001);
  renderParamStrip(els.colorParamStrip, COLOR_PARAMS, state.activeColorKey, (k) => {
    state.activeColorKey = k;
    syncColorControls();
  });
}

function syncCropControls() {
  const item = getActiveItem();
  const curAspect = item?.grade.cropAspect || 'original';
  els.cropRatioStrip.innerHTML = '';
  for (const c of CROP_ASPECTS) {
    const btn = document.createElement('button');
    btn.className = `m-cat-pill ${curAspect === c.id ? 'active' : ''}`;
    btn.textContent = c.name.replace(/\s*\([^)]*\)/, '');
    btn.addEventListener('click', () => {
      const it = getActiveItem();
      if (!it) return;
      pushUndo(it);
      it.grade.cropAspect = c.id;
      syncCropControls();
      updateCropOverlay();
    });
    els.cropRatioStrip.appendChild(btn);
  }

  const meta = GEOM_PARAMS.find((p) => p.key === state.activeGeomKey) || GEOM_PARAMS[0];
  const val = item ? Number(item.grade[meta.key] || 0) : 0;
  els.geomParamTitle.textContent = meta.name;
  els.geomSlider.min = String(meta.min);
  els.geomSlider.max = String(meta.max);
  els.geomSlider.step = String(meta.step);
  els.geomSlider.value = String(val);
  els.geomParamVal.textContent = meta.fmt(val);
  els.geomParamVal.classList.toggle('modified', Math.abs(val) > 0.001);

  els.geomModeStrip.innerHTML = '';
  for (const g of GEOM_PARAMS) {
    const btn = document.createElement('button');
    btn.className = `m-chip-btn ${state.activeGeomKey === g.key ? 'active' : ''}`;
    btn.textContent = g.name;
    btn.addEventListener('click', () => {
      state.activeGeomKey = g.key;
      syncCropControls();
    });
    els.geomModeStrip.appendChild(btn);
  }

  const r90 = item ? ((Number(item.grade.rotate90 || 0) % 360) + 360) % 360 : 0;
  els.btnRotate90.classList.toggle('active', r90 !== 0);
  els.btnRotate90.textContent = r90 ? `↻ ${r90}°` : '↻ 90°';
  els.btnFlipX.classList.toggle('active', Boolean(item?.grade.flipX));
  els.btnFlipY.classList.toggle('active', Boolean(item?.grade.flipY));
}

function syncAllUi() {
  const item = getActiveItem();
  const str = item ? Number(item.grade.lutStrength ?? 100) : 100;
  els.ctrlLutStrength.value = String(str);
  els.valLutStrength.textContent = `${Math.round(str)}%`;

  if (item?.customCube) {
    els.activeCubeLabel.textContent = `.cube: ${item.customCube.title}`;
    els.activeCubeRow.style.display = 'flex';
  } else {
    els.activeCubeRow.style.display = 'none';
  }

  renderLutStrip();
  syncLightControls();
  syncColorControls();
  syncCropControls();
  applyCanvasPreviewGeometry();
  updateTopButtons();
}

// --- TAM ÇÖZÜNÜRLÜKLÜ JPEG DIŞA AKTARMA ---
async function renderFullResJpegBlob(item, { quality = 0.95, maxDim = 4096, watermarkText = '' }) {
  const decoded = await decodeImageFile(item.file);
  try {
    // iOS Safari 16MP canvas limiti koruması
    const work = makeScaledCanvas(decoded.source, decoded.width, decoded.height, maxDim, 15_500_000);
    const imgData = work.ctx.getImageData(0, 0, work.width, work.height);

    // 1. Color Grading + X-Y Perspektif + Keskinlik
    applyGradeToBuffer(imgData.data, imgData.data, work.width, work.height, 4, item.grade, item.customCube);
    applyPerspectiveWarpToBuffer(imgData.data, work.width, work.height, 4, item.grade);

    const effSharpen = (item.grade.sharpen || 0) * ((item.grade.lutStrength ?? 100) / 100);
    if (effSharpen > 0) {
      applySharpenRGBA(imgData.data, work.width, work.height, effSharpen);
    }
    work.ctx.putImageData(imgData, 0, 0);

    // 2. 90° Döndürme
    let curCanvas = work.canvas;
    const rot90 = ((Number(item.grade.rotate90 || 0) % 360) + 360) % 360;
    if (rot90 !== 0) {
      const rc = document.createElement('canvas');
      const swap = rot90 === 90 || rot90 === 270;
      rc.width = swap ? curCanvas.height : curCanvas.width;
      rc.height = swap ? curCanvas.width : curCanvas.height;
      const rctx = rc.getContext('2d');
      rctx.translate(rc.width / 2, rc.height / 2);
      rctx.rotate((rot90 * Math.PI) / 180);
      rctx.drawImage(curCanvas, -curCanvas.width / 2, -curCanvas.height / 2);
      curCanvas = rc;
    }

    // 3. Ufuk Açısı (Straighten — siyah köşesiz otomatik ölçekli)
    const angle = Number(item.grade.straighten || 0);
    if (Math.abs(angle) > 0.05) {
      const rad = Math.abs((angle * Math.PI) / 180);
      const w = curCanvas.width;
      const h = curCanvas.height;
      const scale = Math.max(
        (w * Math.cos(rad) + h * Math.sin(rad)) / w,
        (h * Math.cos(rad) + w * Math.sin(rad)) / h
      );
      const sc = document.createElement('canvas');
      sc.width = w;
      sc.height = h;
      const sctx = sc.getContext('2d');
      sctx.translate(w / 2, h / 2);
      sctx.scale(scale, scale);
      sctx.rotate((angle * Math.PI) / 180);
      sctx.drawImage(curCanvas, -w / 2, -h / 2);
      curCanvas = sc;
    }

    // 4. En-Boy Oranı Kırpma
    const aspect = item.grade.cropAspect || 'original';
    if (aspect !== 'original') {
      const rect = computeCropRect(curCanvas.width, curCanvas.height, aspect);
      const cc = document.createElement('canvas');
      cc.width = rect.width;
      cc.height = rect.height;
      const cctx = cc.getContext('2d');
      cctx.drawImage(curCanvas, rect.left, rect.top, rect.width, rect.height, 0, 0, rect.width, rect.height);
      curCanvas = cc;
    }

    // 5. İsteğe bağlı Filigran / İmza
    const wm = (watermarkText || '').trim();
    if (wm) {
      const fctx = curCanvas.getContext('2d');
      const fontSize = Math.max(18, Math.round(Math.min(curCanvas.width, curCanvas.height) * 0.028));
      const pad = Math.round(fontSize * 1.1);
      fctx.save();
      fctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      fctx.textAlign = 'right';
      fctx.textBaseline = 'bottom';
      fctx.shadowColor = 'rgba(0,0,0,0.65)';
      fctx.shadowBlur = Math.round(fontSize * 0.35);
      fctx.fillStyle = 'rgba(255,255,255,0.72)';
      fctx.fillText(wm, curCanvas.width - pad, curCanvas.height - pad);
      fctx.restore();
    }

    const blob = await new Promise((resolve, reject) => {
      curCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG oluşturulamadı.'))), 'image/jpeg', quality);
    });
    const baseName = item.name.replace(/\.[^.]+$/, '');
    return { blob, fileName: `${baseName}_graded.jpg` };
  } finally {
    decoded.close();
  }
}

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// --- OLAY BAĞLANTILARI ---
function bindEvents() {
  // Fotoğraf seçme
  $('btnPickPhotosTop').addEventListener('click', () => els.photoInput.click());
  $('btnPickPhotosHero').addEventListener('click', () => els.photoInput.click());
  els.photoInput.addEventListener('change', async () => {
    if (els.photoInput.files?.length) {
      await handleSelectedFiles(els.photoInput.files);
      els.photoInput.value = '';
    }
  });

  // .cube LUT yükleme
  $('btnImportCube').addEventListener('click', () => els.cubeInput.click());
  els.cubeInput.addEventListener('change', async () => {
    const f = els.cubeInput.files?.[0];
    els.cubeInput.value = '';
    if (!f) return;
    const item = getActiveItem();
    if (!item) {
      showToast('Önce bir fotoğraf seçin.', 'error');
      return;
    }
    try {
      const parsed = parseCubeLut(await f.text(), f.name.replace(/\.cube$/i, ''));
      pushUndo(item);
      item.customCube = parsed;
      item.presetId = null;
      syncAllUi();
      scheduleRender();
      showToast(`.cube LUT uygulandı: ${parsed.title}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('btnClearCube').addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.customCube = null;
    syncAllUi();
    scheduleRender();
  });

  // Üst butonlar
  els.btnUndo.addEventListener('click', performUndo);
  els.btnSplitToggle.addEventListener('click', () => {
    state.splitMode = !state.splitMode;
    els.splitLine.style.display = state.splitMode ? 'block' : 'none';
    els.splitLine.style.left = `${state.splitPos * 100}%`;
    updateTopButtons();
    scheduleRender();
  });

  els.btnResetAll.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade = cloneGrade(DEFAULT_GRADE);
    item.presetId = 'original';
    item.customCube = null;
    syncAllUi();
    scheduleRender();
    showToast('Tüm ayarlar sıfırlandı.', 'info');
  });

  $('btnCloseSuggest').addEventListener('click', () => {
    const item = getActiveItem();
    if (item) item.suggestDismissed = true;
    els.suggestBar.style.display = 'none';
  });

  $('btnApplyToAll').addEventListener('click', () => {
    const active = getActiveItem();
    if (!active || state.items.length < 2) return;
    for (const it of state.items) {
      if (it === active) continue;
      pushUndo(it);
      it.grade = cloneGrade(active.grade);
      it.presetId = active.presetId;
      it.customCube = active.customCube;
    }
    showToast(`Ayar ${state.items.length} fotoğrafa uygulandı.`, 'success');
  });

  // Alt 4 Sekme
  document.querySelectorAll('.m-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      document.querySelectorAll('.m-tab').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.m-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${state.activeTab}`));
    });
  });

  // LUT Yoğunluğu
  els.ctrlLutStrength.addEventListener('pointerdown', () => pushUndo(getActiveItem()));
  els.ctrlLutStrength.addEventListener('input', () => {
    const item = getActiveItem();
    if (!item) return;
    const v = Number(els.ctrlLutStrength.value);
    item.grade.lutStrength = v;
    els.valLutStrength.textContent = `${Math.round(v)}%`;
    scheduleRender();
  });

  // Işık Slider
  els.lightSlider.addEventListener('pointerdown', () => pushUndo(getActiveItem()));
  els.lightSlider.addEventListener('input', () => {
    const item = getActiveItem();
    if (!item) return;
    const meta = LIGHT_PARAMS.find((p) => p.key === state.activeLightKey);
    const v = Number(els.lightSlider.value);
    item.grade[meta.key] = v;
    item.presetId = null;
    els.lightParamVal.textContent = meta.fmt(v);
    els.lightParamVal.classList.toggle('modified', Math.abs(v) > 0.001);
    renderParamStrip(els.lightParamStrip, LIGHT_PARAMS, state.activeLightKey, (k) => {
      state.activeLightKey = k;
      syncLightControls();
    });
    scheduleRender();
  });
  els.lightParamVal.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade[state.activeLightKey] = 0;
    syncLightControls();
    scheduleRender();
  });
  $('btnAutoTone').addEventListener('click', applySmartTone);

  // Renk Slider
  els.colorSlider.addEventListener('pointerdown', () => pushUndo(getActiveItem()));
  els.colorSlider.addEventListener('input', () => {
    const item = getActiveItem();
    if (!item) return;
    const meta = COLOR_PARAMS.find((p) => p.key === state.activeColorKey);
    const v = Number(els.colorSlider.value);
    item.grade[meta.key] = v;
    item.presetId = null;
    els.colorParamVal.textContent = meta.fmt(v);
    els.colorParamVal.classList.toggle('modified', Math.abs(v) > 0.001);
    renderParamStrip(els.colorParamStrip, COLOR_PARAMS, state.activeColorKey, (k) => {
      state.activeColorKey = k;
      syncColorControls();
    });
    scheduleRender();
  });
  els.colorParamVal.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade[state.activeColorKey] = 0;
    syncColorControls();
    scheduleRender();
  });

  // Geometri / Ufuk / X-Y Perspektif Slider
  const hideGrid = () => { els.alignGrid.style.display = 'none'; };
  els.geomSlider.addEventListener('pointerdown', () => {
    pushUndo(getActiveItem());
    els.alignGrid.style.display = 'block';
  });
  els.geomSlider.addEventListener('pointerup', hideGrid);
  els.geomSlider.addEventListener('pointercancel', hideGrid);
  els.geomSlider.addEventListener('change', hideGrid);
  els.geomSlider.addEventListener('input', () => {
    const item = getActiveItem();
    if (!item) return;
    const meta = GEOM_PARAMS.find((p) => p.key === state.activeGeomKey);
    const v = Number(els.geomSlider.value);
    item.grade[meta.key] = v;
    els.geomParamVal.textContent = meta.fmt(v);
    els.geomParamVal.classList.toggle('modified', Math.abs(v) > 0.001);
    if (meta.key === 'straighten') applyCanvasPreviewGeometry();
    else scheduleRender();
  });
  els.geomParamVal.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade[state.activeGeomKey] = 0;
    syncCropControls();
    applyCanvasPreviewGeometry();
    scheduleRender();
  });

  $('btnAutoLevel').addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    const res = detectAutoLevelAngle(item.previewImageData);
    if (res.confidence < 0.08 || Math.abs(res.angle) < 0.15) {
      showToast('Fotoğraf zaten düz görünüyor.', 'info');
      return;
    }
    pushUndo(item);
    item.grade.straighten = res.angle;
    state.activeGeomKey = 'straighten';
    syncCropControls();
    applyCanvasPreviewGeometry();
    showToast(`Otomatik düzeltildi: ${res.angle > 0 ? '+' : ''}${res.angle.toFixed(1)}°`, 'success');
  });

  els.btnRotate90.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade.rotate90 = ((Number(item.grade.rotate90 || 0) + 90) % 360);
    syncCropControls();
    applyCanvasPreviewGeometry();
  });

  els.btnFlipX.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade.flipX = !item.grade.flipX;
    syncCropControls();
    scheduleRender();
  });

  els.btnFlipY.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    pushUndo(item);
    item.grade.flipY = !item.grade.flipY;
    syncCropControls();
    scheduleRender();
  });

  // Fotoğrafa Basılı Tut → ORİJİNAL Göster & Önce/Sonra Sürükleme
  let draggingSplit = false;
  els.splitLine.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    draggingSplit = true;
    els.splitLine.setPointerCapture(e.pointerId);
  });
  els.splitLine.addEventListener('pointermove', (e) => {
    if (!draggingSplit) return;
    const rect = els.canvasHolder.getBoundingClientRect();
    state.splitPos = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    els.splitLine.style.left = `${state.splitPos * 100}%`;
    scheduleRender();
  });
  els.splitLine.addEventListener('pointerup', () => { draggingSplit = false; });
  els.splitLine.addEventListener('pointercancel', () => { draggingSplit = false; });

  const startHoldOrig = (e) => {
    if (state.splitMode || !getActiveItem() || e.target.closest('#splitLine')) return;
    state.holdingOriginal = true;
    els.originalPill.style.display = 'block';
    renderPreview();
  };
  const endHoldOrig = () => {
    if (!state.holdingOriginal) return;
    state.holdingOriginal = false;
    els.originalPill.style.display = 'none';
    renderPreview();
  };
  els.canvasWrap.addEventListener('pointerdown', startHoldOrig);
  window.addEventListener('pointerup', endHoldOrig);
  window.addEventListener('pointercancel', endHoldOrig);

  // Dışa Aktarma Alt Çekmecesi
  els.btnOpenExport.addEventListener('click', () => {
    if (!getActiveItem()) return;
    els.exportStatus.style.display = 'none';
    els.btnDownloadAll.style.display = state.items.length > 1 ? 'block' : 'none';
    if (state.items.length > 1) {
      els.btnDownloadAll.textContent = `⬇ Tümünü İndir (${state.items.length} Fotoğraf)`;
    }
    els.exportSheet.style.display = 'flex';
  });

  const closeSheet = () => { els.exportSheet.style.display = 'none'; };
  $('btnCloseExport').addEventListener('click', closeSheet);
  els.exportSheet.addEventListener('click', (e) => {
    if (e.target === els.exportSheet) closeSheet();
  });

  els.expQuality.addEventListener('input', () => {
    els.expQualityVal.textContent = `${els.expQuality.value}%`;
  });

  els.expWatermark.addEventListener('change', () => {
    try { localStorage.setItem(STORAGE_WM_KEY, els.expWatermark.value); } catch {}
  });

  const getExportOpts = () => ({
    quality: (Number(els.expQuality.value) || 95) / 100,
    maxDim: Number(els.expMaxDim.value) || 4096,
    watermarkText: els.expWatermark.value || ''
  });

  els.btnSharePhoto.addEventListener('click', async () => {
    const item = getActiveItem();
    if (!item) return;
    try {
      els.exportStatus.textContent = 'Tam kalitede JPEG hazırlanıyor...';
      els.exportStatus.style.display = 'block';
      const { blob, fileName } = await renderFullResJpegBlob(item, getExportOpts());
      const file = new File([blob], fileName, { type: 'image/jpeg' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'LumaGrade' });
        showToast('Paylaşım açıldı.', 'success');
      } else {
        triggerDownload(blob, fileName);
        showToast('JPEG indirildi.', 'success');
      }
      closeSheet();
    } catch (err) {
      if (err?.name !== 'AbortError') showToast('Kaydetme hatası: ' + err.message, 'error');
    } finally {
      els.exportStatus.style.display = 'none';
    }
  });

  els.btnDownloadPhoto.addEventListener('click', async () => {
    const item = getActiveItem();
    if (!item) return;
    try {
      els.exportStatus.textContent = 'Tam kalitede JPEG hazırlanıyor...';
      els.exportStatus.style.display = 'block';
      const { blob, fileName } = await renderFullResJpegBlob(item, getExportOpts());
      triggerDownload(blob, fileName);
      showToast('JPEG indirildi.', 'success');
      closeSheet();
    } catch (err) {
      showToast('İndirme hatası: ' + err.message, 'error');
    } finally {
      els.exportStatus.style.display = 'none';
    }
  });

  els.btnDownloadAll.addEventListener('click', async () => {
    if (!state.items.length) return;
    const opts = getExportOpts();
    els.exportStatus.style.display = 'block';
    try {
      for (let i = 0; i < state.items.length; i++) {
        els.exportStatus.textContent = `İşleniyor: ${i + 1} / ${state.items.length}...`;
        const { blob, fileName } = await renderFullResJpegBlob(state.items[i], opts);
        triggerDownload(blob, fileName);
        await new Promise((r) => setTimeout(r, 320));
      }
      showToast(`${state.items.length} fotoğraf JPEG olarak indirildi.`, 'success');
      closeSheet();
    } catch (err) {
      showToast('Toplu indirme hatası: ' + err.message, 'error');
    } finally {
      els.exportStatus.style.display = 'none';
    }
  });
}

function init() {
  try {
    const savedWm = localStorage.getItem(STORAGE_WM_KEY);
    if (savedWm) els.expWatermark.value = savedWm;
  } catch {}

  renderLutCategories();
  renderLutStrip();
  syncLightControls();
  syncColorControls();
  syncCropControls();
  bindEvents();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
