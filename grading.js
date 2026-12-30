/**
 * LumaGrade - Paylaşımlı Color Grading, HSL, Ton Eğrisi & Kamera Log→Rec.709 Motoru
 * Hem tarayıcı önizlemesinde, hem Node.js JPEG çıktısında, hem de FFmpeg .cube 3D LUT
 * video çıktısında birebir aynı matematikle çalışır (WYSIWYG).
 */

export const INPUT_PROFILES = [
  { id: 'none', name: 'Standart (Rec.709 / RAW Fotoğraf)' },
  { id: 'dji-dlog-m', name: 'DJI D-Log M → Rec.709 (Osmo Pocket 3 / 4)' },
  { id: 'dji-dlog', name: 'DJI D-Log / D-Log 2 → Rec.709 (Osmo Pocket 4)' },
  { id: 'sony-slog3', name: 'Sony S-Log3 / S-Gamut3.Cine → Rec.709 (A7R IV)' },
  { id: 'apple-log', name: 'Apple Log → Rec.709 (iPhone Pro)' }
];

export const LUT_CATEGORIES = [
  { id: 'all', name: 'Tümü' },
  { id: 'sony-a7r4', name: 'Sony A7R IV' },
  { id: 'iphone', name: 'iPhone' },
  { id: 'osmo-pocket', name: 'Osmo Pocket 3 & 4' },
  { id: 'video', name: 'Video (D-Log / Log)' },
  { id: 'general', name: 'Genel Film' }
];

export const HSL_BANDS = [
  { id: 'red', name: 'Kırmızı', center: 0, color: '#ef4444' },
  { id: 'orange', name: 'Turuncu (Cilt)', center: 30, color: '#f97316' },
  { id: 'yellow', name: 'Sarı', center: 60, color: '#eab308' },
  { id: 'green', name: 'Yeşil', center: 120, color: '#22c55e' },
  { id: 'aqua', name: 'Turkuaz', center: 180, color: '#06b6d4' },
  { id: 'blue', name: 'Mavi', center: 228, color: '#3b82f6' },
  { id: 'purple', name: 'Mor', center: 278, color: '#a855f7' },
  { id: 'magenta', name: 'Macenta', center: 325, color: '#ec4899' }
];

export function createDefaultHsl() {
  const hsl = {};
  for (const b of HSL_BANDS) {
    hsl[b.id] = { h: 0, s: 0, l: 0 };
  }
  return hsl;
}

export function createDefaultCurve() {
  return [
    [0, 0],
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
    [1, 1]
  ];
}

export const CROP_ASPECTS = [
  { id: 'original', name: 'Orijinal', ratio: null },
  { id: '16:9', name: '16:9 (YouTube)', ratio: 16 / 9 },
  { id: '9:16', name: '9:16 (Reels/Shorts)', ratio: 9 / 16 },
  { id: '4:5', name: '4:5 (Instagram)', ratio: 4 / 5 },
  { id: '1:1', name: '1:1 (Kare)', ratio: 1 },
  { id: '3:2', name: '3:2 (DSLR)', ratio: 3 / 2 },
  { id: '4:3', name: '4:3 (Klasik)', ratio: 4 / 3 }
];

export function createDefaultSkyMask() {
  return {
    enabled: false,
    height: 42,      // 15 .. 80 (%)
    feather: 26,     // 5 .. 50 (%)
    exposure: -0.55, // -2.0 .. +2.0 EV
    temperature: -10,// -60 .. +60
    saturation: 12   // -50 .. +50
  };
}

export function createDefaultRadialMask() {
  return {
    enabled: false,
    cx: 50,          // 10 .. 90 (%)
    cy: 46,          // 10 .. 90 (%)
    radius: 34,      // 12 .. 75 (%)
    feather: 28,     // 8 .. 60 (%)
    invert: false,   // true = arka planı etkiler, false = özneyi etkiler
    exposure: 0.35,  // -2.0 .. +2.0 EV
    contrast: 8,     // -50 .. +50
    saturation: 6    // -50 .. +50
  };
}

export const DEFAULT_GRADE = Object.freeze({
  // Teknik Giriş Dönüşümü (Log -> Rec.709)
  inputProfile: 'none',
  lutStrength: 100,

  // Işık (Light)
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,

  // Renk (Color)
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,

  // Atmosfer & Doku (Dehaze / Clarity)
  dehaze: 0,       // -50 .. +100
  clarity: 0,      // -50 .. +100

  // Renk Tonlama (Split Toning)
  shadowHue: 210,
  shadowSat: 0,
  highlightHue: 40,
  highlightSat: 0,

  // Efektler (Effects)
  fade: 0,
  vignette: 0,
  grain: 0,
  sharpen: 0,

  // Kırpma, X-Y Perspektif & Ufuk Düzeltme
  cropAspect: 'original',
  straighten: 0,
  perspectiveX: 0, // -40 .. +40 (Yatay X düzlemi perspektif düzeltme)
  perspectiveY: 0, // -40 .. +40 (Dikey Y düzlemi perspektif düzeltme)
  flipX: false,
  flipY: false,
  rotate90: 0,     // 0 | 90 | 180 | 270

  // RAW Kalite (FlashRaw) & Video İyileştirme (FFmpeg)
  rawLensCorrection: false,
  rawLumaDenoise: 0,
  rawChromaDenoise: 0,
  videoDenoise: 0,        // 0 .. 100 (hqdn3d blok & gürültü temizleme)
  videoStabilize: false,  // true = vidstab / deshake sabitleme

  // 8 Kanal HSL, RGB Ton Eğrileri & Bölgesel Maskeler
  hsl: null,
  toneCurve: null,
  toneCurveR: null,
  toneCurveG: null,
  toneCurveB: null,
  skyMask: null,
  radialMask: null
});

function cloneCurve(pts) {
  return Array.isArray(pts) && pts.length >= 2
    ? pts.map(([x, y]) => [Number(x), Number(y)])
    : createDefaultCurve();
}

export function cloneGrade(src) {
  const base = { ...DEFAULT_GRADE, ...(src || {}) };
  const hsl = createDefaultHsl();
  if (src?.hsl) {
    for (const b of HSL_BANDS) {
      if (src.hsl[b.id]) {
        hsl[b.id] = {
          h: Number(src.hsl[b.id].h || 0),
          s: Number(src.hsl[b.id].s || 0),
          l: Number(src.hsl[b.id].l || 0)
        };
      }
    }
  }
  base.hsl = hsl;
  base.toneCurve = cloneCurve(src?.toneCurve);
  base.toneCurveR = cloneCurve(src?.toneCurveR);
  base.toneCurveG = cloneCurve(src?.toneCurveG);
  base.toneCurveB = cloneCurve(src?.toneCurveB);
  base.skyMask = { ...createDefaultSkyMask(), ...(src?.skyMask || {}) };
  base.radialMask = { ...createDefaultRadialMask(), ...(src?.radialMask || {}) };
  return base;
}

