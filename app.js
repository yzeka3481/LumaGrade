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
  isIdentityGrade,
  parseCubeLut,
  analyzeImageForSuggestions
} from './grading.js';
import { getPocket3DlogMLut } from './pocket3_lut.js';
import { createWebGLVideoGrader } from './webgl_grader.js';

const STORAGE_WM_KEY = 'lumagrade_mobile_wm_v1';

const MOBILE_CATS = [
  { id: 'all', name: 'Tümü' },
  { id: 'video', name: 'Video (Log)' },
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
  items: [], // [{ id, mediaType:'photo'|'video', name, file, objectUrl, duration, origWidth, origHeight, thumbUrl, previewImageData, grade, presetId, customCube, undoStack, analysis, suggestDismissed, trimStart, trimEnd }]
  activeIdx: -1,
  activeTab: 'lut',
  lutCat: 'all',
  activeLightKey: 'exposure',
  activeColorKey: 'temperature',
  activeGeomKey: 'straighten',

  splitMode: false,
  splitPos: 0.5,
  holdingOriginal: false,

  // Video canlı oynatma
  videoPlaying: false,
  videoRafId: null,
  videoExportCancel: null,

  // Tam ekran inceleme
  fsOpen: false,
  fsZoom: 1,
  fsPanX: 0,
  fsPanY: 0,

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
  btnFullscreen: $('btnFullscreen'),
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
  splitTagL: $('splitTagL'),
  splitTagR: $('splitTagR'),
  originalPill: $('originalPill'),
  videoPlayer: $('videoPlayer'),

  videoBar: $('videoBar'),
  btnVideoPlay: $('btnVideoPlay'),
  videoScrub: $('videoScrub'),
  videoTimeLabel: $('videoTimeLabel'),
  btnTrimIn: $('btnTrimIn'),
  btnTrimOut: $('btnTrimOut'),
  trimPill: $('trimPill'),
  btnTrimClear: $('btnTrimClear'),

  suggestBar: $('suggestBar'),
  suggestChips: $('suggestChips'),
  multiBar: $('multiBar'),
  multiThumbs: $('multiThumbs'),
  multiActions: $('multiActions'),
  btnToggleSelectAll: $('btnToggleSelectAll'),
  btnApplyToAll: $('btnApplyToAll'),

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

  // Tam ekran
  fsOverlay: $('fsOverlay'),
  fsHint: $('fsHint'),
  fsStage: $('fsStage'),
  fsHolder: $('fsHolder'),
  fsCanvas: $('fsCanvas'),
  fsSplitLine: $('fsSplitLine'),
  fsSplitTagL: $('fsSplitTagL'),
  fsSplitTagR: $('fsSplitTagR'),
  fsOriginalPill: $('fsOriginalPill'),
  btnFsPlay: $('btnFsPlay'),
  btnFsSplit: $('btnFsSplit'),
  btnFsZoom: $('btnFsZoom'),
  btnFsClose: $('btnFsClose'),

  // Dışa aktarma
  exportSheet: $('exportSheet'),
  exportSheetTitle: $('exportSheetTitle'),
  photoExportFields: $('photoExportFields'),
  videoExportFields: $('videoExportFields'),
  expQuality: $('expQuality'),
  expQualityVal: $('expQualityVal'),
  expMaxDim: $('expMaxDim'),
  expVideoRes: $('expVideoRes'),
  expWatermark: $('expWatermark'),
  exportProgWrap: $('exportProgWrap'),
  exportStatus: $('exportStatus'),
  exportProgFill: $('exportProgFill'),
  btnSharePhoto: $('btnSharePhoto'),
  btnShareLabel: $('btnShareLabel'),
  btnDownloadPhoto: $('btnDownloadPhoto'),
  btnDownloadLabel: $('btnDownloadLabel'),
  btnDownloadAll: $('btnDownloadAll'),
  btnCancelVideoExport: $('btnCancelVideoExport'),

  toastEl: $('toastEl')
};

const previewCtx = els.previewCanvas.getContext('2d', { willReadFrequently: true });
const fsCtx = els.fsCanvas.getContext('2d', { willReadFrequently: true });
const vidOffscreen = document.createElement('canvas');
const vidOffCtx = vidOffscreen.getContext('2d', { willReadFrequently: true });
let liveGlGrader = null;

function showToast(msg, type = 'info') {
  els.toastEl.textContent = msg;
  els.toastEl.className = `m-toast show ${type}`;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    els.toastEl.classList.remove('show');
  }, 2800);
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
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
  els.btnFullscreen.disabled = !hasItem;
  els.btnResetAll.disabled = !hasItem;
  els.btnOpenExport.disabled = !hasItem;
  els.btnSplitToggle.classList.toggle('active', state.splitMode);
  els.btnFsSplit.classList.toggle('active', state.splitMode);
}

function syncSplitUiVisibility() {
  const show = state.splitMode;
  const pct = `${state.splitPos * 100}%`;
  els.splitLine.style.display = show ? 'flex' : 'none';
  els.splitLine.style.left = pct;
  els.splitTagL.style.display = show ? 'inline-block' : 'none';
  els.splitTagR.style.display = show ? 'inline-block' : 'none';

  els.fsSplitLine.style.display = show ? 'flex' : 'none';
  els.fsSplitLine.style.left = pct;
  els.fsSplitTagL.style.display = show ? 'inline-block' : 'none';
  els.fsSplitTagR.style.display = show ? 'inline-block' : 'none';
  updateTopButtons();
}

// --- FOTOĞRAF & VİDEO ÇÖZÜMLEME ---
async function decodeImageFile(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {}
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Görsel okunamadı.'));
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
  const w = Math.max(2, Math.round(srcW * scale) & ~1);
  const h = Math.max(2, Math.round(srcH * scale) & ~1);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return { canvas: c, ctx, width: w, height: h };
}

function seekVideoElement(videoEl, timeSec) {
  return new Promise((resolve) => {
    const target = Math.max(0, Math.min(timeSec, Math.max(0, (videoEl.duration || 1) - 0.05)));
    if (Math.abs(videoEl.currentTime - target) < 0.03 && videoEl.readyState >= 2) {
      resolve();
      return;
    }
    const done = () => {
      videoEl.removeEventListener('seeked', done);
      videoEl.removeEventListener('error', done);
      resolve();
    };
    videoEl.addEventListener('seeked', done, { once: true });
    videoEl.addEventListener('error', done, { once: true });
    videoEl.currentTime = target;
  });
}

