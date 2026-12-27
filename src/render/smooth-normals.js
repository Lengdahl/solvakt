// Rebuild normals after deformation, so highlights follow a moving wing or jaw.
// Only curved faces contribute. Flat caps, blades and wing membranes keep their edges.
const buffers = new WeakMap();
export function smoothNormals(mesh, points) {
  let normals = buffers.get(mesh);
  if (!normals) {
    normals = new Float32Array(points.length * 3);
    buffers.set(mesh, normals);
  } else normals.fill(0);
  for (const face of mesh.f) {
    if (!face.smooth) continue;
    const ids = face.ids;
    const a = points[ids[0]],
      b = points[ids[1]],
      c = points[ids[2]];
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    for (const id of ids) {
      normals[3 * id] += x * scale;
      normals[3 * id + 1] += y * scale;
      normals[3 * id + 2] += z * scale;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const x = normals[i],
      y = normals[i + 1],
      z = normals[i + 2];
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    normals[i] = x * scale;
    normals[i + 1] = y * scale;
    normals[i + 2] = z * scale;
  }
  return normals;
}