export const PRESETS = [
  {
    id: 'original',
    name: 'Orijinal (Sıfırla)',
    category: 'Temel',
    camera: 'general',
    media: 'both',
    badge: 'REC.709',
    desc: 'Tüm renk ayarlarını sıfırlar.',
    accent: ['#64748b', '#94a3b8'],
    grade: { ...DEFAULT_GRADE }
  },

  // =========================================================
  // SONY A7R IV (61MP ARW & S-Log3)
  // =========================================================
  {
    id: 'sony-a7r4-portrait',
    name: 'Sony A7R IV — Doğal Portre',
    category: 'Sony A7R IV • ARW',
    camera: 'sony-a7r4',
    media: 'photo',
    badge: 'ARW',
    desc: '61MP Sony sensördeki hafif yeşil/macenta kaymasını dengeler, yumuşak cilt tonları verir.',
    accent: ['#e2a679', '#8c5a3c'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.1,
      contrast: 8,
      highlights: -26,
      shadows: 24,
      whites: 6,
      blacks: -4,
      temperature: 7,
      tint: 5,
      vibrance: 10,
      saturation: -6,
      shadowHue: 205,
      shadowSat: 8,
      highlightHue: 36,
      highlightSat: 14,
      fade: 6,
      vignette: 8,
      grain: 4,
      sharpen: 10,
      hsl: { ...createDefaultHsl(), orange: { h: -3, s: -6, l: 8 } }
    }
  },
  {
    id: 'sony-a7r4-arri',
    name: 'Sony A7R IV — ARRI Sinema',
    category: 'Sony A7R IV • Film',
    camera: 'sony-a7r4',
    media: 'both',
    badge: 'ARRI LOOK',
    desc: 'ARRI Alexa benzeri yumuşak parlak geçişleri, doğal yeşiller ve zengin sinematik kontrast.',
    accent: ['#0f766e', '#d97706'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.05,
      contrast: 16,
      highlights: -32,
      shadows: 18,
      whites: -4,
      blacks: -12,
      temperature: 6,
      tint: -3,
      vibrance: 12,
      saturation: -12,
      shadowHue: 198,
      shadowSat: 18,
      highlightHue: 38,
      highlightSat: 16,
      fade: 10,
      vignette: 18,
      grain: 8,
      sharpen: 8,
      hsl: { ...createDefaultHsl(), green: { h: 12, s: -22, l: -8 }, blue: { h: -8, s: -12, l: -6 } }
    }
  },
  {
    id: 'sony-a7r4-landscape',
    name: 'Sony A7R IV — 61MP Manzara',
    category: 'Sony A7R IV • ARW',
    camera: 'sony-a7r4',
    media: 'photo',
    badge: 'HDR ARW',
    desc: 'Geniş dinamik aralığı açığa çıkarır; gökyüzü detaylarını kurtarır, yeşilleri patlatmadan canlandırır.',
    accent: ['#0284c7', '#15803d'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.05,
      contrast: 18,
      highlights: -42,
      shadows: 36,
      whites: 14,
      blacks: -14,
      temperature: 5,
      tint: 2,
      vibrance: 28,
      saturation: 4,
      shadowHue: 215,
      shadowSat: 10,
      highlightHue: 44,
      highlightSat: 10,
      fade: 0,
      vignette: 14,
      grain: 0,
      sharpen: 22,
      hsl: { ...createDefaultHsl(), blue: { h: 0, s: 14, l: -12 }, green: { h: 8, s: -8, l: 4 } }
    }
  },
  {
    id: 'sony-a7r4-street',
    name: 'Sony A7R IV — Sokak & Seyahat',
    category: 'Sony A7R IV • ARW',
    camera: 'sony-a7r4',
    media: 'both',
    badge: 'TRAVEL',
    desc: 'Derin arduvaz gölgeler, sıcak altın vurgular ve net mikro-kontrast.',
    accent: ['#334155', '#f59e0b'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0,
      contrast: 22,
      highlights: -24,
      shadows: 12,
      whites: 8,
      blacks: -16,
      temperature: 10,
      tint: -2,
      vibrance: 16,
      saturation: -10,
      shadowHue: 212,
      shadowSat: 24,
      highlightHue: 36,
      highlightSat: 20,
      fade: 12,
      vignette: 22,
      grain: 10,
      sharpen: 16
    }
  },
  {
    id: 'sony-slog3-rec709',
    name: 'Sony A7R IV — S-Log3 → Rec.709',
    category: 'Sony A7R IV • Video',
    camera: 'sony-a7r4',
    media: 'video',
    badge: 'S-LOG3',
    desc: 'Gerçek S-Log3 / S-Gamut3.Cine → Rec.709 teknik dönüşümü + dengeli cilt tonları.',
    accent: ['#38bdf8', '#1e293b'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'sony-slog3',
      exposure: 0,
      contrast: 8,
      highlights: -10,
      shadows: 6,
      whites: 4,
      blacks: -4,
      temperature: 3,
      tint: 2,
      vibrance: 8,
      saturation: 0,
      sharpen: 10
    }
  },
  {
    id: 'sony-slog3-cinema',
    name: 'Sony A7R IV — S-Log3 Sinematik',
    category: 'Sony A7R IV • Video',
    camera: 'sony-a7r4',
    media: 'video',
    badge: 'S-LOG3 FILM',
    desc: 'S-Log3 → Rec.709 dönüşümü üzerine Kodak esintili sıcak vurgular ve sinematik teal gölgeler.',
    accent: ['#0d9488', '#ea580c'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'sony-slog3',
      exposure: 0.05,
      contrast: 16,
      highlights: -18,
      shadows: 10,
      whites: 6,
      blacks: -10,
      temperature: 8,
      tint: 2,
      vibrance: 14,
      saturation: -6,
      shadowHue: 198,
      shadowSat: 22,
      highlightHue: 36,
      highlightSat: 18,
      fade: 6,
      vignette: 14,
      grain: 6,
      sharpen: 12
    }
  },

  // =========================================================
  // OSMO POCKET 3 & 4 (D-Log M, D-Log & DNG)
  // =========================================================
  {
    id: 'osmo-dlogm-rec709',
    name: 'Osmo Pocket 3/4 — D-Log M → Rec.709',
    category: 'Osmo Pocket 3 & 4 • Video',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'D-LOG M',
    desc: 'DJI Osmo Pocket 3 & 4 D-Log M için doğal Rec.709 dönüşümü. Sütlü siyahları toparlar, gökyüzünü korur.',
    accent: ['#22c55e', '#0ea5e9'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'dji-dlog-m',
      exposure: 0,
      contrast: 8,
      highlights: -10,
      shadows: 6,
      whites: 6,
      blacks: -6,
      temperature: 2,
      tint: 1,
      vibrance: 10,
      saturation: 2,
      sharpen: 12
    }
  },
  {
    id: 'osmo-dlogm-travel-vlog',
    name: 'Osmo Pocket 3/4 — D-Log M Sinematik Vlog',
    category: 'Osmo Pocket 3 & 4 • Video',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'D-LOG M VLOG',
    desc: 'D-Log M çekilmiş seyahat ve yol vlogları için sıcak cilt tonu + ferah teal gölgeler.',
    accent: ['#0d9488', '#f59e0b'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'dji-dlog-m',
      exposure: 0.05,
      contrast: 16,
      highlights: -18,
      shadows: 14,
      whites: 8,
      blacks: -10,
      temperature: 10,
      tint: 2,
      vibrance: 18,
      saturation: -4,
      shadowHue: 196,
      shadowSat: 24,
      highlightHue: 36,
      highlightSat: 20,
      fade: 5,
      vignette: 14,
      grain: 0,
      sharpen: 14
    }
  },
  {
    id: 'osmo-dlogm-kodak2383',
    name: 'Osmo Pocket 3/4 — D-Log M Kodak 2383',
    category: 'Osmo Pocket 3 & 4 • Video',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'D-LOG M FILM',
    desc: 'D-Log M videoları sinema perdesi tadında zengin kontrastlı 35mm Kodak 2383 film görünümüne çevirir.',
    accent: ['#b45309', '#1e3a5f'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'dji-dlog-m',
      exposure: 0,
      contrast: 22,
      highlights: -22,
      shadows: 8,
      whites: 4,
      blacks: -14,
      temperature: 12,
      tint: -3,
      vibrance: 10,
      saturation: -10,
      shadowHue: 204,
      shadowSat: 26,
      highlightHue: 38,
      highlightSat: 24,
      fade: 10,
      vignette: 20,
      grain: 8,
      sharpen: 10
    }
  },
  {
    id: 'osmo-dlogm-golden',
    name: 'Osmo Pocket 3/4 — D-Log M Altın Saat',
    category: 'Osmo Pocket 3 & 4 • Video',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'D-LOG M SUN',
    desc: 'Gün batımı ve sıcak dış çekim D-Log M klipleri için altın parlaklık ve yumuşak geçişler.',
    accent: ['#f59e0b', '#dc2626'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'dji-dlog-m',
      exposure: 0.08,
      contrast: 12,
      highlights: -20,
      shadows: 18,
      whites: 10,
      blacks: -6,
      temperature: 26,
      tint: 6,
      vibrance: 20,
      saturation: 2,
      shadowHue: 30,
      shadowSat: 12,
      highlightHue: 38,
      highlightSat: 28,
      fade: 8,
      vignette: 14,
      grain: 4,
      sharpen: 10
    }
  },
  {
    id: 'osmo-p4-dlog-rec709',
    name: 'Osmo Pocket 4 — D-Log (14-Stop) → Rec.709',
    category: 'Osmo Pocket 4 • Video',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'P4 D-LOG',
    desc: 'Osmo Pocket 4 geniş dinamik aralıklı tam D-Log eğrisi için derin siyah ve doğal renk dönüşümü.',
    accent: ['#0284c7', '#22c55e'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'dji-dlog',
      exposure: 0,
      contrast: 10,
      highlights: -12,
      shadows: 8,
      whites: 6,
      blacks: -8,
      temperature: 3,
      tint: 1,
      vibrance: 12,
      saturation: 0,
      sharpen: 12
    }
  },
  {
    id: 'osmo-p4-dlog-night',
    name: 'Osmo Pocket 3/4 — D-Log Gece & Şehir',
    category: 'Osmo Pocket 3 & 4 • Video',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'NIGHT LOG',
    desc: 'Gece çekimlerinde gölge kumlanmasını bastırır; neon ışıkları ve şehir kontrastını öne çıkarır.',
    accent: ['#312e81', '#06b6d4'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'dji-dlog-m',
      exposure: -0.05,
      contrast: 24,
      highlights: -24,
      shadows: -8,
      whites: 12,
      blacks: -22,
      temperature: -12,
      tint: 4,
      vibrance: 16,
      saturation: -6,
      shadowHue: 222,
      shadowSat: 26,
      highlightHue: 32,
      highlightSat: 16,
      fade: 0,
      vignette: 24,
      grain: 0,
      sharpen: 14
    }
  },
  {
    id: 'osmo-photo-vivid',
    name: 'Osmo Pocket 3/4 — Fotoğraf (DNG/JPG)',
    category: 'Osmo Pocket 3 & 4 • Fotoğraf',
    camera: 'osmo-pocket',
    media: 'photo',
    badge: 'OSMO PHOTO',
    desc: 'Osmo Pocket 3/4 ile çekilen DNG ve JPEG fotoğraflar için temiz dinamik aralık ve sinematik renk.',
    accent: ['#10b981', '#f59e0b'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.05,
      contrast: 16,
      highlights: -28,
      shadows: 26,
      whites: 10,
      blacks: -10,
      temperature: 8,
      tint: 0,
      vibrance: 22,
      saturation: -2,
      shadowHue: 200,
      shadowSat: 12,
      highlightHue: 40,
      highlightSat: 14,
      fade: 4,
      vignette: 12,
      grain: 4,
      sharpen: 14
    }
  },

  // =========================================================
  // IPHONE (ProRAW DNG, JPEG & Apple Log Video)
  // =========================================================
  {
    id: 'iphone-proraw-gold',
    name: 'iPhone — Kodak Gold 200 (ProRAW)',
    category: 'iPhone • ProRAW / JPG',
    camera: 'iphone',
    media: 'photo',
    badge: 'PRORAW',
    desc: 'iPhone HDR sertliğini yumuşatır; sıcak altın film tonları ve nostaljik kontrast katar.',
    accent: ['#f59e0b', '#b45309'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.08,
      contrast: 6,
      highlights: -28,
      shadows: 22,
      whites: -6,
      blacks: 6,
      temperature: 18,
      tint: 4,
      vibrance: 14,
      saturation: -8,
      shadowHue: 180,
      shadowSat: 10,
      highlightHue: 42,
      highlightSat: 24,
      fade: 14,
      vignette: 14,
      grain: 14,
      sharpen: 0
    }
  },
  {
    id: 'iphone-proraw-fuji',
    name: 'iPhone — Fuji Gün Işığı',
    category: 'iPhone • ProRAW / JPG',
    camera: 'iphone',
    media: 'photo',
    badge: 'FUJI LOOK',
    desc: 'Akıllı telefon dijital keskinliğini dengeler; sakin yeşiller, temiz maviler ve editoryal tonlar.',
    accent: ['#0f766e', '#64748b'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.05,
      contrast: 14,
      highlights: -24,
      shadows: 12,
      whites: 6,
      blacks: -10,
      temperature: -6,
      tint: -4,
      vibrance: 10,
      saturation: -18,
      shadowHue: 204,
      shadowSat: 14,
      highlightHue: 44,
      highlightSat: 10,
      fade: 10,
      vignette: 12,
      grain: 10,
      sharpen: 0
    }
  },
  {
    id: 'iphone-editorial',
    name: 'iPhone — Temiz Editorial & Portre',
    category: 'iPhone • ProRAW / JPG',
    camera: 'iphone',
    media: 'both',
    badge: 'EDITORIAL',
    desc: 'Aydınlık, ferah beyazlar ve iPhone cilt tonlarını koruyan sade dergi estetiği.',
    accent: ['#cbd5e1', '#f472b6'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.14,
      contrast: 6,
      highlights: -24,
      shadows: 24,
      whites: 10,
      blacks: 4,
      temperature: 4,
      tint: 3,
      vibrance: 8,
      saturation: -10,
      shadowHue: 205,
      shadowSat: 6,
      highlightHue: 34,
      highlightSat: 10,
      fade: 8,
      vignette: 6,
      grain: 4,
      sharpen: 4
    }
  },
  {
    id: 'iphone-applelog-rec709',
    name: 'iPhone — Apple Log → Rec.709',
    category: 'iPhone • Video',
    camera: 'iphone',
    media: 'video',
    badge: 'APPLE LOG',
    desc: 'Resmi Apple Log (Rec.2020) → Rec.709 matematiksel dönüşümü + doğal filmik highlight roll-off.',
    accent: ['#e2e8f0', '#38bdf8'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'apple-log',
      exposure: 0,
      contrast: 8,
      highlights: -8,
      shadows: 6,
      whites: 4,
      blacks: -4,
      temperature: 2,
      tint: 0,
      vibrance: 8,
      saturation: 0,
      sharpen: 6
    }
  },
  {
    id: 'iphone-applelog-arri',
    name: 'iPhone — Apple Log ARRI Film',
    category: 'iPhone • Video',
    camera: 'iphone',
    media: 'video',
    badge: 'LOG CINEMA',
    desc: 'Apple Log videoları ARRI/Kodak 2383 esintili yumuşak kontrastlı sinematik görüntüye çevirir.',
    accent: ['#0f766e', '#f59e0b'],
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'apple-log',
      exposure: 0.05,
      contrast: 16,
      highlights: -18,
      shadows: 12,
      whites: 4,
      blacks: -10,
      temperature: 8,
      tint: 2,
      vibrance: 12,
      saturation: -8,
      shadowHue: 198,
      shadowSat: 20,
      highlightHue: 38,
      highlightSat: 18,
      fade: 8,
      vignette: 14,
      grain: 8,
      sharpen: 4
    }
  },

  // =========================================================
  // GENEL SİNEMATİK & FİLM PROFİLLERİ
  // =========================================================
  {
    id: 'teal-orange',
    name: 'Sinematik Teal & Orange',
    category: 'Genel • Sinema',
    camera: 'general',
    media: 'both',
    badge: 'CINEMA',
    desc: 'Klasik sinema kontrastı: soğuk teal gölgeler ve sıcak turuncu/altın vurgular.',
    accent: ['#0d9488', '#ea580c'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.05,
      contrast: 22,
      highlights: -25,
      shadows: 18,
      whites: 10,
      blacks: -12,
      temperature: 12,
      tint: -4,
      vibrance: 18,
      saturation: -6,
      shadowHue: 196,
      shadowSat: 32,
      highlightHue: 34,
      highlightSat: 26,
      fade: 8,
      vignette: 22,
      grain: 8,
      sharpen: 15
    }
  },
  {
    id: 'kodak-portra',
    name: 'Kodak Portra 400',
    category: 'Genel • Film',
    camera: 'general',
    media: 'both',
    badge: '35MM',
    desc: 'Pastel sıcak renkler, yumuşak parlak alanlar ve klasik analog film dokusu.',
    accent: ['#d97706', '#f59e0b'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.15,
      contrast: -8,
      highlights: -30,
      shadows: 28,
      whites: -6,
      blacks: 8,
      temperature: 16,
      tint: 6,
      vibrance: 12,
      saturation: -8,
      shadowHue: 170,
      shadowSat: 10,
      highlightHue: 42,
      highlightSat: 20,
      fade: 16,
      vignette: 10,
      grain: 14,
      sharpen: 5
    }
  },
  {
    id: 'moody-nordic',
    name: 'Kuzey Melankolisi',
    category: 'Genel • Atmosfer',
    camera: 'general',
    media: 'both',
    badge: 'MOODY',
    desc: 'Soğuk gölgeler, azaltılmış doygunluk ve mat siyah atmosfer.',
    accent: ['#1e3a5f', '#64748b'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: -0.15,
      contrast: 20,
      highlights: -32,
      shadows: 14,
      whites: -10,
      blacks: -16,
      temperature: -22,
      tint: -6,
      vibrance: -10,
      saturation: -28,
      shadowHue: 215,
      shadowSat: 28,
      highlightHue: 195,
      highlightSat: 12,
      fade: 22,
      vignette: 30,
      grain: 12,
      sharpen: 12
    }
  },
  {
    id: 'noir-bw',
    name: 'Sinematik Siyah-Beyaz',
    category: 'Genel • Monokrom',
    camera: 'general',
    media: 'both',
    badge: 'B&W',
    desc: 'Yüksek kontrastlı, derin siyahlı ve hafif analog grenli monokrom görünüm.',
    accent: ['#18181b', '#e4e4e7'],
    grade: {
      ...DEFAULT_GRADE,
      exposure: 0.05,
      contrast: 36,
      highlights: -15,
      shadows: -12,
      whites: 22,
      blacks: -24,
      saturation: -100,
      fade: 10,
      vignette: 32,
      grain: 18,
      sharpen: 24
    }
  },
  {
    id: 'dji-pocket3-official-dlogm',
    name: 'Pocket 3 — Orijinal DJI D-Log M',
    category: 'Osmo Pocket 3 • Resmi .cube',
    camera: 'osmo-pocket',
    media: 'video',
    badge: 'POCKET 3',
    desc: 'Resmi DJI Osmo Pocket 3 D-Log M → Rec.709 V1 (33x33x33 3D .cube LUT).',
    accent: ['#06b6d4', '#f59e0b'],
    builtinCubePath: 'luts/dji_pocket3_dlogm_rec709_v1.cube',
    grade: {
      ...DEFAULT_GRADE,
      inputProfile: 'none'
    }
  }
];

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