async function decodeVideoFile(file) {
  const objectUrl = URL.createObjectURL(file);
  const tempVid = document.createElement('video');
  tempVid.muted = true;
  tempVid.playsInline = true;
  tempVid.preload = 'auto';
  tempVid.src = objectUrl;

  await new Promise((resolve, reject) => {
    const ok = () => { cleanup(); resolve(); };
    const err = () => { cleanup(); reject(new Error('Tarayıcı bu video formatını/kodeğini desteklemiyor.')); };
    const cleanup = () => {
      tempVid.removeEventListener('loadeddata', ok);
      tempVid.removeEventListener('error', err);
    };
    tempVid.addEventListener('loadeddata', ok);
    tempVid.addEventListener('error', err);
    tempVid.load();
  });

  const duration = Number.isFinite(tempVid.duration) ? tempVid.duration : 0;
  const origWidth = tempVid.videoWidth || 1280;
  const origHeight = tempVid.videoHeight || 720;

  await seekVideoElement(tempVid, Math.min(0.4, duration * 0.1));

  // Mobilde canlı 30fps renklendirme için önizleme genişliği maks 720px
  const prev = makeScaledCanvas(tempVid, origWidth, origHeight, 720, 480_000);
  const previewImageData = prev.ctx.getImageData(0, 0, prev.width, prev.height);

  const thumb = makeScaledCanvas(tempVid, origWidth, origHeight, 110, 20_000);
  const thumbUrl = thumb.canvas.toDataURL('image/jpeg', 0.72);
  tempVid.src = '';

  return { objectUrl, duration, origWidth, origHeight, previewImageData, thumbUrl };
}

async function handleSelectedFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => {
    const t = f.type || '';
    return (
      t.startsWith('image/') ||
      t.startsWith('video/') ||
      /\.(jpe?g|png|webp|heic|heif|mp4|mov|m4v|webm|mkv|avi|3gp|mts|m2ts)$/i.test(f.name)
    );
  });
  if (!files.length) {
    showToast('Lütfen en az bir fotoğraf veya video seçin.', 'error');
    return;
  }

  let addedPhotos = 0;
  let addedVideos = 0;
  let firstAddedIdx = -1;

  for (const file of files) {
    const isVideo =
      file.type.startsWith('video/') ||
      /\.(mp4|mov|m4v|webm|mkv|avi|3gp|mts|m2ts)$/i.test(file.name);
    const lower = file.name.toLowerCase();
    let cameraHint = null;
    if (lower.startsWith('dsc') || lower.includes('a7r') || lower.startsWith('c00')) cameraHint = 'sony-a7r4';
    else if (lower.startsWith('img_') || lower.includes('iphone')) cameraHint = 'iphone';
    else if (lower.startsWith('dji_')) cameraHint = 'osmo-pocket';

    try {
      if (isVideo) {
        showToast(`Video hazırlanıyor: ${file.name}...`, 'info');
        const info = await decodeVideoFile(file);
        const analysis = analyzeImageForSuggestions(info.previewImageData, {
          mediaType: 'video',
          isRaw: false,
          cameraHint
        });
        const newItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          mediaType: 'video',
          name: file.name,
          file,
          objectUrl: info.objectUrl,
          duration: info.duration,
          origWidth: info.origWidth,
          origHeight: info.origHeight,
          thumbUrl: info.thumbUrl,
          previewImageData: info.previewImageData,
          grade: cloneGrade(DEFAULT_GRADE),
          presetId: 'original',
          customCube: null,
          undoStack: [],
          analysis,
          suggestDismissed: false,
          selected: true,
          trimStart: 0,
          trimEnd: 0
        };
        if (firstAddedIdx === -1) firstAddedIdx = state.items.length;
        state.items.push(newItem);
        addedVideos++;
      } else {
        const decoded = await decodeImageFile(file);
        const prev = makeScaledCanvas(decoded.source, decoded.width, decoded.height, 1080, 1_500_000);
        const previewImageData = prev.ctx.getImageData(0, 0, prev.width, prev.height);
        const thumb = makeScaledCanvas(decoded.source, decoded.width, decoded.height, 110, 20_000);
        const thumbUrl = thumb.canvas.toDataURL('image/jpeg', 0.72);
        decoded.close();

        const analysis = analyzeImageForSuggestions(previewImageData, {
          mediaType: 'photo',
          isRaw: false,
          cameraHint
        });

        const newItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          mediaType: 'photo',
          name: file.name,
          file,
          objectUrl: null,
          duration: 0,
          origWidth: decoded.width,
          origHeight: decoded.height,
          thumbUrl,
          previewImageData,
          grade: cloneGrade(DEFAULT_GRADE),
          presetId: 'original',
          customCube: null,
          undoStack: [],
          analysis,
          suggestDismissed: false,
          selected: true,
          trimStart: 0,
          trimEnd: 0
        };
        if (firstAddedIdx === -1) firstAddedIdx = state.items.length;
        state.items.push(newItem);
        addedPhotos++;
      }
    } catch (err) {
      showToast(`"${file.name}" açılamadı: ${err.message}`, 'error');
    }
  }

  if (addedPhotos + addedVideos > 0) {
    selectItem(firstAddedIdx);
    const parts = [];
    if (addedPhotos) parts.push(`${addedPhotos} fotoğraf`);
    if (addedVideos) parts.push(`${addedVideos} video`);
    showToast(`${parts.join(' ve ')} yüklendi.`, 'success');
  }
}

function stopVideoPlayback() {
  const wasPlaying = state.videoPlaying;
  state.videoPlaying = false;
  if (state.videoRafId) {
    cancelAnimationFrame(state.videoRafId);
    state.videoRafId = null;
  }
  const v = els.videoPlayer;
  v.pause();
  els.btnVideoPlay.textContent = '▶';
  els.btnFsPlay.textContent = '▶ Oynat';

  // Duraklatınca o anki tam kareyi önizleme buffer'ına al (slider/tam ekran anında çalışsın)
  const item = getActiveItem();
  if (wasPlaying && item && item.mediaType === 'video' && v.readyState >= 2) {
    const pw = item.previewImageData.width;
    const ph = item.previewImageData.height;
    vidOffscreen.width = pw;
    vidOffscreen.height = ph;
    vidOffCtx.drawImage(v, 0, 0, pw, ph);
    item.previewImageData = vidOffCtx.getImageData(0, 0, pw, ph);
    scheduleRender();
  }
}

function selectItem(idx) {
  if (idx < 0 || idx >= state.items.length) return;
  stopVideoPlayback();
  state.activeIdx = idx;
  const item = getActiveItem();

  els.emptyState.style.display = 'none';
  els.viewerArea.style.display = 'flex';
  els.previewCanvas.width = item.previewImageData.width;
  els.previewCanvas.height = item.previewImageData.height;

  if (item.mediaType === 'video') {
    els.videoBar.style.display = 'flex';
    els.videoPlayer.src = item.objectUrl;
    els.videoPlayer.load();
    els.videoScrub.max = String(Math.max(0.1, item.duration || 10));
    els.videoScrub.value = String(item.trimStart || 0);
    els.videoTimeLabel.textContent = `${formatTime(item.trimStart || 0)}/${formatTime(item.duration)}`;
    updateTrimBadge();
    if (state.lutCat === 'all') {
      state.lutCat = 'video';
      renderLutCategories();
    }
  } else {
    els.videoBar.style.display = 'none';
    if (state.lutCat === 'video') {
      state.lutCat = 'all';
      renderLutCategories();
    }
  }

  renderMultiBar();
  renderSuggestBar();
  syncAllUi();
  fitCanvasHolders();
  requestAnimationFrame(() => fitCanvasHolders());
  scheduleRender();
}

