// Shared set for article films: white studio or black stage, porcelain robot, gold-edged chips, soft light. See README.md.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { PI } = Math;
export { T };
export const clamp = (x) => Math.min(1, Math.max(0, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const lerp = (a, b, x) => a + (b - a) * x;
export const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
export const V = (...a) => new T.Vector3(...a);
export const RB = RoundedBoxGeometry;

const halton = (i, b) => {
  let f = 1, q = 0;
  while (i > 0) { f /= b; q += f * (i % b); i = Math.floor(i / b); }
  return q;
};

export function studio({ dark = false, fov = dark ? 22 : 24 } = {}) {
  const canvas = document.getElementById("c"), ui = document.getElementById("ui");
  const N = +new URLSearchParams(location.search).get("n") || 16;
  ui.style.color = dark ? "#f1efea" : "#17181a";
  const W = 800 * devicePixelRatio, H = 600 * devicePixelRatio;
  const r = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  r.setSize(W, H, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  r.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(fov, 4 / 3, 0.1, 200);

  const room = new T.Scene();
  room.background = new T.Color(dark ? "#050506" : "#8d8d8f");
  const softbox = (w, h, x, y, z, i) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  softbox(9, 5, -2, 9, 3, dark ? 7 : 5);
  softbox(2.2, 11, -10, 2, 2, dark ? 6 : 5);
  softbox(1.6, 11, 10, 3, -1, dark ? 4 : 3.5);
  softbox(5, 1.2, 2, 3, 11, dark ? 1.2 : 1.6);
  if (!dark) {
    const f = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({ color: "#77777a" }));
    f.rotation.x = -PI / 2;
    f.position.y = -5;
    room.add(f);
  }
  scene.environment = new T.PMREMGenerator(r).fromScene(room, 0.015).texture;
  scene.environmentIntensity = dark ? 0.75 : 0.5;

  const light = (i, col, size, ext) => {
    const l = new T.DirectionalLight(col, i);
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    l.shadow.radius = 2.5;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.02;
    Object.assign(l.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 60 });
    scene.add(l, l.target);
    return l;
  };
  const key = light(dark ? 2.3 : 1.75, dark ? "#fff3e2" : "#fff8ef", 2048, 11), sky = light(dark ? 0.55 : 1.5, "#f3f6ff", 1024, 12);
  const aim = V(0, 3, 0);

  const mat = (color, o) => new T.MeshPhysicalMaterial({ color, ...o });
  const porcelain = () => mat("#efeeeb", { roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.18 });
  const mats = {
    porcelain: porcelain(),
    graphite: mat("#1d1e21", { roughness: 0.42, metalness: 0.35 }),
    lacquer: mat("#08080a", { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    gold: mat("#d9ae62", { metalness: 1, roughness: 0.24 }),
    steel: mat("#6d6f75", { metalness: 0.9, roughness: 0.34 }),
  };
  mats.wafer = (() => {
    const k = document.createElement("canvas");
    k.width = k.height = 1024;
    const x = k.getContext("2d");
    x.fillStyle = "#d8d2c8";
    x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 22; i++) for (let j = 0; j < 22; j++) {
      const u = i * 46 + 10, v = j * 46 + 10;
      if (Math.hypot(u + 21 - 512, v + 21 - 512) > 470) continue;
      x.fillStyle = ["#b9a98e", "#c3b49a", "#ad9d84", "#bfb09a", "#b4a58c"][(i * 7 + j * 13) % 5];
      x.fillRect(u, v, 42, 42);
      x.fillStyle = "rgba(60,50,40,.28)";
      x.fillRect(u + 6, v + 6, 14, 18);
      x.fillRect(u + 24, v + 8, 12, 28);
      x.fillStyle = "rgba(255,250,235,.35)";
      x.fillRect(u + 6, v + 28, 14, 8);
    }
    const map = new T.CanvasTexture(k);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return mat("#ffffff", { map, metalness: 0.85, roughness: 0.24 });
  })();
  const { graphite, lacquer, gold, steel } = mats;

  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = scene) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const lathe = (pts, m, sx, sz, x, y, z, parent) => {
    const curve = new T.SplineCurve(pts.map((q) => new T.Vector2(...q)));
    const o = mesh(new T.LatheGeometry(curve.getPoints(48), 64), m, x, y, z, parent);
    o.scale.set(sx, 1, sz);
    return o;
  };

  {
    const pts = [], v = [], ix = [];
    for (let z = 34; z >= -9; z--) pts.push([0, z]);
    for (let a = 0; a <= PI / 2 + 0.001; a += PI / 40) pts.push([9 - 9 * Math.cos(a), -9 - 9 * Math.sin(a)]);
    for (let y = 10; y < 40; y += 2) pts.push([y, -18]);
    pts.forEach(([y, z]) => v.push(-60, y, z, 60, y, z));
    for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    const sweep = new T.Mesh(geo, mat(dark ? "#111215" : "#cfcfd0", dark ? { roughness: 0.38, metalness: 0.1 } : { roughness: 0.92, envMapIntensity: 0.6 }));
    sweep.material.side = T.DoubleSide;
    sweep.receiveShadow = true;
    scene.add(sweep);
  }

  // Faces +z, 1 unit wide. Pass mats.steel as trim for "everyone else".
  function chip(size = 1, trim = gold, parent = scene) {
    const g = new T.Group();
    g.scale.setScalar(size);
    mesh(new RB(1, 1, 0.1, 5, 0.03), lacquer, 0, 0, 0, g);
    mesh(new RB(1.03, 1.03, 0.028, 3, 0.012), trim, 0, 0, -0.012, g);
    mesh(new RB(0.58, 0.58, 0.05, 5, 0.02), trim, 0, 0, 0.045, g);
    mesh(new RB(0.5, 0.5, 0.02, 4, 0.008), lacquer, 0, 0, 0.066, g);
    mesh(new T.CircleGeometry(0.022, 24), trim, -0.19, 0.19, 0.0775, g);
    const pins = [];
    for (let i = 0; i < 13; i++) for (let side = 0; side < 4; side++) {
      const a = side * PI / 2, u = (i - 6) * 0.068;
      pins.push(new RB(0.034, 0.13, 0.026, 2, 0.01).rotateZ(a).translate(Math.cos(a) * u - Math.sin(a) * 0.555, Math.sin(a) * u + Math.cos(a) * 0.555, -0.012));
    }
    mesh(mergeGeometries(pins), trim, 0, 0, 0, g).receiveShadow = false;
    parent.add(g);
    return g;
  }

  // About 7.6 units tall, feet at y = 0, faces +z. parts holds one material per body part; well is the round chest socket.
  function robot(parent = scene) {
    const g = new T.Group(), R = { g, parts: {} }, m = (k) => (R.parts[k] = porcelain());
    parent.add(g);
    R.hip = new T.Group();
    R.hip.position.y = 3.62;
    g.add(R.hip);
    lathe([[0, -0.42], [0.3, -0.4], [0.5, -0.16], [0.53, 0.1], [0.42, 0.27], [0, 0.3]], m("hip"), 1, 0.74, 0, 0, 0, R.hip);
    lathe([[0.36, 0], [0.31, 0.2], [0.33, 0.42], [0.4, 0.56]], graphite, 1, 0.78, 0, 0.22, 0, R.hip);
    [0.36, 0.47, 0.58].forEach((y) => { const o = mesh(new T.TorusGeometry(0.325, 0.012, 10, 64), steel, 0, y, 0, R.hip); o.rotation.x = PI / 2; o.scale.y = 0.78; });
    R.chest = new T.Group();
    R.chest.position.y = 0.72;
    R.hip.add(R.chest);
    lathe([[0, -0.06], [0.38, -0.04], [0.55, 0.2], [0.72, 0.75], [0.76, 1.15], [0.62, 1.5], [0.3, 1.68], [0, 1.72]], m("torso"), 1.06, 0.66, 0, 0, 0, R.chest);
    R.well = new T.Group();
    R.well.position.set(0, 0.98, 0.485);
    R.well.rotation.x = -0.035;
    R.chest.add(R.well);
    mesh(new T.CylinderGeometry(0.33, 0.33, 0.09, 80), graphite, 0, 0, 0, R.well).rotation.x = PI / 2;
    R.ring = mesh(new T.TorusGeometry(0.335, 0.016, 16, 96), mat("#d9ae62", { metalness: 1, roughness: 0.22, emissive: "#ffc874", emissiveIntensity: 0 }), 0, 0, 0.045, R.well);
    R.neck = new T.Group();
    R.neck.position.y = 1.66;
    R.chest.add(R.neck);
    mesh(new T.CylinderGeometry(0.13, 0.17, 0.42, 40), graphite, 0, 0.12, 0, R.neck);
    [0.06, 0.14, 0.22].forEach((y) => { mesh(new T.TorusGeometry(0.15, 0.01, 8, 48), steel, 0, y, 0, R.neck).rotation.x = PI / 2; });
    R.head = new T.Group();
    R.head.position.y = 0.3;
    R.neck.add(R.head);
    lathe([[0, -0.02], [0.2, 0], [0.33, 0.2], [0.4, 0.55], [0.37, 0.85], [0.22, 1.03], [0, 1.08]], m("head"), 1, 1.12, 0, 0, 0, R.head);
    mesh(new T.SphereGeometry(1, 72, 48, PI / 2 - 1.02, 2.04, 0.92, 1.12), lacquer, 0, 0.56, 0.028, R.head).scale.set(0.405, 0.5, 0.455);
    R.eye = new T.MeshBasicMaterial({ color: new T.Color(0, 0, 0) });
    const eye = mesh(new T.TorusGeometry(0.478, 0.012, 10, 64, 0.62), R.eye, 0, 0.62, 0.028, R.head);
    eye.rotation.set(PI / 2, 0, PI / 2 - 0.31);
    eye.castShadow = false;
    const limb = (len, a, b, mt, p) => lathe([[0, 0], [a * 0.8, -0.02], [a, -len * 0.18], [((a + b) / 2) * 1.04, -len * 0.55], [b, -len * 0.9], [b * 0.7, -len], [0, -len - 0.01]], mt, 1, 1, 0, 0, 0, p);
    const joint = (rad, w, p) => {
      mesh(new T.CylinderGeometry(rad, rad, w, 48), graphite, 0, 0, 0, p).rotation.z = PI / 2;
      [-1, 1].forEach((d) => { mesh(new T.TorusGeometry(rad * 0.72, 0.012, 10, 48), gold, (d * w) / 2, 0, 0, p).rotation.y = PI / 2; });
    };
    R.arms = [-1, 1].map((d) => {
      const side = d < 0 ? "L" : "R", a = new T.Group();
      a.position.set(d * 0.88, 1.3, 0);
      R.chest.add(a);
      mesh(new T.SphereGeometry(0.235, 48, 32), m(`sh${side}`), 0, 0, 0, a);
      const u = new T.Group();
      u.position.y = -0.16;
      a.add(u);
      limb(1, 0.17, 0.135, m(`ua${side}`), u);
      const f = new T.Group();
      f.position.y = -1.27;
      a.add(f);
      joint(0.13, 0.27, f);
      const l = new T.Group();
      l.position.y = -0.1;
      f.add(l);
      limb(0.98, 0.15, 0.095, m(`fa${side}`), l);
      const h = new T.Group();
      h.position.y = -1.14;
      f.add(h);
      mesh(new RB(0.1, 0.26, 0.22, 4, 0.045), graphite, 0, -0.08, 0, h);
      const fingers = [0, 1, 2, 3].map((i) => {
        const k = new T.Group();
        k.position.set(0, -0.2, (i - 1.5) * 0.056);
        h.add(k);
        mesh(new T.CapsuleGeometry(0.023, 0.24 - Math.abs(i - 1.4) * 0.03, 6, 12), graphite, 0, -0.13, 0, k);
        return k;
      });
      const thumb = new T.Group();
      thumb.position.set(-d * 0.02, -0.05, 0.12);
      thumb.rotation.x = -0.55;
      h.add(thumb);
      mesh(new T.CapsuleGeometry(0.026, 0.15, 6, 12), graphite, 0, -0.1, 0, thumb);
      return { a, f, h, fingers };
    });
    R.legs = [-1, 1].map((d) => {
      const side = d < 0 ? "L" : "R", a = new T.Group();
      a.position.set(d * 0.285, -0.22, 0);
      R.hip.add(a);
      limb(1.5, 0.235, 0.165, m(`th${side}`), a);
      const f = new T.Group();
      f.position.y = -1.6;
      a.add(f);
      joint(0.15, 0.3, f);
      const l = new T.Group();
      l.position.y = -0.1;
      f.add(l);
      limb(1.42, 0.175, 0.1, m(`sn${side}`), l);
      mesh(new RB(0.27, 0.17, 0.66, 6, 0.08), graphite, 0, -1.7, 0.12, f);
      return { a, f };
    });
    R.pose = ({ armX = 0, elbow = -0.16, out = 0.07, nod = 0, turn = 0, curl = 0.16, inn = 0 } = {}) => {
      R.arms.forEach((A, i) => {
        const d = i ? 1 : -1;
        A.a.rotation.set(armX, 0, d * out);
        A.f.rotation.set(elbow, 0, -d * inn);
        A.fingers.forEach((k) => (k.rotation.x = -curl));
      });
      R.head.rotation.set(nod, turn, 0);
    };
    R.glow = (k) => { R.eye.color.setRGB(k * 4.2, k * 3.9, k * 3.5); R.ring.material.emissiveIntensity = k * 0.55; };
    // 0 = porcelain, 1 = gold
    R.gild = (part, k) => {
      const q = R.parts[part];
      q.color.set("#efeeeb").lerp(new T.Color("#d9ae62"), k);
      q.metalness = k;
      q.roughness = lerp(0.3, 0.25, k);
      q.clearcoat = 0.55 * (1 - k);
    };
    R.pose();
    return R;
  }

  const plinth = (x, z, height = 4.1, radius = 0.62, parent = scene) => {
    mesh(new T.CylinderGeometry(radius, radius, height, 96), mats.porcelain, x, height / 2, z, parent);
    mesh(new T.CylinderGeometry(radius + 0.012, radius + 0.012, 0.03, 96), gold, x, height - 0.08, z, parent);
  };
  const table = (z, top = 3.11, parent = scene) => {
    mesh(new RB(26, 0.22, 1.5, 6, 0.08), lacquer, 0, top - 0.11, z, parent);
    mesh(new RB(26, 0.03, 1.53, 3, 0.012), gold, 0, top - 0.24, z, parent);
    for (let i = -3; i <= 3; i++) mesh(new RB(0.16, top - 0.25, 1.1, 4, 0.05), graphite, i * 3.4 + 3.3, (top - 0.25) / 2, z, parent);
  };
  const wafer = (radius = 0.5, parent = scene) => mesh(new T.CylinderGeometry(radius, radius, 0.024, 120), mats.wafer, 0, 0, 0, parent);
  // A fine line through points; returns the curve so beads or chips can travel along it.
  const thread = (points, m = steel, radius = 0.022) => {
    const curve = new T.CatmullRomCurve3(points.map((a) => V(...a)), false, "centripetal");
    mesh(new T.TubeGeometry(curve, 140, radius, 14), m);
    return curve;
  };
  const bead = (radius = 0.05, brightness = 0.55) => {
    const o = mesh(new T.SphereGeometry(radius, 24, 16), new T.MeshBasicMaterial({ color: new T.Color(4 * brightness, 3.3 * brightness, 2.1 * brightness) }));
    o.castShadow = false;
    return o;
  };
  // Moves o along a curve at p in 0..1, growing in and out at the ends so loops are seamless.
  const travel = (o, curve, p, lift = 0.03, size = 1) => {
    o.position.copy(curve.getPointAt(p)).y += lift;
    o.scale.setScalar(size * Math.max(0.001, Math.min(1, p * 9, (1 - p) * 9)));
  };

  // Each frame averages N jittered renders: soft shadows, ambient occlusion, depth of field and antialiasing.
  const rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType }), sum = new T.WebGLRenderTarget(W, H, { type: T.FloatType, depthBuffer: false });
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene();
  flat.add(quad);
  const vertexShader = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const add = new T.ShaderMaterial({ uniforms: { t: { value: rt.texture }, k: { value: 1 / N } }, vertexShader, fragmentShader: "uniform sampler2D t;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(6.))*k,1.);}", blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
  const grade = new T.ShaderMaterial({ uniforms: { t: { value: sum.texture }, e: { value: dark ? 1.7 : 1.04 }, f: { value: 0 }, fc: { value: new T.Color(dark ? "#0b0c0e" : "#d9d9da") } }, vertexShader, depthTest: false, fragmentShader: `uniform sampler2D t;uniform float e,f;uniform vec3 fc;varying vec2 u;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
    void main(){vec3 x=texture2D(t,u).rgb*e;vec2 q=u-.5;x*=1.-dot(q,q)*${dark ? ".9" : ".42"};x*=.82;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);x=pow(clamp(x,0.,1.),vec3(1./2.2));x=mix(x,pow(fc,vec3(1./2.2)),f);gl_FragColor=vec4(x+(h(u*917.)-.5)/255.,1.);}` });
  // pos and target are Vector3; aperture blurs whatever is not at the target's distance; fade 0..1 dissolves to the backdrop.
  function shoot(pos, target, aperture = 0.07, fade = 0) {
    r.setRenderTarget(sum);
    r.setClearColor(0, 0);
    r.clear();
    cam.position.copy(pos);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    const right = V().setFromMatrixColumn(cam.matrixWorld, 0), up = V().setFromMatrixColumn(cam.matrixWorld, 1);
    for (let i = 1; i <= N; i++) {
      const h2 = halton(i, 2), h3 = halton(i, 3), a = h2 * 2 * PI, b = Math.sqrt(h3);
      key.target.position.copy(aim);
      key.position.copy(aim).add(V(-7 + Math.cos(a) * b * 3, 11 + Math.sin(a) * b * 2.2, 9 + Math.sin(a) * b * 2.4));
      const z = Math.sqrt(1 - h2 * 0.92), ph = h3 * 2 * PI, q = Math.sqrt(1 - z * z);
      sky.target.position.copy(aim);
      sky.position.copy(aim).add(V(q * Math.cos(ph), z, q * Math.sin(ph)).multiplyScalar(24));
      const la = halton(i, 5) * 2 * PI, lr = Math.sqrt(halton(i, 7)) * aperture;
      cam.position.copy(pos).addScaledVector(right, Math.cos(la) * lr).addScaledVector(up, Math.sin(la) * lr);
      cam.lookAt(target);
      cam.setViewOffset(W, H, h2 - 0.5, h3 - 0.5, W, H);
      r.setRenderTarget(rt);
      r.setClearColor(0, 1);
      r.clear();
      r.render(scene, cam);
      quad.material = add;
      r.autoClear = false;
      r.setRenderTarget(sum);
      r.render(flat, ortho);
      r.autoClear = true;
    }
    cam.clearViewOffset();
    cam.position.copy(pos);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    grade.uniforms.f.value = fade;
    quad.material = grade;
    r.setRenderTarget(null);
    r.render(flat, ortho);
  }

  const text = (html, css) => {
    const e = document.createElement("div");
    e.className = "cap";
    e.style.cssText = css;
    e.innerHTML = html;
    ui.append(e);
    return e;
  };
  // lines: [html, start, end]. Returns a function to call with t every frame.
  const captions = (lines, css = "top:44px") => {
    const els = lines.map(([html]) => text(html, css));
    return (t) => lines.forEach(([, a, b], i) => { els[i].style.opacity = ease(seg(t, a, a + 0.9)) * (1 - ease(seg(t, b - 0.6, b))); });
  };
  // A label pinned to a point in the scene. Returns a function to call after shoot(), with .el to fade it and .at to move it.
  const label = (html, at, css = "") => {
    const e = document.createElement("div");
    e.className = "lab";
    e.innerHTML = html;
    e.style.cssText = css;
    ui.append(e);
    const place = () => { const v = at.clone().project(cam); e.style.left = `${(v.x + 1) * 400}px`; e.style.top = `${(1 - v.y) * 300}px`; };
    return Object.assign(place, { el: e, at });
  };

  return { scene, cam, aim, mats, mat, mesh, lathe, chip, robot, plinth, table, wafer, thread, bead, travel, shoot, text, captions, label, ui };
}

// scenes: { 1: { D, poster, setup() -> draw(t) }, ... }
export async function run(scenes) {
  const chosen = scenes[new URLSearchParams(location.search).get("scene") ?? 1];
  await Promise.all([document.fonts.load('500 40px "Playfair Display Variable"'), document.fonts.load('500 17px "Inter Variable"')]);
  const draw = chosen.setup();
  draw(0);
  Object.assign(window, { D: chosen.D, poster: chosen.poster ?? 0, seek: draw, ready: true });
}