function hslToRgb(hDeg, s, l) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s <= 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3), hue2rgb(h), hue2rgb(h - 1 / 3)];
}

/**
 * 8-Kanal HSL Renk Mikseri (pürüzsüz dairesel kosinüs ağırlığı ile bantlaşma yapmaz).
 */
function hasActiveHsl(hsl) {
  if (!hsl) return false;
  for (const b of HSL_BANDS) {
    const v = hsl[b.id];
    if (v && (v.h || v.s || v.l)) return true;
  }
  return false;
}

function applyHslMixer(r, g, b, hsl) {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (s < 0.015) return [r, g, b];

  let dh = 0;
  let ds = 0;
  let dl = 0;

  for (const band of HSL_BANDS) {
    const adj = hsl[band.id];
    if (!adj || (!adj.h && !adj.s && !adj.l)) continue;

    let dist = Math.abs(h - band.center);
    if (dist > 180) dist = 360 - dist;
    const width = band.id === 'orange' || band.id === 'yellow' ? 34 : 46;
    if (dist < width) {
      const w = 0.5 * (1 + Math.cos((Math.PI * dist) / width));
      dh += (adj.h || 0) * w;
      ds += ((adj.s || 0) / 100) * w;
      dl += ((adj.l || 0) / 100) * w;
    }
  }

  if (dh === 0 && ds === 0 && dl === 0) return [r, g, b];

  // Düşük doygunluklu nötr pikselleri koru
  const satMask = Math.min(1, s * 3.5);
  const newH = (h + dh * satMask + 360) % 360;
  const newS = clamp01(s * (1 + ds * 0.9));
  const newL = clamp01(l + dl * 0.28 * satMask * (1 - Math.abs(2 * l - 1) * 0.5));
  return hslToRgb(newH, newS, newL);
}

/**
 * Monotonik Kübik Hermite (Fritsch-Carlson) Ton Eğrisi — taşma (ringing) yapmaz.
 */