function updateTrimBadge() {
  const item = getActiveItem();
  if (!item || item.mediaType !== 'video') return;
  const hasTrim = item.trimStart > 0.05 || (item.trimEnd > 0.05 && item.trimEnd < item.duration - 0.1);
  if (hasTrim) {
    const endT = item.trimEnd > 0 ? item.trimEnd : item.duration;
    els.trimPill.textContent = `${formatTime(item.trimStart)}–${formatTime(endT)}`;
    els.trimPill.style.display = 'inline-block';
    els.btnTrimClear.style.display = 'inline-block';
  } else {
    els.trimPill.style.display = 'none';
    els.btnTrimClear.style.display = 'none';
  }
}

async function toggleVideoPlayback() {
  const item = getActiveItem();
  if (!item || item.mediaType !== 'video') return;
  if (state.videoPlaying) {
    stopVideoPlayback();
    return;
  }

  const v = els.videoPlayer;
  try {
    if (v.readyState < 2) {
      await new Promise((resolve, reject) => {
        const ok = () => { cleanup(); resolve(); };
        const err = () => { cleanup(); reject(new Error('Video oynatılamadı.')); };
        const cleanup = () => {
          v.removeEventListener('loadeddata', ok);
          v.removeEventListener('error', err);
        };
        v.addEventListener('loadeddata', ok);
        v.addEventListener('error', err);
        v.load();
      });
    }

    const startT = item.trimStart || 0;
    const endT = item.trimEnd > startT ? item.trimEnd : item.duration;
    if (v.currentTime < startT || v.currentTime >= endT - 0.05) {
      v.currentTime = startT;
    }

    const pw = item.previewImageData.width;
    const ph = item.previewImageData.height;
    vidOffscreen.width = pw;
    vidOffscreen.height = ph;

    if (!liveGlGrader) liveGlGrader = createWebGLVideoGrader();
    if (liveGlGrader) liveGlGrader.uploadLut(item.grade, item.customCube);

    await v.play();
    state.videoPlaying = true;
    els.btnVideoPlay.textContent = '⏸';
    els.btnFsPlay.textContent = '⏸ Duraklat';

    const drawLiveFrame = () => {
      if (!state.videoPlaying) return;
      if (v.ended || (endT > 0 && v.currentTime >= endT)) {
        v.currentTime = startT;
      }
      if (v.readyState >= 2) {
        if (liveGlGrader && !state.holdingOriginal && !state.splitMode) {
          const glCanvas = liveGlGrader.renderFrame(v, pw, ph, pw, ph, item.grade, item.customCube, false);
          previewCtx.drawImage(glCanvas, 0, 0, pw, ph);
          if (state.fsOpen) {
            if (els.fsCanvas.width !== pw || els.fsCanvas.height !== ph) {
              els.fsCanvas.width = pw;
              els.fsCanvas.height = ph;
            }
            fsCtx.drawImage(glCanvas, 0, 0, pw, ph);
          }
        } else if (state.holdingOriginal) {
          previewCtx.drawImage(v, 0, 0, pw, ph);
          if (state.fsOpen) fsCtx.drawImage(v, 0, 0, pw, ph);
        } else if (liveGlGrader && state.splitMode) {
          const glCanvas = liveGlGrader.renderFrame(v, pw, ph, pw, ph, item.grade, item.customCube, false);
          const splitX = Math.max(0, Math.min(pw, Math.round(pw * state.splitPos)));
          previewCtx.drawImage(glCanvas, 0, 0, pw, ph);
          previewCtx.drawImage(v, 0, 0, (splitX / pw) * (v.videoWidth || pw), v.videoHeight || ph, 0, 0, splitX, ph);
          if (state.fsOpen) {
            if (els.fsCanvas.width !== pw || els.fsCanvas.height !== ph) {
              els.fsCanvas.width = pw;
              els.fsCanvas.height = ph;
            }
            fsCtx.drawImage(els.previewCanvas, 0, 0);
          }
        } else {
          vidOffCtx.drawImage(v, 0, 0, pw, ph);
          item.previewImageData = vidOffCtx.getImageData(0, 0, pw, ph);
          renderPreview();
        }
        els.videoScrub.value = String(v.currentTime);
        els.videoTimeLabel.textContent = `${formatTime(v.currentTime)}/${formatTime(item.duration)}`;
      }
      if (typeof v.requestVideoFrameCallback === 'function') {
        v.requestVideoFrameCallback(drawLiveFrame);
      } else {
        state.videoRafId = requestAnimationFrame(drawLiveFrame);
      }
    };

    if (typeof v.requestVideoFrameCallback === 'function') {
      v.requestVideoFrameCallback(drawLiveFrame);
    } else {
      state.videoRafId = requestAnimationFrame(drawLiveFrame);
    }
  } catch (err) {
    stopVideoPlayback();
    showToast(err.message || 'Video oynatılamadı.', 'error');
  }
}

async function scrubActiveVideo(timeSec) {
  const item = getActiveItem();
  if (!item || item.mediaType !== 'video') return;
  const v = els.videoPlayer;
  els.videoTimeLabel.textContent = `${formatTime(timeSec)}/${formatTime(item.duration)}`;
  if (state.videoPlaying) {
    v.currentTime = timeSec;
    return;
  }
  await seekVideoElement(v, timeSec);
  if (v.readyState >= 2) {
    const pw = item.previewImageData.width;
    const ph = item.previewImageData.height;
    vidOffscreen.width = pw;
    vidOffscreen.height = ph;
    vidOffCtx.drawImage(v, 0, 0, pw, ph);
    item.previewImageData = vidOffCtx.getImageData(0, 0, pw, ph);
    scheduleRender();
  }
}

function removeItemAt(idx) {
  if (idx < 0 || idx >= state.items.length) return;
  const [removed] = state.items.splice(idx, 1);
  if (removed?.objectUrl) {
    try { URL.revokeObjectURL(removed.objectUrl); } catch {}
  }

  if (state.items.length === 0) {
    stopVideoPlayback();
    closeFullscreen();
    state.activeIdx = -1;
    state.splitMode = false;
    els.viewerArea.style.display = 'none';
    els.emptyState.style.display = 'grid';
    els.multiBar.style.display = 'none';
    els.videoBar.style.display = 'none';
    els.suggestBar.style.display = 'none';
    syncAllUi();
    showToast('Medya silindi.', 'info');
    return;
  }

  let nextIdx = state.activeIdx;
  if (idx < state.activeIdx) nextIdx = state.activeIdx - 1;
  else if (idx === state.activeIdx) nextIdx = Math.min(idx, state.items.length - 1);
  selectItem(nextIdx);
  showToast(`"${removed.name}" listeden kaldırıldı.`, 'info');
}

function isItemEdited(it) {
  if (!it) return false;
  return Boolean(it.customCube) || !isIdentityGrade(it.grade);
}

function updateMultiEditedDots() {
  const dots = els.multiThumbs.querySelectorAll('.m-thumb-edited');
  dots.forEach((dot) => {
    const idx = Number(dot.dataset.idx);
    const it = state.items[idx];
    dot.style.display = isItemEdited(it) ? 'block' : 'none';
  });
}

