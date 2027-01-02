import { cos, sin } from '../core/math.js';
import { floor, regionId, floorRadiusSquared } from './environment.js';
import { RH, RW, X0, Y0, Z0, ca, cp, fl, project, sa, sp } from './viewport.js';

const vertexSource = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 color;
uniform vec3 eye;
uniform vec4 view;
uniform vec2 lens;
uniform vec4 model;
uniform vec2 turn;
out vec3 worldPos;
out vec3 N;
out vec4 dye;
vec3 yaw(vec3 p){
 return vec3(turn.x*p.x+turn.y*p.z,p.y,turn.x*p.z-turn.y*p.x);
}
void main(){
 worldPos=model.xyz+yaw(position)*model.w;
 N=yaw(normal);
 dye=color;
 vec3 v=worldPos-eye;
 float forward=dot(v.xz,vec2(view.y,-view.x));
 float z=forward*view.z-v.y*view.w;
 gl_Position=vec4(lens.x*dot(v.xz,view.xy),lens.y*(v.y*view.z+forward*view.w),1.004*z-.32064,z);
}`;
const fragmentSource = `#version 300 es
precision highp float;
in vec3 worldPos;
in vec3 N;
in vec4 dye;
uniform vec3 eye;
uniform sampler2D tiles;
uniform int pass;
uniform float clipRadiusSq;
uniform vec3 discs[3];
uniform vec3 staff;
uniform vec3 spell;
uniform vec3 flashColor;
uniform vec4 burst;
uniform vec3 tintColor;
out vec4 dst;
bool onIsland(vec3 disc){
 vec2 delta=worldPos.xz-disc.xy;
 return dot(delta,delta)<disc.z;
}
void main(){
 if(pass!=0 && discs[0].z>=0. && !(onIsland(discs[0]) || onIsland(discs[1]) || onIsland(discs[2]))) discard;
 vec3 toEye=eye-worldPos;
 float d=length(toEye);
 vec3 light=spell/(1.+3.*dot(staff-worldPos,staff-worldPos));
 vec3 delta=burst.xyz-worldPos;
 light+=flashColor*burst.w/(1.+.95*dot(delta,delta));
 vec3 c;
 if(pass==1){
  if(dot(worldPos.xz,worldPos.xz)>clipRadiusSq) discard;
  vec4 ground=texture(tiles,worldPos.xz/60.+.5);
  if(ground.a<.5) discard;
  c=ground.rgb;
  c+=light*.58;
 }else if(pass==2){
  float r=length(dye.xy);
  dst=vec4(.008,.015,.045,.58*(1.-smoothstep(.15,1.,r)));
  return;
 }else if(pass==3){
  if(dot(worldPos.xz,worldPos.xz)>clipRadiusSq) discard;
  dst=texture(tiles,dye.xy*.5+.5);
  return;
 }else{
  vec3 n=normalize(N);
  float diffuse=max(dot(n,vec3(-.54,.72,.43)),0.);
  float rim=pow(1.-clamp(dot(n,toEye/max(.01,d)),0.,1.),3.);
  vec3 base=mix(dye.rgb,tintColor,step(.01,tintColor.r));
  vec3 lit=base*(vec3(.54,.57,.67)+diffuse*vec3(.71,.64,.53)+.13*max(0.,n.y));
  lit+=vec3(.12,.22,.33)*rim+light*(.28+base*.55);
  c=mix(lit,base*1.13,dye.w);
 }
 dst=vec4(mix(c,vec3(.08,.19,.38),smoothstep(8.,39.,d)*.72),1.);
}`;
// GPU meshes are cached for static scenery. Posed meshes reuse one dynamic buffer per model.

function makeRenderer() {
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: true,
    });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2400) return null;
  const program = gl.createProgram();
  function attach(stage, src) {
    const sh = gl.createShader(stage);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }
  attach(gl.VERTEX_SHADER, vertexSource);
  attach(gl.FRAGMENT_SHADER, fragmentSource);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = {};
  for (const n of [
    'eye',
    'view',
    'lens',
    'model',
    'turn',
    'pass',
    'clipRadiusSq',
    'discs[0]',
    'staff',
    'spell',
    'flashColor',
    'burst',
    'tintColor',
  ])
    loc[n] = gl.getUniformLocation(program, n);
  const markings = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, markings);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso)
    gl.texParameterf(
      gl.TEXTURE_2D,
      aniso.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
    );
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const cache = new WeakMap();
  let lastRegion = -1,
    mask,
    cols;
  function upload(data, dynamic = false) {
    const vao = gl.createVertexArray(),
      buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.vertexAttribPointer(i, i === 2 ? 4 : 3, gl.FLOAT, false, 40, i * 12);
      gl.enableVertexAttribArray(i);
    }
    return { vao, buf, data, count: data.length / 10 };
  }
  function quad(size) {
    const data = [];
    for (const [x, z] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [1, -1],
    ])
      data.push(size * x, 0, size * z, 0, 1, 0, x, z, 0, 0);
    return upload(new Float32Array(data));
  }
  const ground = quad(30),
    shade = quad(1);
  function bake(m, pts, reuse) {
    const a = reuse?.data || new Float32Array(m.f.reduce((n, f) => n + 30 * (f.ids.length - 2), 0));
    let i = 0;
    for (const f of m.f) {
      const ids = f.ids;
      if (!f.dye) {
        const glow = f.color.startsWith('!'),
          c = parseInt(f.color.slice(glow ? 2 : 1), 16);
        f.dye = [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, +glow];
      }
      let nx = f.normal[0],
        ny = f.normal[1],
        nz = f.normal[2];
      if (pts !== m.p) {
        // Avoid short-lived arrays for every moving face. The shader normalizes N.
        const A = pts[ids[0]],
          B = pts[ids[1]],
          C = pts[ids[2]];
        const u = B[0] - A[0],
          v = B[1] - A[1],
          w = B[2] - A[2];
        const x = C[0] - A[0],
          y = C[1] - A[1],
          z = C[2] - A[2];
        nx = v * z - w * y;
        ny = w * x - u * z;
        nz = u * y - v * x;
      }
      for (let j = 2; j < ids.length; j++) {
        for (let k = 0; k < 3; k++) {
          const v = pts[ids[k === 0 ? 0 : j + k - 2]];
          a[i++] = v[0];
          a[i++] = v[1];
          a[i++] = v[2];
          a[i++] = nx;
          a[i++] = ny;
          a[i++] = nz;
          a[i++] = f.dye[0];
          a[i++] = f.dye[1];
          a[i++] = f.dye[2];
          a[i++] = f.dye[3];
        }
      }
    }
    if (!reuse) return upload(a, pts !== m.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, reuse.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, a);
    return reuse;
  }
  function paint(obj, x, y, z, a, s) {
    gl.uniform4f(loc.model, x, y, z, s);
    gl.uniform2f(loc.turn, cos(a), sin(a));
    gl.bindVertexArray(obj.vao);
    gl.drawArrays(gl.TRIANGLES, 0, obj.count);
  }
  const noIslands = new Float32Array([-1, -1, -1, 0, 0, 0, 0, 0, 0]);
  function begin(game, pose, art, clips) {
    gl.uniform3fv(loc['discs[0]'], clips ?? noIslands);
    if (!mask || canvas.width !== RW || canvas.height !== RH) {
      canvas.width = RW;
      canvas.height = RH;
      gl.viewport(0, 0, RW, RH);
      cols = Math.ceil(RW / 6);
      mask = new Float32Array(cols * Math.ceil(RH / 6));
    }
    if (lastRegion !== regionId) {
      gl.uniform1f(loc.clipRadiusSq, floorRadiusSquared());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, floor);
      gl.generateMipmap(gl.TEXTURE_2D);
      lastRegion = regionId;
    }
    mask.fill(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(loc.eye, X0, Y0, Z0);
    gl.uniform4f(loc.view, ca, sa, cp, sp);
    gl.uniform2f(loc.lens, (2 * fl) / RW, (2 * fl) / RH);
    gl.uniform3fv(loc.staff, pose.tip);
    const a = 0.27 + 0.85 * pose.release + 0.44 * pose.charge + pose.frost;
    const [red, green, blue] = pose.m.radiance || [0.06, 0.55, 1];
    gl.uniform3f(loc.spell, red * a, green * a, blue * a);
    let e;
    for (let i = game.spells.length - 1; i >= 0; i--) {
      const s = game.spells[i];
      if (
        s.landed ||
        s.kind === 'field' ||
        s.kind === 'drain' ||
        s.kind === 'lance' ||
        s.kind === 'blink' ||
        s.kind === 'frost'
      ) {
        e = s;
        break;
      }
    }
    if (e) {
      const c =
        e.kind === 'meteor' || e.j === 0
          ? [1, 0.31, 0.05]
          : e.j === 1
            ? [0.1, 1, 0.46]
            : e.kind === 'blink'
              ? [0.59, 0.18, 1]
              : [0.1, 0.7, 1];
      gl.uniform3fv(loc.flashColor, c);
      gl.uniform4f(
        loc.burst,
        e.endX ?? e.x,
        0.48,
        e.endZ ?? e.z,
        1.45 * (1 - (game.time - e.start) / e.duration),
      );
    } else gl.uniform4f(loc.burst, 0, 0, 0, 0);
    gl.uniform1i(loc.pass, 1);
    paint(ground, 0, 0, 0, 0, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (art) {
      gl.uniform1i(loc.pass, 3);
      gl.bindTexture(gl.TEXTURE_2D, markings);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.canvas);
      paint(shade, art.x, 0.008, art.z, 0, art.span * 0.5);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }
    gl.uniform1i(loc.pass, 2);
  }
  function shadow(x, z, r) {
    paint(shade, x, 0.015, z, 0, r * 1.6);
  }
  function solids() {
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.uniform1i(loc.pass, 0);
  }
  // Small visibility buffer keeps canvas spell trails behind the mage without a GPU readback.
  function occluder(x, y, z, r, h) {
    const [u, v, q] = project(x, y, z);
    if (q <= 0 || q > 0.8) return;
    const w = (r * fl * q) / 6,
      b = (h * fl * q) / 6,
      mid = u / 6,
      top = v / 6;
    for (let j = Math.max(0, Math.floor(top - b)); j <= Math.min(Math.ceil(RH / 6) - 1, top + b); j++) {
      const span = w * Math.sqrt(Math.max(0, 1 - ((j - top) / b) ** 2));
      for (let i = Math.max(0, Math.floor(mid - span)); i < Math.min(cols, mid + span); i++) {
        const idx = j * cols + i;
        mask[idx] = Math.max(mask[idx], q);
      }
    }
  }
  function draw(m, x, y, z, a, s, flash, frozen, pose) {
    let obj = cache.get(m);
    if (pose) {
      obj = bake(
        m,
        m.p.map((p, i) => pose.vertex(p, i)),
        obj,
      );
      cache.set(m, obj);
      if (!pose.guardian) {
        occluder(x, 1.08 + y, z, 0.33, 0.79);
        occluder(x, 1.87 + y, z, 0.39, 0.2);
      }
    } else if (!obj) {
      obj = bake(m, m.p);
      cache.set(m, obj);
    }
    if (flash) gl.uniform3f(loc.tintColor, 1, 0.92, 0.75);
    else if (frozen) gl.uniform3f(loc.tintColor, 0.38, 0.86, 1);
    else if (pose && pose.blink > 0) gl.uniform3f(loc.tintColor, 0.57, 0.35, 1);
    else gl.uniform3f(loc.tintColor, 0, 0, 0);
    paint(obj, x, y, z, a, s);
  }
  return {
    canvas,
    begin,
    shadow,
    solids,
    draw,
    occluder,
    near: (x, y) => mask[Math.floor(y / 6) * cols + Math.floor(x / 6)],
  };
}

export { makeRenderer };