export function buildToneCurveLut(points, samples = 256) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const pts = [...points]
    .map(([x, y]) => [clamp01(Number(x)), clamp01(Number(y))])
    .sort((a, b) => a[0] - b[0]);

  // Özdeşlik kontrolü
  let isIdentity = true;
  for (const [x, y] of pts) {
    if (Math.abs(x - y) > 0.002) {
      isIdentity = false;
      break;
    }
  }
  if (isIdentity) return null;

  const n = pts.length;
  const dx = new Float64Array(n - 1);
  const dy = new Float64Array(n - 1);
  const slope = new Float64Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(1e-5, pts[i + 1][0] - pts[i][0]);
    dy[i] = pts[i + 1][1] - pts[i][1];
    slope[i] = dy[i] / dx[i];
  }

  const m = new Float64Array(n);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (slope[i - 1] + slope[i]) * 0.5;
    }
  }

  // Monotoniklik koruması
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(slope[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / slope[i];
      const b = m[i + 1] / slope[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const t = 3 / h;
        m[i] = t * a * slope[i];
        m[i + 1] = t * b * slope[i];
      }
    }
  }

  const table = new Float32Array(samples);
  for (let s = 0; s < samples; s++) {
    const x = s / (samples - 1);
    if (x <= pts[0][0]) {
      table[s] = pts[0][1];
      continue;
    }
    if (x >= pts[n - 1][0]) {
      table[s] = pts[n - 1][1];
      continue;
    }
    let seg = 0;
    while (seg < n - 2 && x > pts[seg + 1][0]) seg++;
    const h = dx[seg];
    const t = (x - pts[seg][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    table[s] = clamp01(
      h00 * pts[seg][1] +
        h10 * h * m[seg] +
        h01 * pts[seg + 1][1] +
        h11 * h * m[seg + 1]
    );
  }
  return table;
}

function sampleCurve1D(table, v) {
  const f = clamp01(v) * (table.length - 1);
  const i0 = f | 0;
  const i1 = i0 < table.length - 1 ? i0 + 1 : i0;
  return table[i0] + (table[i1] - table[i0]) * (f - i0);
}

function linearToRec709(v) {
  if (v <= 0) return 0;
  const rolled = v > 0.65 ? 0.65 + (1 - 0.65) * Math.tanh((v - 0.65) / 0.85) : v;
  const c = clamp01(rolled);
  return c < 0.018 ? 4.5 * c : 1.099 * Math.pow(c, 0.45) - 0.099;
}

/**
 * Teknik Log → Rec.709 dönüşümü.
 */
export function applyInputLogTransform(r, g, b, inputProfile) {
  if (!inputProfile || inputProfile === 'none') {
    return [r, g, b];
  }

  if (inputProfile === 'sony-slog3') {
    const invSLog3 = (x) => {
      const code = x * 1023;
      if (code >= 171.2102946929) {
        return Math.pow(10, (code - 420) / 261.5) * 0.19 - 0.01;
      }
      return ((code - 95) * 0.01125) / (171.2102946929 - 95);
    };
    const lr = Math.max(0, invSLog3(r));
    const lg = Math.max(0, invSLog3(g));
    const lb = Math.max(0, invSLog3(b));
    const rr = 1.68 * lr - 0.44 * lg - 0.24 * lb;
    const gg = -0.12 * lr + 1.24 * lg - 0.12 * lb;
    const bb = 0.02 * lr - 0.12 * lg + 1.10 * lb;
    const gain = 1.35;
    return [
      clamp01(linearToRec709(rr * gain)),
      clamp01(linearToRec709(gg * gain)),
      clamp01(linearToRec709(bb * gain))
    ];
  }

  if (inputProfile === 'apple-log') {
    const R0 = -0.05641088;
    const Rt = 0.01;
    const c = 47.28711236;
    const beta = 0.00964052;
    const gamma = 0.08550479;
    const delta = 0.69336945;
    const Pt = c * (Rt - R0) * (Rt - R0);

    const invAppleLog = (p) => {
      if (p >= Pt) return Math.pow(2, (p - delta) / gamma) - beta;
      if (p > 0) return Math.sqrt(p / c) + R0;
      return R0;
    };
    const lr = Math.max(0, invAppleLog(r));
    const lg = Math.max(0, invAppleLog(g));
    const lb = Math.max(0, invAppleLog(b));
    const rr = 1.56 * lr - 0.49 * lg - 0.07 * lb;
    const gg = -0.11 * lr + 1.12 * lg - 0.01 * lb;
    const bb = -0.02 * lr - 0.09 * lg + 1.11 * lb;
    const gain = 1.25;
    return [
      clamp01(linearToRec709(rr * gain)),
      clamp01(linearToRec709(gg * gain)),
      clamp01(linearToRec709(bb * gain))
    ];
  }

  if (inputProfile === 'dji-dlog-m') {
    const mapTone = (v) => {
      let t = (v - 0.068) / 0.895;
      t = clamp01(t);
      const gCurve = Math.pow(t, 1.16);
      const sCurve = gCurve - 0.062 * Math.sin(2 * Math.PI * gCurve);
      const soft = sCurve > 0.82 ? 0.82 + 0.18 * Math.tanh((sCurve - 0.82) / 0.22) : sCurve;
      return clamp01(soft);
    };
    let tr = mapTone(r);
    let tg = mapTone(g);
    let tb = mapTone(b);
    const lum = 0.2126 * tr + 0.7152 * tg + 0.0722 * tb;
    const skinProtect = tr > tg && tg > tb && tr - tb > 0.06 ? 0.78 : 1.0;
    const satBoost = 1 + 0.34 * skinProtect;
    tr = clamp01((lum + (tr - lum) * satBoost) * 1.015);
    tg = clamp01((lum + (tg - lum) * satBoost) * 0.995);
    tb = clamp01((lum + (tb - lum) * satBoost) * 1.005);
    return [tr, tg, tb];
  }

  if (inputProfile === 'dji-dlog') {
    const invDLog = (x) => {
      if (x <= 0.14) return (x - 0.0929) / 6.025;
      return (Math.pow(10, (x - 0.584555) / 0.256663) - 0.00929) / 0.9892;
    };
    const lr = Math.max(0, invDLog(r));
    const lg = Math.max(0, invDLog(g));
    const lb = Math.max(0, invDLog(b));
    const rr = 1.54 * lr - 0.39 * lg - 0.15 * lb;
    const gg = -0.10 * lr + 1.19 * lg - 0.09 * lb;
    const bb = 0.01 * lr - 0.11 * lg + 1.10 * lb;
    const gain = 1.28;
    return [
      clamp01(linearToRec709(rr * gain)),
      clamp01(linearToRec709(gg * gain)),
      clamp01(linearToRec709(bb * gain))
    ];
  }

  return [r, g, b];
}

/**
 * Tek bir [r, g, b] (0..1) pikselini tam Color Grading hattından geçirir.
 */
export function gradeRgbPixel(inR, inG, inB, rawGrade, precomputedCurves = undefined) {
  const grade = rawGrade || DEFAULT_GRADE;

  // 0. Teknik Kamera Log -> Rec.709
  const [baseR, baseG, baseB] = applyInputLogTransform(inR, inG, inB, grade.inputProfile);
  let r = baseR;
  let g = baseG;
  let b = baseB;

  // 0b. Pus Giderme (Dehaze — Dark Channel atmosferik sis/pus temizliği)
  const dehaze = (grade.dehaze || 0) / 100;
  if (Math.abs(dehaze) > 0.005) {
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    if (dehaze > 0) {
      // Atmosferik perde tahmini (parlak ve düşük doygunluklu piksellerde sis daha yoğundur)
      const veil = minC * 0.42 * dehaze;
      const trans = Math.max(0.38, 1 - 0.46 * dehaze);
      r = clamp01((r - veil) / trans);
      g = clamp01((g - veil) / trans);
      b = clamp01((b - veil) / trans);
      // Pus giderilince hafif derinlik & doygunluk geri kazanımı
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const boost = 1 + dehaze * 0.22;
      r = clamp01(l + (r - l) * boost);
      g = clamp01(l + (g - l) * boost);
      b = clamp01(l + (b - l) * boost);
    } else {
      // Negatif dehaze: yumuşak rüya gibi atmosferik sis ekler
      const mist = -dehaze * 0.28;
      r = clamp01(r * (1 - mist) + mist * 0.92);
      g = clamp01(g * (1 - mist) + mist * 0.94);
      b = clamp01(b * (1 - mist) + mist * 0.98);
    }
    void maxC;
  }

  // 1. Beyaz Dengesi
  const temp = (grade.temperature || 0) / 100;
  const tint = (grade.tint || 0) / 100;
  if (temp !== 0 || tint !== 0) {
    r *= 1 + temp * 0.24 + tint * 0.08;
    g *= 1 - tint * 0.16 + temp * 0.03;
    b *= 1 - temp * 0.24 + tint * 0.08;
  }

  // 2. Pozlama
  const exposure = grade.exposure || 0;
  if (exposure !== 0) {
    const gain = Math.pow(2, exposure);
    r *= gain;
    g *= gain;
    b *= gain;
  }

  const softClip = (v) => (v > 1 ? 1 + Math.tanh((v - 1) * 0.7) * 0.18 : v);
  r = clamp01(softClip(r));
  g = clamp01(softClip(g));
  b = clamp01(softClip(b));

  // 3. Gölgeler / Parlaklar / Siyahlar / Beyazlar
  const highlights = (grade.highlights || 0) / 100;
  const shadows = (grade.shadows || 0) / 100;
  const whites = (grade.whites || 0) / 100;
  const blacks = (grade.blacks || 0) / 100;

  if (highlights !== 0 || shadows !== 0 || whites !== 0 || blacks !== 0) {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const shadowWeight = Math.pow(1 - lum, 2.2);
    const highlightWeight = Math.pow(lum, 2.2);
    const blackWeight = Math.pow(1 - lum, 4.0);
    const whiteWeight = Math.pow(lum, 3.8);

    const delta =
      shadows * 0.38 * shadowWeight +
      highlights * 0.36 * highlightWeight +
      blacks * 0.28 * blackWeight +
      whites * 0.28 * whiteWeight;

    if (lum > 0.001) {
      const targetLum = clamp01(lum + delta);
      const ratio = targetLum / lum;
      const blendedRatio = 1 + (ratio - 1) * 0.85;
      r = clamp01(r * blendedRatio + delta * 0.15);
      g = clamp01(g * blendedRatio + delta * 0.15);
      b = clamp01(b * blendedRatio + delta * 0.15);
    } else {
      r = clamp01(r + delta);
      g = clamp01(g + delta);
      b = clamp01(b + delta);
    }
  }

  // 4. Kontrast
  const contrast = (grade.contrast || 0) / 100;
  if (contrast !== 0) {
    const factor = contrast >= 0 ? 1 + contrast * 1.15 : 1 + contrast * 0.65;
    const applyContrast = (v) => {
      const linear = (v - 0.5) * factor + 0.5;
      const sCurve = v - contrast * 0.08 * Math.sin(2 * Math.PI * v);
      return clamp01(linear * 0.75 + sCurve * 0.25);
    };
    r = applyContrast(r);
    g = applyContrast(g);
    b = applyContrast(b);
  }

  // 4b. Master + Ayrı R / G / B Ton Eğrileri
  const curves =
    precomputedCurves !== undefined
      ? precomputedCurves
      : {
          m: buildToneCurveLut(grade.toneCurve),
          r: buildToneCurveLut(grade.toneCurveR),
          g: buildToneCurveLut(grade.toneCurveG),
          b: buildToneCurveLut(grade.toneCurveB)
        };
  if (curves?.m) {
    r = sampleCurve1D(curves.m, r);
    g = sampleCurve1D(curves.m, g);
    b = sampleCurve1D(curves.m, b);
  }
  if (curves?.r) r = sampleCurve1D(curves.r, r);
  if (curves?.g) g = sampleCurve1D(curves.g, g);
  if (curves?.b) b = sampleCurve1D(curves.b, b);

  // 5. Canlılık (Vibrance) ve Doygunluk (Saturation)
  const vibrance = (grade.vibrance || 0) / 100;
  const saturation = (grade.saturation || 0) / 100;
  if (vibrance !== 0 || saturation !== 0) {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const currentSat = maxC > 0 ? (maxC - minC) / maxC : 0;

    const skinProtect = r > g && g > b && r - b > 0.08 ? 0.65 : 1.0;
    const vibBoost = vibrance * (1 - currentSat) * skinProtect * 0.85;
    const totalSat = Math.max(0, 1 + saturation + vibBoost);

    r = clamp01(lum + (r - lum) * totalSat);
    g = clamp01(lum + (g - lum) * totalSat);
    b = clamp01(lum + (b - lum) * totalSat);
  }

  // 5b. 8-Kanal HSL Renk Mikseri
  if (hasActiveHsl(grade.hsl)) {
    [r, g, b] = applyHslMixer(r, g, b, grade.hsl);
  }

  // 6. Renk Tonlama (Split Toning)
  const shadowSat = (grade.shadowSat || 0) / 100;
  const highlightSat = (grade.highlightSat || 0) / 100;
  if (shadowSat > 0 || highlightSat > 0) {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (shadowSat > 0) {
      const [sr, sg, sb] = hslToRgb(grade.shadowHue ?? 210, 0.85, 0.5);
      const w = Math.pow(1 - lum, 1.8) * shadowSat * 0.36;
      r = clamp01(r + (sr - 0.5) * w);
      g = clamp01(g + (sg - 0.5) * w);
      b = clamp01(b + (sb - 0.5) * w);
    }
    if (highlightSat > 0) {
      const [hr, hg, hb] = hslToRgb(grade.highlightHue ?? 40, 0.85, 0.5);
      const w = Math.pow(lum, 1.6) * highlightSat * 0.36;
      r = clamp01(r + (hr - 0.5) * w);
      g = clamp01(g + (hg - 0.5) * w);
      b = clamp01(b + (hb - 0.5) * w);
    }
  }

  // 7. Mat Siyah (Film Fade)
  const fade = (grade.fade || 0) / 100;
  if (fade > 0) {
    const lift = fade * 0.14;
    const scale = 1 - lift * 0.85;
    r = clamp01(r * scale + lift);
    g = clamp01(g * scale + lift);
    b = clamp01(b * scale + lift);
  }

  // 8. LUT / Stil Yoğunluğu
  const strength = clamp01((grade.lutStrength ?? 100) / 100);
  if (strength < 0.999) {
    r = baseR + (r - baseR) * strength;
    g = baseG + (g - baseG) * strength;
    b = baseB + (b - baseB) * strength;
  }

  return [r, g, b];
}

/**
 * Seçilen nötr (gri/beyaz) pikselden ideal Temperature ve Tint değerini hesaplar.
 */
export function computeWhiteBalanceFromRgb(r255, g255, b255) {
  const r = Math.max(10, r255);
  const g = Math.max(10, g255);
  const b = Math.max(10, b255);
  const avg = (r + g + b) / 3;
  // R yüksekse görüntü sıcak -> soğut (negatif temp); B yüksekse soğuk -> ısıt (pozitif temp)
  const temp = Math.max(-100, Math.min(100, Math.round(((b - r) / avg) * 165)));
  // G yüksekse görüntü yeşil -> macenta ekle (pozitif tint)
  const rbAvg = (r + b) * 0.5;
  const tint = Math.max(-100, Math.min(100, Math.round(((g - rbAvg) / avg) * 210)));
  return { temperature: temp, tint };
}

/**
 * Verilen en-boy oranına göre merkez kırpma dikdörtgenini hesaplar.
 */
export function computeCropRect(width, height, cropAspect) {
  const found = CROP_ASPECTS.find((c) => c.id === cropAspect);
  if (!found || !found.ratio || !width || !height) {
    return { left: 0, top: 0, width, height };
  }
  const currentRatio = width / height;
  let targetW = width;
  let targetH = height;
  if (currentRatio > found.ratio) {
    targetW = Math.round(height * found.ratio);
  } else {
    targetH = Math.round(width / found.ratio);
  }
  // Video uyumluluğu için çift sayıya yuvarla
  targetW = Math.max(2, targetW & ~1);
  targetH = Math.max(2, targetH & ~1);
  const left = Math.max(0, Math.floor((width - targetW) / 2));
  const top = Math.max(0, Math.floor((height - targetH) / 2));
  return { left, top, width: targetW, height: targetH };
}

/**
 * 33x33x33 3D LUT üretir.
 */
export function buildColorLut(grade, size = 33, customCubeLut = null) {
  const lut = new Float32Array(size * size * size * 3);
  const inv = 1 / (size - 1);
  const curves = {
    m: buildToneCurveLut(grade?.toneCurve),
    r: buildToneCurveLut(grade?.toneCurveR),
    g: buildToneCurveLut(grade?.toneCurveG),
    b: buildToneCurveLut(grade?.toneCurveB)
  };
  let idx = 0;

  for (let bi = 0; bi < size; bi++) {
    const b = bi * inv;
    for (let gi = 0; gi < size; gi++) {
      const g = gi * inv;
      for (let ri = 0; ri < size; ri++) {
        const rawR = ri * inv;
        const rawG = g;
        const rawB = b;
        let r = rawR;
        let gg = rawG;
        let bb = rawB;

        if (customCubeLut && customCubeLut.data && customCubeLut.size) {
          const sampled = sampleCubeLut01(customCubeLut.data, customCubeLut.size, r, gg, bb);
          const strength = clamp01((grade?.lutStrength ?? 100) / 100);
          r = rawR + (sampled[0] - rawR) * strength;
          gg = rawG + (sampled[1] - rawG) * strength;
          bb = rawB + (sampled[2] - rawB) * strength;
        }

        const [or, og, ob] = gradeRgbPixel(r, gg, bb, grade, curves);
        lut[idx++] = or * 255;
        lut[idx++] = og * 255;
        lut[idx++] = ob * 255;
      }
    }
  }
  return { lut, size };
}

function sampleCubeLut01(data, size, r, g, b) {
  const maxIdx = size - 1;
  const rIn = clamp01(r) * maxIdx;
  const gIn = clamp01(g) * maxIdx;
  const bIn = clamp01(b) * maxIdx;

  const r0 = rIn | 0;
  const g0 = gIn | 0;
  const b0 = bIn | 0;
  const r1 = r0 < maxIdx ? r0 + 1 : r0;
  const g1 = g0 < maxIdx ? g0 + 1 : g0;
  const b1 = b0 < maxIdx ? b0 + 1 : b0;

  const fr = rIn - r0;
  const fg = gIn - g0;
  const fb = bIn - b0;

  const strideG = size * 3;
  const strideB = size * size * 3;
  const i000 = b0 * strideB + g0 * strideG + r0 * 3;
  const i100 = b0 * strideB + g0 * strideG + r1 * 3;
  const i010 = b0 * strideB + g1 * strideG + r0 * 3;
  const i110 = b0 * strideB + g1 * strideG + r1 * 3;
  const i001 = b1 * strideB + g0 * strideG + r0 * 3;
  const i101 = b1 * strideB + g0 * strideG + r1 * 3;
  const i011 = b1 * strideB + g1 * strideG + r0 * 3;
  const i111 = b1 * strideB + g1 * strideG + r1 * 3;

  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const c00 = data[i000 + c] + (data[i100 + c] - data[i000 + c]) * fr;
    const c10 = data[i010 + c] + (data[i110 + c] - data[i010 + c]) * fr;
    const c01 = data[i001 + c] + (data[i101 + c] - data[i001 + c]) * fr;
    const c11 = data[i011 + c] + (data[i111 + c] - data[i011 + c]) * fr;
    const c0 = c00 + (c10 - c00) * fg;
    const c1 = c01 + (c11 - c01) * fg;
    out[c] = clamp01(c0 + (c1 - c0) * fb);
  }
  return out;
}