function renderMultiBar() {
  if (state.items.length === 0) {
    els.multiBar.style.display = 'none';
    return;
  }
  els.multiBar.style.display = 'flex';
  els.multiThumbs.innerHTML = '';

  const totalCount = state.items.length;
  const selCount = state.items.filter((x) => x.selected).length;

  state.items.forEach((it, i) => {
    const wrap = document.createElement('div');
    wrap.className = `m-thumb ${i === state.activeIdx ? 'active' : ''} ${it.selected ? '' : 'unselected'}`;

    const img = document.createElement('img');
    img.src = it.thumbUrl;
    img.alt = '';
    wrap.appendChild(img);

    const chk = document.createElement('button');
    chk.className = `m-thumb-chk ${it.selected ? 'checked' : ''}`;
    chk.textContent = '✓';
    chk.title = it.selected ? 'Kayıt seçiminden çıkar' : 'Kaydetmek için seç';
    chk.addEventListener('click', (e) => {
      e.stopPropagation();
      it.selected = !it.selected;
      renderMultiBar();
    });
    wrap.appendChild(chk);

    const del = document.createElement('button');
    del.className = 'm-thumb-del';
    del.textContent = '×';
    del.title = 'Listeden sil';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      removeItemAt(i);
    });
    wrap.appendChild(del);

    if (it.mediaType === 'video') {
      const badge = document.createElement('span');
      badge.className = 'm-thumb-vid';
      badge.textContent = 'VID';
      wrap.appendChild(badge);
    }

    const editedDot = document.createElement('span');
    editedDot.className = 'm-thumb-edited';
    editedDot.dataset.idx = String(i);
    editedDot.title = 'Düzenlendi';
    editedDot.style.display = isItemEdited(it) ? 'block' : 'none';
    wrap.appendChild(editedDot);

    wrap.addEventListener('click', () => selectItem(i));
    els.multiThumbs.appendChild(wrap);
  });

  if (totalCount > 1) {
    els.multiActions.style.display = 'flex';
    els.btnToggleSelectAll.textContent = `✓ ${selCount}/${totalCount}`;
  } else {
    els.multiActions.style.display = 'none';
  }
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
  btnSmart.textContent = '✨ Akıllı Denge';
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

// --- PIKSEL HASSASİYETLİ ORAN KORUYUCU SIĞDIRMA (9:16 DAHİL KESİNTİSİZ) ---
function fitSingleHolder(wrapEl, holderEl, imgW, imgH, padX = 6, padY = 4) {
  if (!wrapEl || !holderEl || !imgW || !imgH) return;
  const availW = Math.max(40, wrapEl.clientWidth - padX * 2);
  const availH = Math.max(40, wrapEl.clientHeight - padY * 2);
  if (availW <= 40 || availH <= 40) return;
  const scale = Math.min(availW / imgW, availH / imgH);
  const dispW = Math.max(2, Math.floor(imgW * scale));
  const dispH = Math.max(2, Math.floor(imgH * scale));
  holderEl.style.width = `${dispW}px`;
  holderEl.style.height = `${dispH}px`;
}

function fitCanvasHolders() {
  const item = getActiveItem();
  if (!item || !item.previewImageData) return;
  const { width, height } = item.previewImageData;
  fitSingleHolder(els.canvasWrap, els.canvasHolder, width, height, 6, 4);
  if (state.fsOpen) {
    fitSingleHolder(els.fsStage, els.fsHolder, width, height, 6, 6);
  }
}

// --- CANLI RENDER (NORMAL + TAM EKRAN SENKRON) ---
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

  let outputImageData;

  if (state.holdingOriginal) {
    outputImageData = item.previewImageData;
  } else {
    applyGradeToBuffer(srcData, state.gradedImageData.data, width, height, 4, item.grade, item.customCube);
    applyPerspectiveWarpToBuffer(state.gradedImageData.data, width, height, 4, item.grade);

    const effSharpen = (item.grade.sharpen || 0) * ((item.grade.lutStrength ?? 100) / 100);
    if (effSharpen > 0 && !state.videoPlaying) {
      applySharpenRGBA(state.gradedImageData.data, width, height, effSharpen);
    }

    if (state.splitMode) {
      const splitX = Math.max(0, Math.min(width, Math.round(width * state.splitPos)));
      const combined = new ImageData(new Uint8ClampedArray(state.gradedImageData.data), width, height);
      for (let y = 0; y < height; y++) {
        const row = y * width * 4;
        combined.data.set(srcData.subarray(row, row + splitX * 4), row);
      }
      outputImageData = combined;
    } else {
      outputImageData = state.gradedImageData;
    }
  }

  previewCtx.putImageData(outputImageData, 0, 0);
  if (!state.videoPlaying) updateMultiEditedDots();

  if (state.fsOpen) {
    if (els.fsCanvas.width !== width || els.fsCanvas.height !== height) {
      els.fsCanvas.width = width;
      els.fsCanvas.height = height;
    }
    fsCtx.putImageData(outputImageData, 0, 0);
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
  applyFullscreenTransform();
}

