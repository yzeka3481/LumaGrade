/**
 * LumaGrade Mobile — WebGL GPU 3D LUT Video İşleyici
 * 33x33x33 3D LUT'u (resmi .cube + tüm ışık/renk ayarları) 1089x33 GPU dokusuna paketler
 * ve video karelerini CPU readback olmadan <2ms/kare hızında doğrudan GPU'da işler.
 */
import { buildColorLut, computeCropRect } from './grading.js';

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uVideo;
uniform sampler2D uLut;
uniform vec2 uSrcSize;
uniform vec2 uOutSize;
uniform float uRotRad;
uniform float uStraightenScale;
uniform float uFlipX;
uniform float uFlipY;
uniform float uVignette;
uniform vec4 uCropNorm; // left, top, width, height (0..1 in rotated space)
varying vec2 vUv;

vec3 sampleLut3D(vec3 col) {
  float size = 33.0;
  float maxIdx = 32.0;
  vec3 c = clamp(col, 0.0, 1.0);
  float bScaled = c.b * maxIdx;
  float b0 = floor(bScaled);
  float b1 = min(maxIdx, b0 + 1.0);
  float fb = bScaled - b0;

  float uOffset = (0.5 + c.r * maxIdx) / size;
  float v = (0.5 + c.g * maxIdx) / size;

  vec2 uv0 = vec2((b0 + uOffset) / size, v);
  vec2 uv1 = vec2((b1 + uOffset) / size, v);

  return mix(texture2D(uLut, uv0).rgb, texture2D(uLut, uv1).rgb, fb);
}

void main() {
  // Çıktı UV -> Kırpılmış döndürülmüş alan UV
  vec2 uv = uCropNorm.xy + vUv * uCropNorm.zw;

  // Merkez etrafında döndürme & ufuk ölçekleme
  vec2 centered = uv - 0.5;
  centered *= uOutSize;
  centered /= uStraightenScale;

  float cs = cos(-uRotRad);
  float sn = sin(-uRotRad);
  vec2 rotPx = vec2(
    centered.x * cs - centered.y * sn,
    centered.x * sn + centered.y * cs
  );

  vec2 srcUv = (rotPx / uSrcSize) + 0.5;
  if (uFlipX > 0.5) srcUv.x = 1.0 - srcUv.x;
  if (uFlipY > 0.5) srcUv.y = 1.0 - srcUv.y;

  vec3 raw = texture2D(uVideo, clamp(srcUv, 0.0, 1.0)).rgb;
  vec3 graded = sampleLut3D(raw);

  // Vinyet
  if (abs(uVignette) > 0.005) {
    vec2 d = (vUv - 0.5) * 2.0;
    float distSq = dot(d, d);
    float factor = clamp(1.0 - uVignette * 0.55 * distSq * 0.5, 0.15, 1.6);
    graded = clamp(graded * factor, 0.0, 1.0);
  }

  gl_FragColor = vec4(graded, 1.0);
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('Shader hatası: ' + err);
  }
  return sh;
}

