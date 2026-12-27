// Software Z-buffer. Inverse camera depth is linear across the projected triangle.

function triangle(a, b, c, col, RW, RH, depth, pix, smooth = false) {
  const x0 = a[0],
    y0 = a[1],
    x1 = b[0],
    y1 = b[1],
    x2 = c[0],
    y2 = c[1];
  let det = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (det >= -0.01 || a[2] < 0 || b[2] < 0 || c[2] < 0) return;
  let yl = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
    yh = Math.min(RH - 1, Math.floor(Math.max(y0, y1, y2)));
  let dzx = ((b[2] - a[2]) * (y2 - y0) - (c[2] - a[2]) * (y1 - y0)) / det,
    dzy = ((x1 - x0) * (c[2] - a[2]) - (x2 - x0) * (b[2] - a[2])) / det;
  // Interpolate vertex light over curved boss surfaces. Other triangles retain
  // the flat-color path, including the mage preview and the arena.
  let lx = 0,
    ly = 0;
  if (smooth) {
    lx = ((b[3] - a[3]) * (y2 - y0) - (c[3] - a[3]) * (y1 - y0)) / det;
    ly = ((x1 - x0) * (c[3] - a[3]) - (x2 - x0) * (b[3] - a[3])) / det;
  }
  for (let y = yl; y <= yh; y++) {
    let l, r;
    if (y0 <= y != y1 <= y) {
      l = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
      r =
        y1 <= y != y2 <= y
          ? x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)
          : x2 + ((x0 - x2) * (y - y2)) / (y0 - y2);
    } else {
      if (y1 <= y === y2 <= y) continue;
      l = x1 + ((x2 - x1) * (y - y1)) / (y2 - y1);
      r = x2 + ((x0 - x2) * (y - y2)) / (y0 - y2);
    }
    if (l > r) {
      let t = l;
      l = r;
      r = t;
    }
    let x = Math.max(0, Math.ceil(l)),
      last = Math.min(RW - 1, Math.floor(r)),
      idx = y * RW + x,
      z = a[2] + (x - x0) * dzx + (y - y0) * dzy;
    for (; x <= last; x++, idx++, z += dzx)
      if (z > depth[idx]) {
        depth[idx] = z;
        if (smooth) {
          const l = a[3] + (x - x0) * lx + (y - y0) * ly;
          pix[idx] =
            0xff000000 |
            (Math.min(255, ((col >> 16) & 255) * l) << 16) |
            (Math.min(255, ((col >> 8) & 255) * l) << 8) |
            Math.min(255, (col & 255) * l);
        } else pix[idx] = col;
      }
  }
}

function tint(col, lit, fog) {
  let glow = col[0] === '!',
    n = parseInt(col.slice(glow ? 2 : 1), 16);
  if (glow) lit = 1;
  let k = lit * (1 - fog);
  return (
    (255 << 24) |
    (Math.min(255, (n & 255) * k + fog * 111) << 16) |
    (Math.min(255, ((n >> 8) & 255) * k + fog * 61) << 8) |
    Math.min(255, (n >> 16) * k + fog * 26)
  );
}

export { triangle, tint };