export function generateCubeLutText(grade, title = 'LumaGrade LUT', size = 33, customCubeLut = null) {
  const { lut } = buildColorLut(grade, size, customCubeLut);
  const safeTitle = String(title || 'LumaGrade LUT').replace(/["\r\n]/g, ' ').trim();
  const lines = [
    `TITLE "${safeTitle}"`,
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0'
  ];
  for (let i = 0; i < lut.length; i += 3) {
    lines.push(
      `${(lut[i] / 255).toFixed(6)} ${(lut[i + 1] / 255).toFixed(6)} ${(lut[i + 2] / 255).toFixed(6)}`
    );
  }
  return lines.join('\n') + '\n';
}

export function parseCubeLut(text) {
  const lines = String(text || '').split(/\r?\n/);
  let size = 0;
  let title = 'Özel .cube LUT';
  const values = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      const m = line.match(/TITLE\s+"?([^"]+)"?/i);
      if (m) title = m[1].trim();
      continue;
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10) || 0;
      continue;
    }
    if (line.startsWith('DOMAIN_') || line.startsWith('LUT_1D_SIZE')) continue;
    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = parseFloat(parts[0]);
      const g = parseFloat(parts[1]);
      const b = parseFloat(parts[2]);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        values.push(clamp01(r), clamp01(g), clamp01(b));
      }
    }
  }

  if (!size || values.length !== size * size * size * 3) {
    throw new Error('Geçerli bir 3D .cube LUT dosyası değil (LUT_3D_SIZE ve veri boyutu uyuşmuyor).');
  }
  return { title, size, data: new Float32Array(values) };
}

export function isIdentityGrade(grade) {
  if (!grade) return true;
  if (grade.inputProfile && grade.inputProfile !== 'none') return false;
  if (grade.customCubeId) return false;
  if (grade.cropAspect && grade.cropAspect !== 'original') return false;
  if (grade.straighten && Math.abs(grade.straighten) > 0.05) return false;
  if (grade.perspectiveX && Math.abs(grade.perspectiveX) > 0.1) return false;
  if (grade.perspectiveY && Math.abs(grade.perspectiveY) > 0.1) return false;
  if (grade.flipX || grade.flipY || (grade.rotate90 && grade.rotate90 % 360 !== 0)) return false;
  if (grade.rawLensCorrection || grade.rawLumaDenoise || grade.rawChromaDenoise) return false;
  if (grade.videoDenoise || grade.videoStabilize) return false;
  if (hasActiveHsl(grade.hsl)) return false;
  if (
    buildToneCurveLut(grade.toneCurve) ||
    buildToneCurveLut(grade.toneCurveR) ||
    buildToneCurveLut(grade.toneCurveG) ||
    buildToneCurveLut(grade.toneCurveB)
  ) {
    return false;
  }
  if (grade.skyMask?.enabled || grade.radialMask?.enabled) return false;

  for (const k of Object.keys(DEFAULT_GRADE)) {
    if (
      k === 'shadowHue' ||
      k === 'highlightHue' ||
      k === 'inputProfile' ||
      k === 'lutStrength' ||
      k === 'cropAspect' ||
      k === 'hsl' ||
      k === 'toneCurve' ||
      k === 'toneCurveR' ||
      k === 'toneCurveG' ||
      k === 'toneCurveB' ||
      k === 'skyMask' ||
      k === 'radialMask'
    ) {
      continue;
    }
    if (typeof DEFAULT_GRADE[k] === 'boolean') {
      if (Boolean(grade[k]) !== DEFAULT_GRADE[k]) return false;
      continue;
    }
    if ((grade[k] || 0) !== DEFAULT_GRADE[k]) return false;
  }
  return true;
}

/**
 * Hızlı O(1) ayrılabilir kutu bulanıklaştırma ile orta ton yerel mikro-kontrastı (Clarity).
 */