export function createWebGLVideoGrader() {
  const canvas = document.createElement('canvas');
  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }) ||
    canvas.getContext('experimental-webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  let prog;
  try {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }

  gl.useProgram(prog);

  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const locPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

  const mkTex = (unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };

  const vidTex = mkTex(0);
  const lutTex = mkTex(1);

  const u = {
    uVideo: gl.getUniformLocation(prog, 'uVideo'),
    uLut: gl.getUniformLocation(prog, 'uLut'),
    uSrcSize: gl.getUniformLocation(prog, 'uSrcSize'),
    uOutSize: gl.getUniformLocation(prog, 'uOutSize'),
    uRotRad: gl.getUniformLocation(prog, 'uRotRad'),
    uStraightenScale: gl.getUniformLocation(prog, 'uStraightenScale'),
    uFlipX: gl.getUniformLocation(prog, 'uFlipX'),
    uFlipY: gl.getUniformLocation(prog, 'uFlipY'),
    uVignette: gl.getUniformLocation(prog, 'uVignette'),
    uCropNorm: gl.getUniformLocation(prog, 'uCropNorm')
  };

  gl.uniform1i(u.uVideo, 0);
  gl.uniform1i(u.uLut, 1);

  const LUT_SIZE = 33;
  const lutPixels = new Uint8Array(LUT_SIZE * LUT_SIZE * LUT_SIZE * 4);
  let lastGradeSig = '';

  function uploadLut(grade, customCube) {
    const sig = JSON.stringify({ g: grade, c: customCube ? customCube.title + ':' + customCube.size : '' });
    if (sig === lastGradeSig) return;
    lastGradeSig = sig;

    const { lut } = buildColorLut(grade, LUT_SIZE, customCube);
    // buildColorLut order: bi (outer) -> gi (mid) -> ri (inner)
    // Pack into 2D texture width = 33*33 = 1089 (x = bi*33 + ri), height = 33 (y = gi)
    const texW = LUT_SIZE * LUT_SIZE;
    let srcIdx = 0;
    for (let bi = 0; bi < LUT_SIZE; bi++) {
      for (let gi = 0; gi < LUT_SIZE; gi++) {
        for (let ri = 0; ri < LUT_SIZE; ri++) {
          const x = bi * LUT_SIZE + ri;
          const dst = (gi * texW + x) * 4;
          lutPixels[dst] = Math.max(0, Math.min(255, Math.round(lut[srcIdx++])));
          lutPixels[dst + 1] = Math.max(0, Math.min(255, Math.round(lut[srcIdx++])));
          lutPixels[dst + 2] = Math.max(0, Math.min(255, Math.round(lut[srcIdx++])));
          lutPixels[dst + 3] = 255;
        }
      }
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, texW, LUT_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutPixels);
  }

  function renderFrame(videoEl, srcW, srcH, outW, outH, grade, customCube, applyCrop = true) {
    if (canvas.width !== outW || canvas.height !== outH) {
      canvas.width = outW;
      canvas.height = outH;
      gl.viewport(0, 0, outW, outH);
    }

    uploadLut(grade, customCube);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, vidTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoEl);

    const rot90 = applyCrop ? ((Number(grade.rotate90 || 0) % 360) + 360) % 360 : 0;
    const angle = applyCrop ? Number(grade.straighten || 0) : 0;
    const swap = rot90 === 90 || rot90 === 270;
    const rotW = swap ? srcH : srcW;
    const rotH = swap ? srcW : srcH;

    let sc = 1.0;
    if (Math.abs(angle) > 0.05) {
      const rad = Math.abs((angle * Math.PI) / 180);
      sc = Math.max(
        (rotW * Math.cos(rad) + rotH * Math.sin(rad)) / rotW,
        (rotH * Math.cos(rad) + rotW * Math.sin(rad)) / rotH
      );
    }

    let cropL = 0, cropT = 0, cropW = 1, cropH = 1;
    if (applyCrop && grade.cropAspect && grade.cropAspect !== 'original') {
      const rect = computeCropRect(rotW, rotH, grade.cropAspect);
      cropL = rect.left / rotW;
      cropT = rect.top / rotH;
      cropW = rect.width / rotW;
      cropH = rect.height / rotH;
    }

    const effVig = ((grade.vignette || 0) / 100) * ((grade.lutStrength ?? 100) / 100);

    gl.useProgram(prog);
    gl.uniform2f(u.uSrcSize, srcW, srcH);
    gl.uniform2f(u.uOutSize, rotW, rotH);
    gl.uniform1f(u.uRotRad, ((rot90 + angle) * Math.PI) / 180);
    gl.uniform1f(u.uStraightenScale, sc);
    gl.uniform1f(u.uFlipX, grade.flipX ? 1.0 : 0.0);
    gl.uniform1f(u.uFlipY, grade.flipY ? 1.0 : 0.0);
    gl.uniform1f(u.uVignette, effVig);
    gl.uniform4f(u.uCropNorm, cropL, cropT, cropW, cropH);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return canvas;
  }

  function destroy() {
    try {
      gl.deleteTexture(vidTex);
      gl.deleteTexture(lutTex);
      gl.deleteBuffer(vbo);
      gl.deleteProgram(prog);
    } catch {}
  }

  return { canvas, renderFrame, uploadLut, destroy };
}