function applyFullscreenTransform() {
  if (!state.fsOpen) return;
  const item = getActiveItem();
  const angle = Number(item?.grade.straighten || 0);
  const rot90 = ((Number(item?.grade.rotate90 || 0) % 360) + 360) % 360;
  const rad = Math.abs((angle * Math.PI) / 180);
  const autoScale = rad > 0.001 ? 1 + Math.sin(rad) * 1.15 : 1;
  const totalScale = state.fsZoom * autoScale;
  els.fsCanvas.style.transform = `translate(${state.fsPanX}px, ${state.fsPanY}px) scale(${totalScale}) rotate(${angle + rot90}deg)`;
  els.btnFsZoom.textContent = state.fsZoom > 1.05 ? 'Sığdır' : '2× Yakınlaştır';
  els.btnFsZoom.classList.toggle('active', state.fsZoom > 1.05);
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
function getBuiltinCube(preset) {
  if (!preset?.builtinCubeId) return null;
  if (preset.builtinCubeId === 'pocket3-dlogm-v1') return getPocket3DlogMLut();
  return null;
}

function getFilteredPresets() {
  if (state.lutCat === 'all') return PRESETS;
  if (state.lutCat === 'video') {
    return PRESETS.filter(
      (p) =>
        p.media === 'video' ||
        p.id === 'original' ||
        Boolean(p.builtinCubeId) ||
        (p.grade?.inputProfile && p.grade.inputProfile !== 'none')
    );
  }
  return PRESETS.filter((p) => p.camera === state.lutCat || p.id === 'original');
}

function renderLutCategories() {
  els.lutCatPills.innerHTML = '';
  for (const cat of MOBILE_CATS) {
    const btn = document.createElement('button');
    btn.className = `m-cat-pill ${cat.id === 'video' ? 'is-vid' : ''} ${state.lutCat === cat.id ? 'active' : ''}`;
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
  for (const preset of getFilteredPresets()) {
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
    showToast('Önce bir fotoğraf veya video seçin.', 'error');
    return;
  }
  const cubeLut = preset.builtinCubeId ? getBuiltinCube(preset) : null;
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
  item.customCube = cubeLut;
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

// --- PARAMETRE ŞERİTLERİ ---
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
  updateMultiEditedDots();
}

function syncAllUi() {
  const item = getActiveItem();
  const str = item ? Number(item.grade.lutStrength ?? 100) : 100;
  els.ctrlLutStrength.value = String(str);
  els.valLutStrength.textContent = `${Math.round(str)}%`;

  const activePresetObj = PRESETS.find((p) => p.id === item?.presetId);
  if (item?.customCube && !activePresetObj?.builtinCubeId) {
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
  syncSplitUiVisibility();
}

// --- ORTAK FİLİGRAN ÇİZİMİ ---
function drawWatermarkOnCtx(ctx, w, h, text) {
  const wm = (text || '').trim();
  if (!wm) return;
  const fontSize = Math.max(16, Math.round(Math.min(w, h) * 0.028));
  const pad = Math.round(fontSize * 1.1);
  ctx.save();
  ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = Math.round(fontSize * 0.35);
  ctx.fillStyle = 'rgba(255,255,255,0.74)';
  ctx.fillText(wm, w - pad, h - pad);
  ctx.restore();
}

// --- TAM ÇÖZÜNÜRLÜKLÜ JPEG DIŞA AKTARMA ---
async function renderFullResJpegBlob(item, { quality = 0.95, maxDim = 4096, watermarkText = '' }) {
  const decoded = await decodeImageFile(item.file);
  try {
    const work = makeScaledCanvas(decoded.source, decoded.width, decoded.height, maxDim, 15_500_000);
    const imgData = work.ctx.getImageData(0, 0, work.width, work.height);

    applyGradeToBuffer(imgData.data, imgData.data, work.width, work.height, 4, item.grade, item.customCube);
    applyPerspectiveWarpToBuffer(imgData.data, work.width, work.height, 4, item.grade);

    const effSharpen = (item.grade.sharpen || 0) * ((item.grade.lutStrength ?? 100) / 100);
    if (effSharpen > 0) {
      applySharpenRGBA(imgData.data, work.width, work.height, effSharpen);
    }
    work.ctx.putImageData(imgData, 0, 0);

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

    const aspect = item.grade.cropAspect || 'original';
    if (aspect !== 'original') {
      const rect = computeCropRect(curCanvas.width, curCanvas.height, aspect);
      const cc = document.createElement('canvas');
      cc.width = rect.width;
      cc.height = rect.height;
      cc.getContext('2d').drawImage(curCanvas, rect.left, rect.top, rect.width, rect.height, 0, 0, rect.width, rect.height);
      curCanvas = cc;
    }

    drawWatermarkOnCtx(curCanvas.getContext('2d'), curCanvas.width, curCanvas.height, watermarkText);

    const blob = await new Promise((resolve, reject) => {
      curCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG oluşturulamadı.'))), 'image/jpeg', quality);
    });
    const baseName = item.name.replace(/\.[^.]+$/, '');
    return { blob, fileName: `${baseName}_graded.jpg`, mime: 'image/jpeg' };
  } finally {
    decoded.close();
  }
}

// --- CİHAZ İÇİ SESLİ VIDEO DIŞA AKTARMA (MP4 / WebM) ---
function pickBestVideoMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: '', ext: 'webm' };
}

async function renderGradedVideoBlob(item, { maxH = 1080, watermarkText = '', onProgress }) {
  const codec = pickBestVideoMime();
  if (!codec) {
    throw new Error('Bu tarayıcı cihaz içi video kaydını (MediaRecorder) desteklemiyor.');
  }

  stopVideoPlayback();

  const srcVid = document.createElement('video');
  srcVid.playsInline = true;
  srcVid.preload = 'auto';
  srcVid.src = item.objectUrl;

  await new Promise((resolve, reject) => {
    const ok = () => { cleanup(); resolve(); };
    const err = () => { cleanup(); reject(new Error('Video okunamadı.')); };
    const cleanup = () => {
      srcVid.removeEventListener('loadeddata', ok);
      srcVid.removeEventListener('error', err);
    };
    srcVid.addEventListener('loadeddata', ok);
    srcVid.addEventListener('error', err);
    srcVid.load();
  });

  const startT = Math.max(0, item.trimStart || 0);
  const endT = item.trimEnd > startT ? Math.min(item.trimEnd, srcVid.duration) : srcVid.duration;
  const clipDur = Math.max(0.2, endT - startT);

  // Hedef boyutları hesapla (çift sayıya yuvarla, maks 1920px mobil hız için)
  let rawW = srcVid.videoWidth || 1280;
  let rawH = srcVid.videoHeight || 720;
  const capDim = maxH > 0 ? Math.min(maxH, 1080) : 1920;
  const scale = Math.min(1, capDim / Math.max(rawW, rawH));
  rawW = Math.max(2, Math.round(rawW * scale) & ~1);
  rawH = Math.max(2, Math.round(rawH * scale) & ~1);

  const workCanvas = document.createElement('canvas');
  workCanvas.width = rawW;
  workCanvas.height = rawH;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

  // Kırpma & 90° döndürme çıktı boyutu
  const rot90 = ((Number(item.grade.rotate90 || 0) % 360) + 360) % 360;
  const swap = rot90 === 90 || rot90 === 270;
  const rotW = swap ? rawH : rawW;
  const rotH = swap ? rawW : rawH;
  const cropRect = computeCropRect(rotW, rotH, item.grade.cropAspect || 'original');

  const outCanvas = document.createElement('canvas');
  outCanvas.width = Math.max(2, cropRect.width & ~1);
  outCanvas.height = Math.max(2, cropRect.height & ~1);
  const outCtx = outCanvas.getContext('2d');

  // WebGL GPU 3D LUT işleyiciyi başlat (LUT yalnızca 1 kez hesaplanır -> <2ms/kare, sıfır takılma!)
  const hasPerspective =
    Math.abs(Number(item.grade.perspectiveX || 0)) > 0.1 ||
    Math.abs(Number(item.grade.perspectiveY || 0)) > 0.1;
  const glGrader = !hasPerspective ? createWebGLVideoGrader() : null;
  if (glGrader) {
    glGrader.uploadLut(item.grade, item.customCube);
  }

  // Ses yakalama (AudioContext üzerinden orijinal ses korunur)
  const canvasStream = outCanvas.captureStream(30);
  let audioCtx = null;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const sourceNode = audioCtx.createMediaElementSource(srcVid);
      const destNode = audioCtx.createMediaStreamDestination();
      sourceNode.connect(destNode);
      for (const track of destNode.stream.getAudioTracks()) {
        canvasStream.addTrack(track);
      }
    }
  } catch {
    srcVid.muted = true;
  }

  const bitrate = outCanvas.width >= 1000 || outCanvas.height >= 1000 ? 12_000_000 : 8_000_000;
  const recOpts = { videoBitsPerSecond: bitrate };
  if (codec.mime) recOpts.mimeType = codec.mime;

  const recorder = new MediaRecorder(canvasStream, recOpts);
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  await seekVideoElement(srcVid, startT);

  const paintOneFrame = () => {
    if (glGrader) {
      const glCanvas = glGrader.renderFrame(
        srcVid,
        rawW,
        rawH,
        outCanvas.width,
        outCanvas.height,
        item.grade,
        item.customCube,
        true
      );
      outCtx.drawImage(glCanvas, 0, 0, outCanvas.width, outCanvas.height);
    } else {
      workCtx.drawImage(srcVid, 0, 0, rawW, rawH);
      const frame = workCtx.getImageData(0, 0, rawW, rawH);
      applyGradeToBuffer(frame.data, frame.data, rawW, rawH, 4, item.grade, item.customCube);
      applyPerspectiveWarpToBuffer(frame.data, rawW, rawH, 4, item.grade);
      workCtx.putImageData(frame, 0, 0);

      outCtx.save();
      outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);
      outCtx.translate(outCanvas.width / 2, outCanvas.height / 2);
      const angle = Number(item.grade.straighten || 0);
      if (Math.abs(angle) > 0.05) {
        const rad = Math.abs((angle * Math.PI) / 180);
        const sc = Math.max(
          (rotW * Math.cos(rad) + rotH * Math.sin(rad)) / rotW,
          (rotH * Math.cos(rad) + rotW * Math.sin(rad)) / rotH
        );
        outCtx.scale(sc, sc);
      }
      if (rot90 || Math.abs(angle) > 0.05) {
        outCtx.rotate(((rot90 + angle) * Math.PI) / 180);
      }
      outCtx.drawImage(workCanvas, -rawW / 2, -rawH / 2);
      outCtx.restore();
    }
    drawWatermarkOnCtx(outCtx, outCanvas.width, outCanvas.height, watermarkText);
  };

  // İlk kareyi kayıt başlamadan önce çiz (siyah giriş karesi olmasın)
  if (srcVid.readyState >= 2) paintOneFrame();

  let canceled = false;
  let rafId = 0;
  let vfcId = 0;

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      state.videoExportCancel = null;
      if (rafId) cancelAnimationFrame(rafId);
      if (vfcId && typeof srcVid.cancelVideoFrameCallback === 'function') {
        try { srcVid.cancelVideoFrameCallback(vfcId); } catch {}
      }
      srcVid.pause();
      srcVid.src = '';
      if (glGrader) glGrader.destroy();
      if (audioCtx) audioCtx.close().catch(() => {});
    };

    state.videoExportCancel = () => {
      canceled = true;
      if (recorder.state !== 'inactive') recorder.stop();
    };

    recorder.onstop = () => {
      cleanup();
      if (canceled) {
        reject(new Error('İptal edildi.'));
        return;
      }
      const outMime = codec.mime ? codec.mime.split(';')[0] : 'video/webm';
      const blob = new Blob(chunks, { type: outMime });
      const baseName = item.name.replace(/\.[^.]+$/, '');
      resolve({ blob, fileName: `${baseName}_graded.${codec.ext}`, mime: outMime });
    };

    recorder.onerror = (e) => {
      cleanup();
      reject(new Error('Video kayıt hatası: ' + (e?.error?.message || 'bilinmeyen hata')));
    };

    const scheduleNext = () => {
      if (canceled) return;
      if (typeof srcVid.requestVideoFrameCallback === 'function') {
        vfcId = srcVid.requestVideoFrameCallback(drawFrame);
      } else {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const drawFrame = () => {
      if (canceled) return;
      if (srcVid.ended || srcVid.currentTime >= endT - 0.02) {
        onProgress?.(100);
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }

      if (srcVid.readyState >= 2) {
        paintOneFrame();
        const pct = Math.min(99, Math.max(1, Math.round(((srcVid.currentTime - startT) / clipDur) * 100)));
        onProgress?.(pct);
      }

      scheduleNext();
    };

    srcVid.addEventListener('ended', () => {
      if (!canceled && recorder.state !== 'inactive') {
        onProgress?.(100);
        recorder.stop();
      }
    }, { once: true });

    recorder.start(1000);
    srcVid.play().then(() => {
      scheduleNext();
    }).catch((err) => {
      cleanup();
      reject(new Error('Video dışa aktarma başlatılamadı: ' + err.message));
    });
  });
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

