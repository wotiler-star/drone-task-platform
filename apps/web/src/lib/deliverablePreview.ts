/**
 * 程序化交付物预览（零外部依赖，纯 Canvas 2D）。
 * 用交付物 id 作为确定性随机种子，保证同一成果每次渲染一致。
 * 这样即使 demo 没有真实二进制资源，也能可视化"看见"交付成果。
 */

/** 字符串 → 32 位无符号种子 */
export function hashSeed(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/** mulberry32：快速可复现伪随机 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** jet 色阶（热成像/高度着色）：t∈[0,1] → RGB */
export function jetColor(t: number): [number, number, number] {
  t = Math.max(0, Math.min(1, t));
  const r = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 3)));
  const g = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 2)));
  const b = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 1)));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/** 平滑值噪声：生成 size×size 高度场 */
function smoothNoise(rand: () => number, size: number): number[][] {
  const g: number[][] = [];
  for (let y = 0; y < size; y++) {
    g[y] = [];
    for (let x = 0; x < size; x++) g[y][x] = rand();
  }
  for (let p = 0; p < 2; p++) {
    const n: number[][] = [];
    for (let y = 0; y < size; y++) {
      n[y] = [];
      for (let x = 0; x < size; x++) {
        let s = 0;
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy;
            const xx = x + dx;
            if (yy >= 0 && yy < size && xx >= 0 && xx < size) {
              s += g[yy][xx];
              c++;
            }
          }
        }
        n[y][x] = s / c;
      }
    }
    for (let y = 0; y < size; y++) g[y] = n[y];
  }
  return g;
}

/** 2D 旋转 + 透视投影（mesh/pointcloud 共用） */
function project(
  p: [number, number, number],
  rotX: number,
  rotY: number,
  cx: number,
  cy: number,
  scale: number,
  heightScale: number,
): [number, number, number] {
  let [x, y, z] = p;
  // 绕 Y 轴
  let x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
  let z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
  // 绕 X 轴
  let y1 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
  let z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);
  const sx = cx + x1 * scale;
  const sy = cy - y1 * scale + z2 * scale * heightScale;
  return [sx, sy, z2];
}

