/*
 * The hero's animation: two wireframe solids, two rings and drifting, linked points, drawn in
 * perspective on a 2D canvas (no 3D library to download).
 */
type Vec = [number, number, number];

const CAMERA_Z = 16;
const FOG = 0.045;
const LINK_SQ = 14;
const BOUNDS: Vec = [13, 8, 7];
const SKY = "56 189 248";
const PALE_SKY = "125 211 252";
const GOLD = "251 191 36";

const unit = ([x, y, z]: Vec, r: number): Vec => {
  const k = r / Math.hypot(x, y, z);
  return [x * k, y * k, z * k];
};

// rotation in the order z, y, x
const rotate = ([x, y, z]: Vec, rx: number, ry: number, rz: number): Vec => {
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  return [x, y, z];
};

// the edges of a solid: every pair of points that are the shortest distance apart
const edgesOf = (points: Vec[]) => {
  const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const edges: [number, number][] = [];
  points.forEach((a, i) => {
    const shortest = Math.min(...points.filter((b) => b !== a).map((b) => dist(a, b)));
    points.forEach((b, j) => {
      if (j > i && dist(a, b) < shortest * 1.35) edges.push([i, j]);
    });
  });
  return edges;
};

// an icosahedron with each face split once: its 12 corners and the middle of its 30 edges
const icosphere = (r: number) => {
  const t = (1 + Math.sqrt(5)) / 2;
  const corners = (
    [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as Vec[]
  ).map((p) => unit(p, r));
  const middles = edgesOf(corners).map(([i, j]) =>
    unit([corners[i][0] + corners[j][0], corners[i][1] + corners[j][1], corners[i][2] + corners[j][2]], r),
  );
  return [...corners, ...middles];
};

export function createConstellation(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const outer = icosphere(4.2);
  const outerEdges = edgesOf(outer);
  const inner: Vec[] = [[2.3, 0, 0], [-2.3, 0, 0], [0, 2.3, 0], [0, -2.3, 0], [0, 0, 2.3], [0, 0, -2.3]];
  const innerEdges = edgesOf(inner);
  const ring: Vec[] = Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return [Math.cos(a) * 6.3, Math.sin(a) * 6.3, 0];
  });
  const nodes = Array.from({ length: window.innerWidth < 640 ? 30 : 55 }, () => ({
    p: BOUNDS.map((b) => (Math.random() - 0.5) * 2 * b) as Vec,
    v: BOUNDS.map(() => (Math.random() - 0.5) * 0.012) as Vec,
  }));

  let width = 0;
  let height = 0;
  let time = 0;
  const mouse = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };

  const project = (p: Vec) => {
    // the view leans a little towards the pointer
    const [x, y, z] = rotate(p, Math.atan((eased.y * 1.1) / CAMERA_Z), -Math.atan((eased.x * 1.6) / CAMERA_Z), 0);
    const depth = CAMERA_Z - z;
    // a narrow screen pulls back so the rings still fit
    const focal = Math.min(height, width * 1.25) * 0.96;
    return { x: width / 2 + (x * focal) / depth, y: height / 2 - (y * focal) / depth, fog: Math.exp(-((FOG * depth) ** 2)), scale: focal / depth };
  };

  const line = (points: Vec[], color: string, alpha: number) => {
    if (!ctx) return;
    const shown = points.map(project);
    const fog = shown.reduce((sum, p) => sum + p.fog, 0) / shown.length;
    ctx.strokeStyle = `rgb(${color} / ${(alpha * fog * 1.6).toFixed(3)})`;
    ctx.beginPath();
    shown.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  };

  /** Moves everything on by `seconds` and redraws; 0 redraws it as it stands. */
  const draw = (seconds: number) => {
    if (!ctx) return;
    time += seconds;
    const frames = seconds * 60;
    eased.x += (mouse.x - eased.x) * Math.min(1, 0.04 * frames);
    eased.y += (mouse.y - eased.y) * Math.min(1, 0.04 * frames);
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;

    const big = outer.map((p) => rotate(p, Math.sin(time * 0.1) * 0.2, time * 0.14, 0));
    outerEdges.forEach(([i, j]) => line([big[i], big[j]], SKY, 0.22));
    const small = inner.map((p) => rotate(p, 0, -time * 0.24, time * 0.15));
    innerEdges.forEach(([i, j]) => line([small[i], small[j]], GOLD, 0.28));
    line(ring.map((p) => rotate(p, Math.PI * 0.35, Math.PI * 0.15, time * 0.1)), PALE_SKY, 0.25);
    line(ring.map((p) => rotate(p, -Math.PI * 0.3, -Math.PI * 0.25, -time * 0.08)), PALE_SKY, 0.25);

    for (const node of nodes) {
      node.p.forEach((_, axis) => {
        node.p[axis] += node.v[axis] * frames;
        if (Math.abs(node.p[axis]) > BOUNDS[axis]) node.v[axis] = -Math.sign(node.p[axis]) * Math.abs(node.v[axis]);
      });
    }
    nodes.forEach((a, i) => {
      for (const b of nodes.slice(i + 1)) {
        if ((a.p[0] - b.p[0]) ** 2 + (a.p[1] - b.p[1]) ** 2 + (a.p[2] - b.p[2]) ** 2 < LINK_SQ) line([a.p, b.p], SKY, 0.16);
      }
      const dot = project(a.p);
      ctx.fillStyle = `rgb(${GOLD} / ${Math.min(1, 0.85 * dot.fog * 1.5).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, Math.max(1, dot.scale * 0.07), 0, Math.PI * 2);
      ctx.fill();
    });
  };

  return {
    draw,
    resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(0);
    },
    // -1..1 across the window
    point(x: number, y: number) {
      mouse.x = x;
      mouse.y = y;
    },
  };
}