// --- TAM EKRAN İNCELEME MODU ---
function openFullscreen() {
  const item = getActiveItem();
  if (!item) return;
  state.fsOpen = true;
  state.fsZoom = 1;
  state.fsPanX = 0;
  state.fsPanY = 0;
  els.fsOverlay.style.display = 'flex';
  els.btnFsPlay.style.display = item.mediaType === 'video' ? 'inline-block' : 'none';
  els.btnFsPlay.textContent = state.videoPlaying ? '⏸ Duraklat' : '▶ Oynat';
  els.fsHint.textContent = item.mediaType === 'video'
    ? 'Basılı tut: Orijinal • Önce/Sonra ile karşılaştır'
    : 'Basılı tut: Orijinal • Çift dokun: 2× Yakınlaştır';
  syncSplitUiVisibility();
  fitCanvasHolders();
  requestAnimationFrame(() => fitCanvasHolders());
  renderPreview();
  applyFullscreenTransform();
}

function closeFullscreen() {
  state.fsOpen = false;
  state.fsZoom = 1;
  state.fsPanX = 0;
  state.fsPanY = 0;
  els.fsOverlay.style.display = 'none';
}

// --- KAYMASIZ ÖNCE/SONRA SÜRÜKLEME & BASILI TUT ORİJİNAL ---
function bindCanvasInteractions(holderEl, splitLineEl, origPillEl, isFullscreen = false) {
  let activeMode = null; // 'split' | 'hold' | 'pan'
  let startX = 0;
  let startY = 0;
  let basePanX = 0;
  let basePanY = 0;
  let lastTapAt = 0;

  const updateSplitFromClientX = (clientX) => {
    const rect = holderEl.getBoundingClientRect();
    if (!rect.width) return;
    state.splitPos = Math.max(0.04, Math.min(0.96, (clientX - rect.left) / rect.width));
    syncSplitUiVisibility();
    scheduleRender();
  };

  holderEl.addEventListener('pointerdown', (e) => {
    if (!getActiveItem()) return;
    e.preventDefault();

    // Tam ekranda çift dokunma ile 2x yakınlaştır / sığdır
    if (isFullscreen && !state.splitMode) {
      const now = Date.now();
      if (now - lastTapAt < 280) {
        lastTapAt = 0;
        if (state.fsZoom > 1.05) {
          state.fsZoom = 1;
          state.fsPanX = 0;
          state.fsPanY = 0;
        } else {
          state.fsZoom = 2.2;
          state.fsPanX = 0;
          state.fsPanY = 0;
        }
        applyFullscreenTransform();
        return;
      }
      lastTapAt = now;
    }

    if (state.splitMode) {
      activeMode = 'split';
      holderEl.setPointerCapture(e.pointerId);
      updateSplitFromClientX(e.clientX);
      return;
    }

    if (isFullscreen && state.fsZoom > 1.05) {
      activeMode = 'pan';
      startX = e.clientX;
      startY = e.clientY;
      basePanX = state.fsPanX;
      basePanY = state.fsPanY;
      holderEl.setPointerCapture(e.pointerId);
      return;
    }

    activeMode = 'hold';
    state.holdingOriginal = true;
    origPillEl.style.display = 'block';
    renderPreview();
  });

  holderEl.addEventListener('pointermove', (e) => {
    if (!activeMode) return;
    e.preventDefault();
    if (activeMode === 'split') {
      updateSplitFromClientX(e.clientX);
    } else if (activeMode === 'pan' && isFullscreen) {
      state.fsPanX = basePanX + (e.clientX - startX);
      state.fsPanY = basePanY + (e.clientY - startY);
      applyFullscreenTransform();
    }
  });

  const endInteraction = () => {
    if (activeMode === 'hold') {
      state.holdingOriginal = false;
      origPillEl.style.display = 'none';
      renderPreview();
    }
    activeMode = null;
  };

  holderEl.addEventListener('pointerup', endInteraction);
  holderEl.addEventListener('pointercancel', endInteraction);

  // iOS Safari ekstra touchmove kaymasını tamamen engelle
  holderEl.addEventListener('touchmove', (e) => {
    if (state.splitMode || (isFullscreen && state.fsZoom > 1.05)) {
      e.preventDefault();
    }
  }, { passive: false });

  void splitLineEl;
}