function applyClarityInPlace(buf, width, height, channels, amount) {
  const amt = (amount || 0) / 100;
  if (Math.abs(amt) < 0.01 || width < 8 || height < 8) return;

  const total = width * height;
  const lum = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += channels) {
    lum[i] = 0.2126 * buf[p] + 0.7152 * buf[p + 1] + 0.0722 * buf[p + 2];
  }

  const radius = Math.max(3, Math.min(18, Math.round(Math.min(width, height) * 0.012)));
  const tmp = new Float32Array(total);
  const blur = new Float32Array(total);
  const win = radius * 2 + 1;

  // Yatay geçiş
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let dx = -radius; dx <= radius; dx++) {
      const sx = dx < 0 ? 0 : dx >= width ? width - 1 : dx;
      sum += lum[row + sx];
    }
    for (let x = 0; x < width; x++) {
      tmp[row + x] = sum / win;
      const outX = x - radius < 0 ? 0 : x - radius;
      const inX = x + radius + 1 >= width ? width - 1 : x + radius + 1;
      sum += lum[row + inX] - lum[row + outX];
    }
  }

  // Dikey geçiş
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      const sy = dy < 0 ? 0 : dy >= height ? height - 1 : dy;
      sum += tmp[sy * width + x];
    }
    for (let y = 0; y < height; y++) {
      blur[y * width + x] = sum / win;
      const outY = y - radius < 0 ? 0 : y - radius;
      const inY = y + radius + 1 >= height ? height - 1 : y + radius + 1;
      sum += tmp[inY * width + x] - tmp[outY * width + x];
    }
  }

  const gain = amt * 0.72;
  for (let i = 0, p = 0; i < total; i++, p += channels) {
    const l = lum[i];
    const lNorm = l / 255;
    // Orta ton ağırlığı: siyahları ezmez, beyazları patlatmaz
    const midWeight = 4 * lNorm * (1 - lNorm);
    const delta = (l - blur[i]) * gain * midWeight;
    const r = buf[p] + delta;
    const g = buf[p + 1] + delta;
    const b = buf[p + 2] + delta;
    buf[p] = r < 0 ? 0 : r > 255 ? 255 : r;
    buf[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    buf[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
}

/**
 * RGBA veya RGB piksel tamponuna 3D LUT + Bölgesel Maskeler (Gökyüzü & Radyal) + Clarity + Vinyet + Gren uygular.
 */
export function applyGradeToBuffer(src, dst, width, height, channels, grade, customCubeLut = null) {
  const g = { ...DEFAULT_GRADE, ...(grade || {}) };
  const lutSize = 33;
  const { lut } = buildColorLut(g, lutSize, customCubeLut);

  const scale = (lutSize - 1) / 255;
  const strideG = lutSize * 3;
  const strideB = lutSize * lutSize * 3;

  const strength = clamp01((g.lutStrength ?? 100) / 100);
  const vignette = ((g.vignette || 0) / 100) * strength;
  const hasVignette = Math.abs(vignette) > 0.001;
  const grain = ((g.grain || 0) / 100) * strength;
  const hasGrain = grain > 0.001;
  const grainStrength = grain * 28;

  // Bölgesel Maske parametreleri
  const sky = g.skyMask?.enabled ? g.skyMask : null;
  const skyEnd = sky ? (Number(sky.height ?? 42) / 100) : 0;
  const skyFeather = sky ? Math.max(0.03, Number(sky.feather ?? 26) / 100) : 0.1;
  const skyGain = sky ? Math.pow(2, Number(sky.exposure || 0)) : 1;
  const skyTemp = sky ? Number(sky.temperature || 0) / 100 : 0;
  const skySat = sky ? Number(sky.saturation || 0) / 100 : 0;

  const rad = g.radialMask?.enabled ? g.radialMask : null;
  const radCx = rad ? Number(rad.cx ?? 50) / 100 : 0.5;
  const radCy = rad ? Number(rad.cy ?? 46) / 100 : 0.5;
  const radR = rad ? Math.max(0.05, Number(rad.radius ?? 34) / 100) : 0.34;
  const radFeather = rad ? Math.max(0.04, Number(rad.feather ?? 28) / 100) : 0.28;
  const radInvert = Boolean(rad?.invert);
  const radGain = rad ? Math.pow(2, Number(rad.exposure || 0)) : 1;
  const radContrast = rad ? Number(rad.contrast || 0) / 100 : 0;
  const radSat = rad ? Number(rad.saturation || 0) / 100 : 0;

  const invW = width > 1 ? 1 / (width - 1) : 1;
  const invH = height > 1 ? 1 / (height - 1) : 1;
  const invHalfW = width > 1 ? 2 / width : 1;
  const invHalfH = height > 1 ? 2 / height : 1;
  let seed = 1337 ^ (width * 31 + height * 17);

  let p = 0;
  for (let y = 0; y < height; y++) {
    const ny = hasVignette ? y * invHalfH - 1 : 0;
    const ny2 = ny * ny;
    const uy = y * invH;

    // Gökyüzü dikey gradyan maske ağırlığı (0..1)
    let skyW = 0;
    if (sky) {
      const startY = Math.max(0, skyEnd - skyFeather * 0.5);
      const endY = Math.min(1, skyEnd + skyFeather * 0.5);
      if (uy <= startY) skyW = 1;
      else if (uy < endY) {
        const t = (uy - startY) / Math.max(0.001, endY - startY);
        skyW = 0.5 * (1 + Math.cos(Math.PI * t));
      }
    }

    for (let x = 0; x < width; x++) {
      const rIn = src[p] * scale;
      const gIn = src[p + 1] * scale;
      const bIn = src[p + 2] * scale;

      const r0 = rIn | 0;
      const g0 = gIn | 0;
      const b0 = bIn | 0;
      const r1 = r0 < lutSize - 1 ? r0 + 1 : r0;
      const g1 = g0 < lutSize - 1 ? g0 + 1 : g0;
      const b1 = b0 < lutSize - 1 ? b0 + 1 : b0;

      const fr = rIn - r0;
      const fg = gIn - g0;
      const fb = bIn - b0;

      const i000 = b0 * strideB + g0 * strideG + r0 * 3;
      const i100 = b0 * strideB + g0 * strideG + r1 * 3;
      const i010 = b0 * strideB + g1 * strideG + r0 * 3;
      const i110 = b0 * strideB + g1 * strideG + r1 * 3;
      const i001 = b1 * strideB + g0 * strideG + r0 * 3;
      const i101 = b1 * strideB + g0 * strideG + r1 * 3;
      const i011 = b1 * strideB + g1 * strideG + r0 * 3;
      const i111 = b1 * strideB + g1 * strideG + r1 * 3;

      const c00r = lut[i000] + (lut[i100] - lut[i000]) * fr;
      const c10r = lut[i010] + (lut[i110] - lut[i010]) * fr;
      const c01r = lut[i001] + (lut[i101] - lut[i001]) * fr;
      const c11r = lut[i011] + (lut[i111] - lut[i011]) * fr;
      const c0r = c00r + (c10r - c00r) * fg;
      const c1r = c01r + (c11r - c01r) * fg;
      let outR = c0r + (c1r - c0r) * fb;

      const c00g = lut[i000 + 1] + (lut[i100 + 1] - lut[i000 + 1]) * fr;
      const c10g = lut[i010 + 1] + (lut[i110 + 1] - lut[i010 + 1]) * fr;
      const c01g = lut[i001 + 1] + (lut[i101 + 1] - lut[i001 + 1]) * fr;
      const c11g = lut[i011 + 1] + (lut[i111 + 1] - lut[i011 + 1]) * fr;
      const c0g = c00g + (c10g - c00g) * fg;
      const c1g = c01g + (c11g - c01g) * fg;
      let outG = c0g + (c1g - c0g) * fb;

      const c00b = lut[i000 + 2] + (lut[i100 + 2] - lut[i000 + 2]) * fr;
      const c10b = lut[i010 + 2] + (lut[i110 + 2] - lut[i010 + 2]) * fr;
      const c01b = lut[i001 + 2] + (lut[i101 + 2] - lut[i001 + 2]) * fr;
      const c11b = lut[i011 + 2] + (lut[i111 + 2] - lut[i011 + 2]) * fr;
      const c0b = c00b + (c10b - c00b) * fg;
      const c1b = c01b + (c11b - c01b) * fg;
      let outB = c0b + (c1b - c0b) * fb;

      // Gökyüzü Gradyanı Maskesi
      if (skyW > 0.002) {
        const gMul = 1 + (skyGain - 1) * skyW;
        outR *= gMul * (1 + skyTemp * 0.22 * skyW);
        outG *= gMul;
        outB *= gMul * (1 - skyTemp * 0.22 * skyW);
        if (skySat !== 0) {
          const l = 0.2126 * outR + 0.7152 * outG + 0.0722 * outB;
          const sm = Math.max(0, 1 + skySat * skyW);
          outR = l + (outR - l) * sm;
          outG = l + (outG - l) * sm;
          outB = l + (outB - l) * sm;
        }
      }

      // Özne Radyal Maskesi
      if (rad) {
        const ux = x * invW;
        const d = Math.hypot((ux - radCx) / radR, (uy - radCy) / radR);
        let radW = 0;
        const inner = Math.max(0.05, 1 - radFeather);
        const outer = 1 + radFeather;
        if (d <= inner) radW = 1;
        else if (d < outer) {
          const t = (d - inner) / Math.max(0.001, outer - inner);
          radW = 0.5 * (1 + Math.cos(Math.PI * t));
        }
        if (radInvert) radW = 1 - radW;
        if (radW > 0.002) {
          const gMul = 1 + (radGain - 1) * radW;
          outR *= gMul;
          outG *= gMul;
          outB *= gMul;
          if (radContrast !== 0) {
            const cf = 1 + radContrast * 0.7 * radW;
            outR = (outR - 127.5) * cf + 127.5;
            outG = (outG - 127.5) * cf + 127.5;
            outB = (outB - 127.5) * cf + 127.5;
          }
          if (radSat !== 0) {
            const l = 0.2126 * outR + 0.7152 * outG + 0.0722 * outB;
            const sm = Math.max(0, 1 + radSat * radW);
            outR = l + (outR - l) * sm;
            outG = l + (outG - l) * sm;
            outB = l + (outB - l) * sm;
          }
        }
      }

      if (hasVignette) {
        const nx = x * invHalfW - 1;
        const dist2 = nx * nx + ny2;
        const t = dist2 > 0.32 ? (dist2 - 0.32) / 1.68 : 0;
        const vigFactor = 1 - vignette * 0.72 * t * t;
        outR *= vigFactor;
        outG *= vigFactor;
        outB *= vigFactor;
      }

      if (hasGrain) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        const n = ((seed & 0xffff) / 32768 - 1) * grainStrength;
        outR += n;
        outG += n;
        outB += n;
      }

      dst[p] = outR < 0 ? 0 : outR > 255 ? 255 : outR;
      dst[p + 1] = outG < 0 ? 0 : outG > 255 ? 255 : outG;
      dst[p + 2] = outB < 0 ? 0 : outB > 255 ? 255 : outB;
      if (channels === 4) {
        dst[p + 3] = src[p + 3];
      }
      p += channels;
    }
  }

  // Clarity (Yerel Orta Ton Mikro-Kontrastı)
  const effClarity = (g.clarity || 0) * strength;
  if (Math.abs(effClarity) >= 1) {
    applyClarityInPlace(dst, width, height, channels, effClarity);
  }
}

/**
 * Referans fotoğraftan renk/ton profilini çıkarıp mevcut fotoğrafı referansa yaklaştıran
 * düzenlenebilir bir Color Grading profili üretir (Color Match).
 */
function sampleImageMoments(imageData) {
  const { width, height, data } = imageData;
  const strideY = Math.max(1, Math.floor(height / 120));
  const strideX = Math.max(1, Math.floor(width / 120));
  let n = 0;
  let sumR = 0, sumG = 0, sumB = 0, sumL = 0, sumL2 = 0, sumSat = 0;
  let shR = 0, shG = 0, shB = 0, shN = 0;
  let hiR = 0, hiG = 0, hiB = 0, hiN = 0;
  let minL = 1;

  for (let y = 0; y < height; y += strideY) {
    for (let x = 0; x < width; x += strideX) {
      const idx = (y * width + x) * 4;
      const r = data[idx] / 255;
      const g = data[idx + 1] / 255;
      const b = data[idx + 2] / 255;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      sumR += r; sumG += g; sumB += b;
      sumL += l; sumL2 += l * l; sumSat += sat;
      if (l < minL) minL = l;
      if (l < 0.28) { shR += r; shG += g; shB += b; shN++; }
      else if (l > 0.68) { hiR += r; hiG += g; hiB += b; hiN++; }
      n++;
    }
  }
  const meanL = sumL / Math.max(1, n);
  const stdL = Math.sqrt(Math.max(0.0001, sumL2 / Math.max(1, n) - meanL * meanL));
  return {
    meanR: sumR / Math.max(1, n),
    meanG: sumG / Math.max(1, n),
    meanB: sumB / Math.max(1, n),
    meanL,
    stdL,
    meanSat: sumSat / Math.max(1, n),
    minL,
    shTint: shN > 10 ? [shR / shN, shG / shN, shB / shN] : [0.2, 0.2, 0.2],
    hiTint: hiN > 10 ? [hiR / hiN, hiG / hiN, hiB / hiN] : [0.8, 0.8, 0.8]
  };
}

export function computeColorMatchGrade(sourceImageData, refImageData, baseGrade = null) {
  const srcM = sampleImageMoments(sourceImageData);
  const refM = sampleImageMoments(refImageData);
  const out = cloneGrade(baseGrade || DEFAULT_GRADE);

  // Pozlama & Kontrast eşleştirme (temkinli aralıkta)
  const expDiff = Math.max(-0.65, Math.min(0.65, (refM.meanL - srcM.meanL) * 1.9));
  out.exposure = Math.round(expDiff * 20) / 20;

  const conDiff = Math.max(-35, Math.min(40, Math.round((refM.stdL - srcM.stdL) * 180)));
  out.contrast = conDiff;

  // Sıcaklık & Tint aktarımı
  const srcWarm = srcM.meanR - srcM.meanB;
  const refWarm = refM.meanR - refM.meanB;
  out.temperature = Math.max(-55, Math.min(55, Math.round((refWarm - srcWarm) * 170)));

  const srcGreen = srcM.meanG - (srcM.meanR + srcM.meanB) * 0.5;
  const refGreen = refM.meanG - (refM.meanR + refM.meanB) * 0.5;
  out.tint = Math.max(-40, Math.min(40, Math.round((srcGreen - refGreen) * 180)));

  // Doygunluk & Mat Siyah (Fade)
  out.saturation = Math.max(-45, Math.min(40, Math.round((refM.meanSat - srcM.meanSat) * 115)));
  out.fade = refM.minL > 0.04 ? Math.min(35, Math.round((refM.minL - 0.03) * 260)) : 0;

  // Gölge & Parlak Split-Toning eşleştirme
  const [shH, shS] = rgbToHsl(refM.shTint[0], refM.shTint[1], refM.shTint[2]);
  if (shS > 0.07) {
    out.shadowHue = Math.round(shH);
    out.shadowSat = Math.min(38, Math.round(shS * 95));
  }
  const [hiH, hiS] = rgbToHsl(refM.hiTint[0], refM.hiTint[1], refM.hiTint[2]);
  if (hiS > 0.07) {
    out.highlightHue = Math.round(hiH);
    out.highlightSat = Math.min(34, Math.round(hiS * 85));
  }

  return out;
}

/**
 * X-Y düzlemi perspektif (keystone) düzeltme + yatay/dikey aynalama.
 * Otomatik iç ölçekleme (s = 1 / (1 + |kx| + |ky|)) ile siyah köşe bırakmaz,
 * bilineer interpolasyonla keskin ve pürüzsüz sonuç verir.
 */
export function applyPerspectiveWarpToBuffer(buf, width, height, channels, grade) {
  const px = Number(grade?.perspectiveX || 0);
  const py = Number(grade?.perspectiveY || 0);
  const flipX = Boolean(grade?.flipX);
  const flipY = Boolean(grade?.flipY);

  const hasPersp = Math.abs(px) >= 0.2 || Math.abs(py) >= 0.2;
  if (!hasPersp && !flipX && !flipY) return;

  const src = new Uint8Array(buf);
  const kx = (px / 100) * 0.65;
  const ky = (py / 100) * 0.65;
  const s = hasPersp ? 1 / (1 + Math.abs(kx) + Math.abs(ky)) : 1;

  const halfW = (width - 1) * 0.5;
  const halfH = (height - 1) * 0.5;
  const invHalfW = halfW > 0 ? 1 / halfW : 1;
  const invHalfH = halfH > 0 ? 1 / halfH : 1;
  const rowStride = width * channels;

  let dstIdx = 0;
  for (let y = 0; y < height; y++) {
    const vRaw = y * invHalfH - 1;
    const v = flipY ? -vRaw : vRaw;
    const vp = v * s;

    for (let x = 0; x < width; x++) {
      const uRaw = x * invHalfW - 1;
      const u = flipX ? -uRaw : uRaw;
      const up = u * s;

      let su = up;
      let sv = vp;
      if (hasPersp) {
        const denom = 1 + kx * up + ky * vp;
        su = up / denom;
        sv = vp / denom;
      }

      const sx = (su + 1) * halfW;
      const sy = (sv + 1) * halfH;

      const x0 = sx < 0 ? 0 : sx >= width - 1 ? width - 2 : sx | 0;
      const y0 = sy < 0 ? 0 : sy >= height - 1 ? height - 2 : sy | 0;
      const x1 = x0 + 1;
      const y1 = y0 + 1;
      const fx = Math.max(0, Math.min(1, sx - x0));
      const fy = Math.max(0, Math.min(1, sy - y0));

      const i00 = y0 * rowStride + x0 * channels;
      const i10 = y0 * rowStride + x1 * channels;
      const i01 = y1 * rowStride + x0 * channels;
      const i11 = y1 * rowStride + x1 * channels;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      buf[dstIdx] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
      buf[dstIdx + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
      buf[dstIdx + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
      if (channels === 4) {
        buf[dstIdx + 3] = src[i00 + 3];
      }
      dstIdx += channels;
    }
  }
}

/**
 * Sağa veya sola eğik fotoğrafın ufuk/dikey çizgi eğimini Sobel gradyan oylamasıyla tespit eder.
 * Döndürür: { angleDeg, confidence, alreadyLevel }
 * angleDeg: fotoğrafı düzleştirmek için uygulanması gereken straighten açısı (-15..+15 derece).
 */
export function detectAutoLevelAngle(imageData) {
  const { width, height, data } = imageData;
  if (!width || !height || width < 24 || height < 24) {
    return { angleDeg: 0, confidence: 0, alreadyLevel: true };
  }

  // Uzamsal olarak tamamen düzgün bilineer küçültme (1px/2px basamak bozulması yapmaz)
  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const sw = Math.max(24, Math.round(width * scale));
  const sh = Math.max(24, Math.round(height * scale));
  const gray = new Float32Array(sw * sh);

  for (let y = 0; y < sh; y++) {
    const fy = ((y + 0.5) * height) / sh - 0.5;
    const y0 = Math.max(0, Math.min(height - 2, Math.floor(fy)));
    const ty = Math.max(0, Math.min(1, fy - y0));
    const y1 = y0 + 1;
    for (let x = 0; x < sw; x++) {
      const fx = ((x + 0.5) * width) / sw - 0.5;
      const x0 = Math.max(0, Math.min(width - 2, Math.floor(fx)));
      const tx = Math.max(0, Math.min(1, fx - x0));
      const x1 = x0 + 1;

      const lumAt = (px, py) => {
        const i = (py * width + px) * 4;
        return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      };
      const top = lumAt(x0, y0) * (1 - tx) + lumAt(x1, y0) * tx;
      const bot = lumAt(x0, y1) * (1 - tx) + lumAt(x1, y1) * tx;
      gray[y * sw + x] = top * (1 - ty) + bot * ty;
    }
  }

  // 7x7 Tam İzotropik Gauss Türevi (σ = 1.2, kD[x] = x * kG[x] -> açısal hata < 0.05°)
  const kG = [0.01465, 0.08314, 0.23555, 0.33332, 0.23555, 0.08314, 0.01465];
  const kD = [-0.04395, -0.16628, -0.23555, 0, 0.23555, 0.16628, 0.04395];

  const tmpX = new Float32Array(sw * sh);
  const tmpY = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    const row = y * sw;
    for (let x = 3; x < sw - 3; x++) {
      let sx = 0;
      let sy = 0;
      for (let k = -3; k <= 3; k++) {
        const v = gray[row + x + k];
        sx += v * kD[k + 3];
        sy += v * kG[k + 3];
      }
      tmpX[row + x] = sx;
      tmpY[row + x] = sy;
    }
  }

  const marginX = Math.max(6, Math.floor(sw * 0.06));
  const marginY = Math.max(6, Math.floor(sh * 0.06));
  const mags = [];
  const grads = [];

  for (let y = marginY; y < sh - marginY; y++) {
    for (let x = marginX; x < sw - marginX; x++) {
      let gx = 0;
      let gy = 0;
      for (let k = -3; k <= 3; k++) {
        const idx = (y + k) * sw + x;
        gx += tmpX[idx] * kG[k + 3];
        gy += tmpY[idx] * kD[k + 3];
      }
      const mag = Math.hypot(gx, gy);
      if (mag > 4) {
        mags.push(mag);
        grads.push(gx, gy, mag);
      }
    }
  }

  if (mags.length < 40) {
    return { angleDeg: 0, confidence: 0, alreadyLevel: true };
  }

  // Yalnızca güçlü yapısal kenarları al (üst %35 eşik)
  mags.sort((a, b) => a - b);
  const magThreshold = mags[Math.floor(mags.length * 0.65)];

  // -15.0° .. +15.0° arası 0.25° çözünürlüklü oy histogramı (121 kutu)
  const minDeg = -15;
  const maxDeg = 15;
  const stepDeg = 0.25;
  const numBins = Math.round((maxDeg - minDeg) / stepDeg) + 1;
  const bins = new Float64Array(numBins);

  const RAD2DEG = 180 / Math.PI;
  let totalWeight = 0;

  for (let i = 0; i < grads.length; i += 3) {
    const gx = grads[i];
    const gy = grads[i + 1];
    const mag = grads[i + 2];
    if (mag < magThreshold) continue;

    // Gradyan açısını (-90, +90] aralığına indirge
    let deg = Math.atan2(gy, gx) * RAD2DEG;
    if (deg > 90) deg -= 180;
    else if (deg <= -90) deg += 180;

    // Dikey kenarlar (gradyan ~ 0°) veya yatay kenarlar (gradyan ~ ±90°)
    let tilt = null;
    if (Math.abs(deg) <= maxDeg) {
      tilt = deg;
    } else if (deg > 90 - maxDeg) {
      tilt = deg - 90;
    } else if (deg < -90 + maxDeg) {
      tilt = deg + 90;
    }

    if (tilt !== null && tilt >= minDeg && tilt <= maxDeg) {
      const binF = (tilt - minDeg) / stepDeg;
      const b0 = Math.floor(binF);
      const frac = binF - b0;
      const w = mag * mag;
      if (b0 >= 0 && b0 < numBins) bins[b0] += w * (1 - frac);
      if (b0 + 1 >= 0 && b0 + 1 < numBins) bins[b0 + 1] += w * frac;
      totalWeight += w;
    }
  }

  if (totalWeight <= 0) {
    return { angleDeg: 0, confidence: 0, alreadyLevel: true };
  }

  // 5-kutulu Gauss yumuşatma ile baskın tepeyi bul
  const smoothed = new Float64Array(numBins);
  const kernel = [1, 4, 6, 4, 1];
  for (let i = 0; i < numBins; i++) {
    let acc = 0;
    let kw = 0;
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j >= 0 && j < numBins) {
        acc += bins[j] * kernel[k + 2];
        kw += kernel[k + 2];
      }
    }
    smoothed[i] = acc / kw;
  }

  let bestIdx = 0;
  let bestVal = -1;
  let sumSmoothed = 0;
  for (let i = 0; i < numBins; i++) {
    sumSmoothed += smoothed[i];
    if (smoothed[i] > bestVal) {
      bestVal = smoothed[i];
      bestIdx = i;
    }
  }

  // Parabolik alt-kutu hassasiyeti
  let refinedIdx = bestIdx;
  if (bestIdx > 0 && bestIdx < numBins - 1) {
    const yL = smoothed[bestIdx - 1];
    const yC = smoothed[bestIdx];
    const yR = smoothed[bestIdx + 1];
    const denom = yL - 2 * yC + yR;
    if (Math.abs(denom) > 1e-6) {
      refinedIdx = bestIdx + Math.max(-0.5, Math.min(0.5, (0.5 * (yL - yR)) / denom));
    }
  }

  const detectedTilt = minDeg + refinedIdx * stepDeg;
  const meanBin = sumSmoothed / numBins;
  const peakRatio = meanBin > 0 ? bestVal / meanBin : 0;
  const confidence = Math.max(0, Math.min(1, (peakRatio - 1.3) / 4.5));

  // Eğim +α (saat yönünde sağa yatık) ise düzeltmek için -α döndürülür
  const correction = Math.round(-detectedTilt * 10) / 10;
  const clamped = Math.max(-15, Math.min(15, correction));
  const alreadyLevel = Math.abs(clamped) < 0.25;

  return {
    angleDeg: alreadyLevel ? 0 : clamped,
    confidence: Math.round(confidence * 100) / 100,
    alreadyLevel
  };
}