/** 2D 正射影像：农田拼块 + 河流 + 城镇色块（无人机航测质感） */
export function drawOrthomosaic(ctx: CanvasRenderingContext2D, w: number, h: number, seed: string): void {
  const rand = mulberry32(hashSeed(seed + 'ortho'));
  const fields = ['#6f8f3a', '#7da347', '#8fae52', '#5e7d33', '#a7b86a', '#c9b27e', '#b89a5e'];
  ctx.fillStyle = '#7c9a45';
  ctx.fillRect(0, 0, w, h);
  // 农田拼块
  const cell = Math.max(18, Math.round(w / 14));
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      if (rand() > 0.22) {
        ctx.fillStyle = fields[Math.floor(rand() * fields.length)];
        const pad = rand() * 3;
        ctx.fillRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2);
      }
    }
  }
  // 城镇灰块
  const blocks = 5 + Math.floor(rand() * 6);
  for (let i = 0; i < blocks; i++) {
    const bw = 30 + rand() * 70;
    const bh = 30 + rand() * 70;
    ctx.fillStyle = `rgba(120,120,128,${0.5 + rand() * 0.3})`;
    ctx.fillRect(rand() * (w - bw), rand() * (h - bh), bw, bh);
  }
  // 河流（贝塞尔蓝带）
  ctx.strokeStyle = 'rgba(56,121,184,0.85)';
  ctx.lineWidth = 8 + rand() * 8;
  ctx.beginPath();
  const y0 = rand() * h * 0.4 + h * 0.2;
  ctx.moveTo(0, y0);
  ctx.bezierCurveTo(w * 0.3, y0 + (rand() - 0.5) * 120, w * 0.7, y0 + (rand() - 0.5) * 120, w, y0 + (rand() - 0.5) * 80);
  ctx.stroke();
  // 颗粒噪声
  for (let i = 0; i < w * h * 0.02; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rand() * 0.06})`;
    ctx.fillRect(rand() * w, rand() * h, 1, 1);
  }
}

/** 热成像/热力图：jet 色阶热力场 + 图例 */
export function drawThermal(ctx: CanvasRenderingContext2D, w: number, h: number, seed: string): void {
  const rand = mulberry32(hashSeed(seed + 'thermal'));
  const blobs = 4 + Math.floor(rand() * 4);
  const centers = Array.from({ length: blobs }, () => ({
    x: rand() * 1,
    y: rand() * 1,
    s: 0.12 + rand() * 0.25,
    a: 0.5 + rand() * 0.5,
  }));
  const grad = 4;
  for (let py = 0; py < h; py += grad) {
    for (let px = 0; px < w; px += grad) {
      const u = px / w;
      const v = py / h;
      let val = (u * 0.3 + v * 0.2); // 基础梯度
      for (const c of centers) {
        const dx = u - c.x;
        const dy = v - c.y;
        val += c.a * Math.exp(-(dx * dx + dy * dy) / (2 * c.s * c.s));
      }
      const [r, g, b] = jetColor(val / 1.6);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(px, py, grad, grad);
    }
  }
  // 图例
  const lx = w - 86;
  const ly = 14;
  const lw = 70;
  const lh = 10;
  for (let i = 0; i < lw; i++) {
    const [r, g, b] = jetColor(i / lw);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(lx + i, ly, 1, lh);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '10px sans-serif';
  ctx.fillText('低', lx - 2, ly + 22);
  ctx.fillText('高', lx + lw - 8, ly + 22);
}

/** 3D 地形/网格模型：线框 + 高度着色，支持拖拽旋转 */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: string,
  rotX: number,
  rotY: number,
  opts: { wire?: boolean } = {},
): void {
  const rand = mulberry32(hashSeed(seed + 'mesh'));
  const N = 22;
  const field = smoothNoise(rand, N);
  const amp = 0.45;
  const size = 1.4;
  const scale = Math.min(w, h) / (size * 2.4);
  const cx = w / 2;
  const cy = h / 2;
  const pts: [number, number, number][][] = [];
  for (let gy = 0; gy < N; gy++) {
    pts[gy] = [];
    for (let gx = 0; gx < N; gx++) {
      const x = (gx / (N - 1) - 0.5) * size;
      const y = (gy / (N - 1) - 0.5) * size;
      const z = (field[gy][gx] - 0.5) * amp * 2;
      pts[gy][gx] = project([x, y, z], rotX, rotY, cx, cy, scale, 1);
    }
  }
  // 先画面（按深度从远到近）
  if (!opts.wire) {
    for (let gy = 0; gy < N - 1; gy++) {
      for (let gx = 0; gx < N - 1; gx++) {
        const a = pts[gy][gx];
        const b = pts[gy][gx + 1];
        const c = pts[gy + 1][gx + 1];
        const d = pts[gy + 1][gx];
        const hgt = (field[gy][gx] + field[gy][gx + 1] + field[gy + 1][gx + 1] + field[gy + 1][gx]) / 4;
        const [r, g, bcol] = jetColor(hgt);
        ctx.fillStyle = `rgb(${r},${g},${bcol})`;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.lineTo(c[0], c[1]);
        ctx.lineTo(d[0], d[1]);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // 线框
  ctx.strokeStyle = 'rgba(20,30,50,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      const p = pts[gy][gx];
      if (gx < N - 1) {
        const q = pts[gy][gx + 1];
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
      if (gy < N - 1) {
        const q = pts[gy + 1][gx];
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
    }
  }
  ctx.stroke();
}

/** 点云：三维散点，按高度着色，支持旋转 */
export function drawPointCloud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: string,
  rotX: number,
  rotY: number,
): void {
  const rand = mulberry32(hashSeed(seed + 'pc'));
  const M = 1400;
  const size = 1.3;
  const scale = Math.min(w, h) / (size * 2.3);
  const cx = w / 2;
  const cy = h / 2;
  const pts: { p: [number, number, number]; c: [number, number, number] }[] = [];
  for (let i = 0; i < M; i++) {
    const x = (rand() - 0.5) * size;
    const y = (rand() - 0.5) * size;
    const z = (rand() - 0.5) * size;
    const [r, g, b] = jetColor((z / size + 0.5));
    pts.push({ p: project([x, y, z], rotX, rotY, cx, cy, scale, 1), c: [r, g, b] });
  }
  // 远到近排序，增强层次
  pts.sort((a, b) => a.p[2] - b.p[2]);
  for (const { p, c } of pts) {
    ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
    ctx.fillRect(p[0], p[1], 1.6, 1.6);
  }
}

/** 报告文档缩略（纸张 + 文本行 + 小型图表） */
export function drawReportThumb(ctx: CanvasRenderingContext2D, w: number, h: number, seed: string): void {
  const rand = mulberry32(hashSeed(seed + 'report'));
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(w * 0.12, h * 0.08, w * 0.76, h * 0.84);
  ctx.fillStyle = '#1f3a5f';
  ctx.fillRect(w * 0.18, h * 0.16, w * 0.4, Math.max(6, h * 0.05));
  ctx.fillStyle = '#9aa3ad';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(w * 0.18, h * (0.3 + i * 0.09), w * (0.5 + rand() * 0.25), 3);
  }
  // 迷你柱图
  const bx = w * 0.18;
  const by = h * 0.82;
  const bw = w * 0.64;
  const n = 6;
  for (let i = 0; i < n; i++) {
    const bh = (0.2 + rand() * 0.6) * h * 0.18;
    ctx.fillStyle = `hsl(${205 + i * 8},60%,${45 + rand() * 15}%)`;
    ctx.fillRect(bx + (i * bw) / n, by - bh, bw / n - 3, bh);
  }
}

/** 视频缩略：暗底 + 播放三角 */
export function drawVideoThumb(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.18;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.6, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx - r * 0.6, cy + r);
  ctx.closePath();
  ctx.fill();
}