// --- OLAY BAĞLANTILARI ---
function bindEvents() {
  // Fotoğraf / Video seçme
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
      showToast('Önce bir fotoğraf veya video seçin.', 'error');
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
    syncSplitUiVisibility();
    scheduleRender();
  });
  els.btnFullscreen.addEventListener('click', openFullscreen);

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

  // Tam ekran butonları
  els.btnFsClose.addEventListener('click', closeFullscreen);
  els.btnFsPlay.addEventListener('click', toggleVideoPlayback);
  els.btnFsSplit.addEventListener('click', () => {
    state.splitMode = !state.splitMode;
    if (state.splitMode) {
      state.fsZoom = 1;
      state.fsPanX = 0;
      state.fsPanY = 0;
      applyFullscreenTransform();
    }
    syncSplitUiVisibility();
    scheduleRender();
  });
  els.btnFsZoom.addEventListener('click', () => {
    if (state.fsZoom > 1.05) {
      state.fsZoom = 1;
      state.fsPanX = 0;
      state.fsPanY = 0;
    } else {
      state.splitMode = false;
      syncSplitUiVisibility();
      state.fsZoom = 2.2;
      state.fsPanX = 0;
      state.fsPanY = 0;
      scheduleRender();
    }
    applyFullscreenTransform();
  });

  // Video kontrolleri & Kesme (Trim)
  els.btnVideoPlay.addEventListener('click', toggleVideoPlayback);
  els.videoScrub.addEventListener('input', () => {
    scrubActiveVideo(Number(els.videoScrub.value) || 0);
  });
  els.btnTrimIn.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item || item.mediaType !== 'video') return;
    const t = Number(els.videoScrub.value) || 0;
    item.trimStart = Math.round(t * 10) / 10;
    if (item.trimEnd > 0 && item.trimEnd <= item.trimStart) item.trimEnd = 0;
    updateTrimBadge();
    showToast(`Başlangıç kesildi: ${formatTime(item.trimStart)}`, 'info');
  });
  els.btnTrimOut.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item || item.mediaType !== 'video') return;
    const t = Number(els.videoScrub.value) || 0;
    item.trimEnd = Math.round(t * 10) / 10;
    if (item.trimStart >= item.trimEnd) item.trimStart = 0;
    updateTrimBadge();
    showToast(`Bitiş kesildi: ${formatTime(item.trimEnd)}`, 'info');
  });
  els.btnTrimClear.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    item.trimStart = 0;
    item.trimEnd = 0;
    updateTrimBadge();
  });

  $('btnCloseSuggest').addEventListener('click', () => {
    const item = getActiveItem();
    if (item) item.suggestDismissed = true;
    els.suggestBar.style.display = 'none';
  });

  els.btnToggleSelectAll.addEventListener('click', () => {
    const allSel = state.items.every((x) => x.selected);
    for (const it of state.items) it.selected = !allSel;
    renderMultiBar();
  });

  els.btnApplyToAll.addEventListener('click', () => {
    const active = getActiveItem();
    if (!active || state.items.length < 2) return;
    for (const it of state.items) {
      if (it === active) continue;
      pushUndo(it);
      it.grade = cloneGrade(active.grade);
      it.presetId = active.presetId;
      it.customCube = active.customCube;
    }
    updateMultiEditedDots();
    showToast(`Ayar ${state.items.length} öğeye uygulandı.`, 'success');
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
      showToast('Görüntü zaten düz görünüyor.', 'info');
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

  // Normal & Tam Ekran kaymasız Önce/Sonra + Basılı Tut + Yakınlaştırma
  bindCanvasInteractions(els.canvasHolder, els.splitLine, els.originalPill, false);
  bindCanvasInteractions(els.fsHolder, els.fsSplitLine, els.fsOriginalPill, true);

  // Dışa Aktarma Alt Çekmecesi
  const setExportBusy = (busy, label = '') => {
    els.exportProgWrap.style.display = busy ? 'flex' : 'none';
    if (label) els.exportStatus.textContent = label;
    els.btnSharePhoto.disabled = busy;
    els.btnDownloadPhoto.disabled = busy;
    els.btnDownloadAll.disabled = busy;
    const isVid = getActiveItem()?.mediaType === 'video';
    els.btnCancelVideoExport.style.display = busy && isVid ? 'block' : 'none';
  };

  els.btnOpenExport.addEventListener('click', () => {
    const item = getActiveItem();
    if (!item) return;
    stopVideoPlayback();
    const isVid = item.mediaType === 'video';
    const selectedPhotos = state.items.filter((i) => i.mediaType === 'photo' && i.selected);
    const totalPhotos = state.items.filter((i) => i.mediaType === 'photo').length;

    els.exportSheetTitle.textContent = isVid
      ? 'Video Kaydet & Paylaş'
      : totalPhotos > 1
      ? `JPEG Kaydet (${selectedPhotos.length}/${totalPhotos} seçili)`
      : 'JPEG Kaydet & Paylaş';
    els.photoExportFields.style.display = isVid ? 'none' : 'flex';
    els.videoExportFields.style.display = isVid ? 'flex' : 'none';

    if (isVid) {
      els.btnShareLabel.textContent = '📤 Videoyu Paylaş / Kaydet';
      els.btnDownloadLabel.textContent = '⬇ Video Olarak İndir';
      els.btnDownloadAll.style.display = 'none';
    } else if (selectedPhotos.length > 1) {
      els.btnShareLabel.textContent = `📤 Seçilileri Paylaş / Galeriye Kaydet (${selectedPhotos.length})`;
      els.btnDownloadLabel.textContent = '⬇ Sadece Bu Fotoğrafı İndir';
      els.btnDownloadAll.style.display = 'block';
      els.btnDownloadAll.textContent = `⬇ Seçili Fotoğrafları İndir (${selectedPhotos.length})`;
    } else {
      els.btnShareLabel.textContent = '📤 Paylaş / Galeriye Kaydet';
      els.btnDownloadLabel.textContent = '⬇ JPEG Olarak İndir';
      els.btnDownloadAll.style.display = 'none';
    }

    els.exportProgFill.style.width = '0%';
    setExportBusy(false);
    els.exportSheet.style.display = 'flex';
  });

  const closeSheet = () => {
    if (state.videoExportCancel) return;
    els.exportSheet.style.display = 'none';
  };
  $('btnCloseExport').addEventListener('click', closeSheet);
  els.exportSheet.addEventListener('click', (e) => {
    if (e.target === els.exportSheet) closeSheet();
  });

  els.btnCancelVideoExport.addEventListener('click', () => {
    state.videoExportCancel?.();
  });

  els.expQuality.addEventListener('input', () => {
    els.expQualityVal.textContent = `${els.expQuality.value}%`;
  });

  els.expWatermark.addEventListener('change', () => {
    try { localStorage.setItem(STORAGE_WM_KEY, els.expWatermark.value); } catch {}
  });

  async function produceActiveExport() {
    const item = getActiveItem();
    if (!item) return null;
    if (item.mediaType === 'video') {
      setExportBusy(true, 'Video hazırlanıyor (%0)...');
      return renderGradedVideoBlob(item, {
        maxH: Number(els.expVideoRes.value) || 0,
        watermarkText: els.expWatermark.value || '',
        onProgress: (pct) => {
          els.exportProgFill.style.width = `${pct}%`;
          els.exportStatus.textContent = `Video işleniyor (%${pct})...`;
        }
      });
    }
    setExportBusy(true, 'Tam kalitede JPEG hazırlanıyor...');
    els.exportProgFill.style.width = '65%';
    const res = await renderFullResJpegBlob(item, {
      quality: (Number(els.expQuality.value) || 95) / 100,
      maxDim: Number(els.expMaxDim.value) || 4096,
      watermarkText: els.expWatermark.value || ''
    });
    els.exportProgFill.style.width = '100%';
    return res;
  }

  els.btnSharePhoto.addEventListener('click', async () => {
    try {
      const item = getActiveItem();
      const selectedPhotos = state.items.filter((i) => i.mediaType === 'photo' && i.selected);

      // Birden fazla fotoğraf seçiliyse hepsini tek paylaşım menüsünde galeriye kaydet
      if (item?.mediaType === 'photo' && selectedPhotos.length > 1) {
        setExportBusy(true, `Hazırlanıyor: 1 / ${selectedPhotos.length}...`);
        const files = [];
        const blobs = [];
        for (let i = 0; i < selectedPhotos.length; i++) {
          els.exportStatus.textContent = `Hazırlanıyor: ${i + 1} / ${selectedPhotos.length}...`;
          els.exportProgFill.style.width = `${Math.round(((i + 1) / selectedPhotos.length) * 100)}%`;
          const res = await renderFullResJpegBlob(selectedPhotos[i], {
            quality: (Number(els.expQuality.value) || 95) / 100,
            maxDim: Number(els.expMaxDim.value) || 4096,
            watermarkText: els.expWatermark.value || ''
          });
          files.push(new File([res.blob], res.fileName, { type: res.mime }));
          blobs.push(res);
        }
        if (navigator.canShare && navigator.canShare({ files })) {
          await navigator.share({ files, title: 'LumaGrade' });
          showToast(`${files.length} fotoğraf paylaşıma hazır.`, 'success');
        } else {
          for (const res of blobs) {
            triggerDownload(res.blob, res.fileName);
            await new Promise((r) => setTimeout(r, 280));
          }
          showToast(`${blobs.length} seçili fotoğraf indirildi.`, 'success');
        }
        setExportBusy(false);
        els.exportSheet.style.display = 'none';
        return;
      }

      const res = await produceActiveExport();
      if (!res) return;
      const file = new File([res.blob], res.fileName, { type: res.mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'LumaGrade' });
        showToast('Paylaşım açıldı.', 'success');
      } else {
        triggerDownload(res.blob, res.fileName);
        showToast('Dosya indirildi.', 'success');
      }
      setExportBusy(false);
      els.exportSheet.style.display = 'none';
    } catch (err) {
      setExportBusy(false);
      if (err?.name !== 'AbortError') showToast(err.message || 'Kaydedilemedi.', 'error');
    }
  });

  els.btnDownloadPhoto.addEventListener('click', async () => {
    try {
      const res = await produceActiveExport();
      if (!res) return;
      triggerDownload(res.blob, res.fileName);
      showToast('Dosya indirildi.', 'success');
      setExportBusy(false);
      els.exportSheet.style.display = 'none';
    } catch (err) {
      setExportBusy(false);
      showToast(err.message || 'İndirilemedi.', 'error');
    }
  });

  els.btnDownloadAll.addEventListener('click', async () => {
    const photos = state.items.filter((i) => i.mediaType === 'photo' && i.selected);
    if (!photos.length) {
      showToast('Kaydetmek için şeritten en az bir fotoğraf işaretleyin (✓).', 'error');
      return;
    }
    setExportBusy(true, `Hazırlanıyor: 1 / ${photos.length}...`);
    try {
      for (let i = 0; i < photos.length; i++) {
        els.exportStatus.textContent = `İşleniyor: ${i + 1} / ${photos.length}...`;
        els.exportProgFill.style.width = `${Math.round(((i + 1) / photos.length) * 100)}%`;
        const res = await renderFullResJpegBlob(photos[i], {
          quality: (Number(els.expQuality.value) || 95) / 100,
          maxDim: Number(els.expMaxDim.value) || 4096,
          watermarkText: els.expWatermark.value || ''
        });
        triggerDownload(res.blob, res.fileName);
        await new Promise((r) => setTimeout(r, 320));
      }
      showToast(`${photos.length} seçili fotoğraf JPEG olarak indirildi.`, 'success');
      setExportBusy(false);
      els.exportSheet.style.display = 'none';
    } catch (err) {
      setExportBusy(false);
      showToast('Toplu indirme hatası: ' + err.message, 'error');
    }
  });
}

function syncAppHeight() {
  const standalone =
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  let h = window.visualViewport?.height || window.innerHeight;
  if (standalone && /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    const isPortrait = window.innerHeight >= window.innerWidth;
    const fullScreenH = isPortrait
      ? Math.max(window.screen.height, window.screen.width)
      : Math.min(window.screen.height, window.screen.width);
    if (fullScreenH > h && fullScreenH - h < 140) {
      h = fullScreenH;
    }
  }
  document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
  fitCanvasHolders();
}

function init() {
  try {
    const savedWm = localStorage.getItem(STORAGE_WM_KEY);
    if (savedWm) els.expWatermark.value = savedWm;
  } catch {}

  syncAppHeight();
  renderLutCategories();
  renderLutStrip();
  syncLightControls();
  syncColorControls();
  syncCropControls();
  bindEvents();

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => fitCanvasHolders());
    ro.observe(els.canvasWrap);
    ro.observe(els.fsStage);
  }
  window.addEventListener('resize', syncAppHeight);
  window.visualViewport?.addEventListener('resize', syncAppHeight);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    let swReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swReloaded) return;
      swReloaded = true;
      window.location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then((reg) => reg.update()).catch(() => {});
  }
}

init();