export function applySharpenRGBA(data, width, height, amount) {
  if (!amount || amount <= 0) return;
  // Gürültü eşikli (thresholded) unsharp mask: sensör kumlanmasını kabartmaz, yalnızca gerçek kenarları keskinleştirir
  const strength = (amount / 100) * 0.72;
  const threshold = 7;
  const copy = new Uint8ClampedArray(data);
  const rowStride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * rowStride + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const avg =
          (copy[idx - 4 + c] +
            copy[idx + 4 + c] +
            copy[idx - rowStride + c] +
            copy[idx + rowStride + c]) *
          0.25;
        const diff = center - avg;
        if (Math.abs(diff) > threshold) {
          const val = center + diff * strength;
          data[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      }
    }
  }
}

/**
 * Seçili fotoğrafın/video karesinin histogramını, renk dağılımını, cilt tonlarını ve
 * kamera bilgisini analiz ederek:
 * 1) Hassas, bozulma yapmayan "Akıllı İnce Ayar" (ARW/RAW güvenli, gri-dünya bozulmasız),
 * 2) Sahneye ve kameraya özel 2 adet önerilen LUT profili,
 * 3) Kullanıcıya anlaşılır Türkçe sahne teşhisi üretir.
 */
export function analyzeImageForSuggestions(imageData, meta = {}) {
  const { width, height, data } = imageData;
  const lums = new Uint32Array(256);

  let count = 0;
  let sumLum = 0;
  let sumSat = 0;
  let darkPixels = 0;
  let brightPixels = 0;
  let skinPixels = 0;
  let centerCount = 0;
  let blueSkyPixels = 0;
  let topCount = 0;
  let greenPixels = 0;
  let warmSunsetPixels = 0;
  let coolPixels = 0;

  // Hızlı ama temsili örnekleme (~10.000 - 25.000 piksel)
  const strideY = Math.max(1, Math.floor(height / 140));
  const strideX = Math.max(1, Math.floor(width / 140));

  for (let y = 0; y < height; y += strideY) {
    const inTopThird = y < height * 0.38;
    const inCenterY = y > height * 0.16 && y < height * 0.84;

    for (let x = 0; x < width; x += strideX) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
      lums[lum]++;
      sumLum += lum;
      count++;

      if (lum < 28) darkPixels++;
      if (lum > 235) brightPixels++;

      const rn = r / 255;
      const gn = g / 255;
      const bn = b / 255;
      const [h, s, l] = rgbToHsl(rn, gn, bn);
      sumSat += s;

      if (inTopThird) {
        topCount++;
        if (h >= 190 && h <= 245 && s > 0.18 && l > 0.25 && l < 0.88) {
          blueSkyPixels++;
        }
        if (((h >= 12 && h <= 52) || h >= 345) && s > 0.28 && l > 0.30 && l < 0.86) {
          warmSunsetPixels++;
        }
      }

      if (h >= 68 && h <= 165 && s > 0.16 && l > 0.14 && l < 0.78) {
        greenPixels++;
      }

      if (h >= 185 && h <= 255 && s > 0.14 && l > 0.12 && l < 0.75) {
        coolPixels++;
      }

      if (inCenterY && x > width * 0.18 && x < width * 0.82) {
        centerCount++;
        // Doğal insan cilt tonu aralığı (HSV/HSL + RGB oran kontrolü)
        if (
          h >= 8 &&
          h <= 42 &&
          s >= 0.16 &&
          s <= 0.68 &&
          l >= 0.22 &&
          l <= 0.82 &&
          r > g &&
          g > b &&
          r - b > 18
        ) {
          skinPixels++;
        }
      }
    }
  }

  if (count === 0) {
    return {
      sceneTag: 'Standart Sahne',
      summary: 'Görsel analiz edildi.',
      smartGrade: cloneGrade(DEFAULT_GRADE),
      recommendedPresetIds: ['sony-a7r4-arri', 'kodak-portra']
    };
  }

  // Yüzdelik dilimler (p02, p05, p50 medyan, p95, p98)
  const getPercentile = (pct) => {
    const target = count * pct;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += lums[i];
      if (acc >= target) return i;
    }
    return 255;
  };

  const p02 = getPercentile(0.02);
  const p05 = getPercentile(0.05);
  const p50 = getPercentile(0.5);
  const p95 = getPercentile(0.95);
  const p98 = getPercentile(0.98);

  const avgLum = sumLum / count / 255;
  const median = p50 / 255;
  const avgSat = sumSat / count;
  const spread = (p95 - p05) / 255;
  const darkRatio = darkPixels / count;
  const brightRatio = brightPixels / count;
  const skinRatio = centerCount > 0 ? skinPixels / centerCount : 0;
  const skyRatio = topCount > 0 ? blueSkyPixels / topCount : 0;
  const sunsetRatio = topCount > 0 ? warmSunsetPixels / topCount : 0;
  const greenRatio = greenPixels / count;
  const coolRatio = coolPixels / count;

  const isVideo = meta.mediaType === 'video';
  const isRaw = Boolean(meta.isRaw);
  const cameraHint = meta.cameraHint || null;
  const isFlatLogLike = spread < 0.56 && avgSat < 0.24 && p02 > 14 && p98 < 242;

  // --- 1. HASSAS, BOZULMASIZ AKILLI İNCE AYAR (SMART GRADE) ---
  const smartGrade = cloneGrade(DEFAULT_GRADE);

  if (isVideo && (meta.is10Bit || isFlatLogLike)) {
    if (cameraHint === 'osmo-pocket') smartGrade.inputProfile = 'dji-dlog-m';
    else if (cameraHint === 'sony-a7r4') smartGrade.inputProfile = 'sony-slog3';
    else if (cameraHint === 'iphone') smartGrade.inputProfile = 'apple-log';
  }

  // Pozlama: yalnızca gerçekten karanlık veya aşırı parlaksa yumuşak düzeltme (maks ±0.35 EV!)
  if (median < 0.24 && darkRatio > 0.35 && brightRatio < 0.04) {
    smartGrade.exposure = Math.round(Math.min(0.35, (0.32 - median) * 1.3) * 20) / 20;
  } else if (median > 0.70 && brightRatio > 0.14) {
    smartGrade.exposure = Math.round(Math.max(-0.35, (0.62 - median) * 1.2) * 20) / 20;
  } else if (median < 0.36 && brightRatio < 0.02) {
    smartGrade.exposure = 0.10;
  }

  // Parlak alan kurtarma (gökyüzü ve beyazlar için yumuşak)
  if (p98 > 246 || brightRatio > 0.08) {
    smartGrade.highlights = -26;
  } else if (p95 > 225) {
    smartGrade.highlights = -14;
  } else {
    smartGrade.highlights = -6;
  }

  // Gölge açma: gece çekimlerinde gürültüyü patlatmamak için karanlık sahnede temkinli ol
  const isNightScene = avgLum < 0.23 && darkRatio > 0.42;
  if (isNightScene) {
    smartGrade.shadows = 10;
    smartGrade.blacks = -6;
  } else if (p05 < 20 && darkRatio > 0.12) {
    smartGrade.shadows = 18;
    smartGrade.blacks = -4;
  } else {
    smartGrade.shadows = 10;
    smartGrade.blacks = p02 > 14 ? -10 : -4;
  }

  // Beyaz noktası ve filmik kontrast (sert +32 yerine dengeli +6..+16)
  smartGrade.whites = p98 < 228 ? 10 : p98 < 242 ? 5 : 0;
  if (spread < 0.58) {
    smartGrade.contrast = 16;
  } else if (spread < 0.74) {
    smartGrade.contrast = 10;
  } else {
    smartGrade.contrast = 6;
  }

  // Canlılık: RAW dosyalar hafif soluk gelebilir ama abartmadan doğal renk ver
  if (avgSat < 0.18) {
    smartGrade.vibrance = 18;
  } else if (avgSat < 0.30) {
    smartGrade.vibrance = 12;
  } else {
    smartGrade.vibrance = 4;
  }

  // Portrede cilt koruma + hafif sıcak dokunuş, keskinliği düşük tut
  const isPortrait = skinRatio > 0.14 && skyRatio < 0.35;
  const isSunset = sunsetRatio > 0.22 && !isNightScene;
  const isLandscape = (skyRatio > 0.16 || greenRatio > 0.20) && !isPortrait;

  if (isPortrait) {
    smartGrade.temperature = 4;
    smartGrade.vibrance = Math.min(smartGrade.vibrance, 8);
    smartGrade.hsl.orange = { h: -2, s: -4, l: 6 };
    smartGrade.sharpen = 4;
  } else if (isLandscape) {
    smartGrade.hsl.blue = { h: 0, s: 10, l: -8 };
    smartGrade.sharpen = isRaw ? 8 : 6;
  } else {
    smartGrade.sharpen = isRaw ? 6 : 4;
  }

  // Yüksek ISO / gece RAW fotoğraflarda otomatik hafif Luma Denoise öner
  if (isRaw && isNightScene) {
    smartGrade.rawLumaDenoise = 30;
    smartGrade.rawChromaDenoise = 60;
  }

  // --- 2. SAHNE TEŞHİSİ & LUT ÖNERİLERİ ---
  let sceneLabel = 'Dengeli Gün Işığı';
  let recommendedPresetIds = [];

  if (isVideo) {
    if (cameraHint === 'osmo-pocket') {
      if (isNightScene) {
        sceneLabel = 'Gece / Düşük Işık Video (Osmo Pocket)';
        recommendedPresetIds = ['osmo-p4-dlog-night', 'osmo-dlogm-rec709'];
      } else if (isSunset) {
        sceneLabel = 'Altın Saat / Sıcak Video (Osmo Pocket)';
        recommendedPresetIds = ['osmo-dlogm-golden', 'osmo-dlogm-travel-vlog'];
      } else {
        sceneLabel = isFlatLogLike || meta.is10Bit
          ? 'D-Log / 10-bit Video (Osmo Pocket)'
          : 'Vlog / Seyahat Videosu (Osmo Pocket)';
        recommendedPresetIds = ['osmo-dlogm-travel-vlog', 'osmo-dlogm-kodak2383'];
      }
    } else if (cameraHint === 'sony-a7r4') {
      sceneLabel = isFlatLogLike ? 'Sony S-Log3 Video' : 'Sony Alpha Video';
      recommendedPresetIds = ['sony-slog3-cinema', 'sony-slog3-rec709'];
    } else if (cameraHint === 'iphone') {
      sceneLabel = isFlatLogLike || meta.is10Bit ? 'iPhone Apple Log Video' : 'iPhone Video';
      recommendedPresetIds = ['iphone-applelog-arri', 'iphone-applelog-rec709'];
    } else {
      sceneLabel = isFlatLogLike ? 'Düz / Log Profil Video' : 'Sinematik Video';
      recommendedPresetIds = ['osmo-dlogm-travel-vlog', 'teal-orange'];
    }
  } else {
    // FOTOĞRAF SAHNE SINIFLANDIRMASI
    if (isPortrait) {
      sceneLabel = 'Portre / Cilt Tonları Baskın';
      if (cameraHint === 'iphone') recommendedPresetIds = ['iphone-editorial', 'kodak-portra'];
      else recommendedPresetIds = ['sony-a7r4-portrait', 'kodak-portra'];
    } else if (isSunset) {
      sceneLabel = 'Gün Batımı / Altın Saat Işığı';
      if (cameraHint === 'iphone') recommendedPresetIds = ['iphone-proraw-gold', 'sony-a7r4-arri'];
      else recommendedPresetIds = ['sony-a7r4-arri', 'kodak-portra'];
    } else if (isNightScene) {
      sceneLabel = 'Düşük Işık / Gece & Atmosfer';
      recommendedPresetIds = ['sony-a7r4-street', 'moody-nordic'];
    } else if (isLandscape) {
      sceneLabel = brightRatio > 0.08
        ? 'Geniş Dinamik Aralıklı Manzara (Parlak Gökyüzü)'
        : 'Doğa & Manzara Çekimi';
      if (cameraHint === 'iphone') recommendedPresetIds = ['iphone-proraw-fuji', 'sony-a7r4-landscape'];
      else if (cameraHint === 'osmo-pocket') recommendedPresetIds = ['osmo-photo-vivid', 'sony-a7r4-landscape'];
      else recommendedPresetIds = ['sony-a7r4-landscape', 'sony-a7r4-arri'];
    } else if (coolRatio > 0.25 || avgSat < 0.16) {
      sceneLabel = 'Soğuk Tonlu / Sokak & Mimari';
      recommendedPresetIds = ['sony-a7r4-street', 'moody-nordic'];
    } else {
      sceneLabel = isRaw ? 'Yüksek Detaylı RAW Çekim' : 'Genel Gün Işığı';
      if (cameraHint === 'sony-a7r4') recommendedPresetIds = ['sony-a7r4-arri', 'sony-a7r4-street'];
      else if (cameraHint === 'iphone') recommendedPresetIds = ['iphone-proraw-gold', 'iphone-proraw-fuji'];
      else if (cameraHint === 'osmo-pocket') recommendedPresetIds = ['osmo-photo-vivid', 'teal-orange'];
      else recommendedPresetIds = ['sony-a7r4-arri', 'teal-orange'];
    }
  }

  const camPrefix =
    cameraHint === 'sony-a7r4' ? 'Sony A7R IV' :
    cameraHint === 'iphone' ? 'iPhone' :
    cameraHint === 'osmo-pocket' ? 'Osmo Pocket' :
    isRaw ? 'RAW' : null;

  const summary = camPrefix ? `${camPrefix} • ${sceneLabel}` : sceneLabel;

  return {
    sceneTag: sceneLabel,
    summary,
    smartGrade,
    recommendedPresetIds
  };
}

