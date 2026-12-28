import {
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { CruiseRoute } from '@/types/models';
import bay from './bay.json';
import xl from './xl.json';

/**
 * 3D của cả website: một renderer duy nhất cho mọi cảnh (cửa hang, bản đồ vịnh, hoàng hôn, ảnh có chiều sâu).
 * Mỗi cảnh vẽ vào canvas 2D riêng và chỉ vẽ khi đang nằm trong màn hình.
 * File này nặng (three.js) nên chỉ được nạp bằng import() từ scene3d.tsx.
 */

const ASSET = `${import.meta.env.BASE_URL}images/`;
/** Ảnh có bản rộng tới 2560px trong images/xl (tạo từ bản gốc, cùng khung với bản 1600 để khớp bản đồ độ sâu) */
const HAS_XL = new Set<string>(xl);
/** tan(nửa góc nhìn dọc) của ảnh gốc */
const T = 0.325;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);

const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

interface View {
  el: HTMLCanvasElement;
  scene: Scene;
  cam: PerspectiveCamera;
  frame: (t: number, aspect: number, cw: number, ch: number) => void;
  onLive: () => void;
  ctx: CanvasRenderingContext2D;
  on: boolean;
  shown: boolean;
  w: number;
  h: number;
}
type Built = Pick<View, 'scene' | 'cam' | 'frame'>;

export interface Mounted {
  remove: () => void;
}
export interface MountedBay extends Mounted {
  /** Đưa máy quay về khung nhìn trọn tuyến; null thì về `at` hoặc toàn vịnh */
  focus: (route: CruiseRoute | null) => void;
  /** Bay tới một ghim (khoá trong bay.json) hoặc một toạ độ trên bản đồ */
  look: (pin: string | BayPoint) => void;
  orbit: (angle: number, zoom: number) => void;
}

/** Toạ độ 0..1 trên bản đồ vịnh, lấy bằng bayPoint() */
export type BayPoint = [number, number];
export interface BayOptions {
  /** Màn rộng có bảng nội dung 392px bên trái: dành chỗ trống cho nó (mặc định có) */
  panel?: boolean;
  /** Không có tuyến: nhìn thẳng vào toạ độ này. Bỏ trống thì lùi ra cho thấy cả ba vùng vịnh (màn hẹp: Hạ Long và Lan Hạ) */
  at?: BayPoint;
  /** Không có tuyến: lùi máy vừa đủ để thấy hết các điểm này (đi kèm `at` là tâm của chúng) */
  fit?: BayPoint[];
}

export class Stage {
  private renderer: WebGLRenderer;
  private views: View[] = [];
  private io: IntersectionObserver;
  private raf = 0;
  private dirty = true;
  private motion: boolean;
  /** Mật độ điểm ảnh tối đa, lúc đang cuộn và lúc trang đứng yên */
  private readonly full: number;
  private dpr: number;
  private rest: number;
  private scrolled = -1e4;
  private raises = 0;
  private buf = { w: 0, h: 0 };
  private prev = 0;
  private frames = 0;
  private slow = 0;
  /** Vị trí chuột đã làm mượt (px, py) và đích (tx, ty), trong khoảng -1..1 */
  private mouse = { px: 0, py: 0, tx: 0, ty: 0 };
  private readonly small = Math.min(innerWidth, innerHeight) < 600;
  /** Khung hình rộng hơn 1600 điểm ảnh thật: nạp bộ ảnh nét cao, các máy khác giữ bộ nhẹ */
  private readonly fine: boolean;
  private off = new AbortController();

  constructor(motion: boolean, onLost: () => void) {
    this.motion = motion;
    this.full = Math.min(devicePixelRatio || 1, this.small ? 1.6 : 1.75);
    this.dpr = this.rest = this.full;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0, 0);
    this.fine = !this.small && innerWidth * this.dpr > 1600 && this.renderer.capabilities.maxTextureSize >= 4096;
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const v = this.views.find((x) => x.el === e.target);
          if (v) v.on = e.isIntersecting && e.intersectionRatio > 0.004;
        }
        this.dirty = true;
      },
      { threshold: [0, 0.005, 0.02] },
    );
    const opt = { passive: true, signal: this.off.signal };
    addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        this.mouse.tx = (e.clientX / innerWidth) * 2 - 1;
        this.mouse.ty = (e.clientY / innerHeight) * 2 - 1;
      },
      opt,
    );
    const mark = () => (this.dirty = true);
    addEventListener(
      'scroll',
      () => {
        this.scrolled = performance.now();
        this.dirty = true;
      },
      opt,
    );
    addEventListener('resize', mark, opt);
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        onLost();
      },
      { signal: this.off.signal },
    );
    this.raf = requestAnimationFrame(this.tick);
  }

  setMotion(on: boolean) {
    this.motion = on;
    this.dirty = true;
  }

  dispose() {
    this.off.abort();
    cancelAnimationFrame(this.raf);
    this.io.disconnect();
    for (const v of [...this.views]) this.drop(v);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /* ============================== Vòng lặp ============================== */
  private tick = (ms: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden) return;
    const live = this.views.filter((v) => v.on);
    if (!live.length || (!this.motion && !this.dirty)) return;
    this.dirty = false;
    const t = this.motion ? ms / 1000 : 4;
    const m = this.mouse;
    m.px = lerp(m.px, this.motion ? m.tx : 0, 0.055);
    m.py = lerp(m.py, this.motion ? m.ty : 0, 0.055);
    this.adapt(ms);

    const dpr = this.motion && ms - this.scrolled < 350 ? this.dpr : this.rest;
    let mw = 0;
    let mh = 0;
    for (const v of live) {
      v.w = Math.round(v.el.clientWidth * dpr);
      v.h = Math.round(v.el.clientHeight * dpr);
      mw = Math.max(mw, v.w);
      mh = Math.max(mh, v.h);
    }
    if (mw > this.buf.w || mh > this.buf.h || mw < this.buf.w * 0.7) {
      this.buf = { w: mw, h: mh };
      this.renderer.setSize(mw, mh, false);
    }
    const r = this.renderer;
    for (const v of live) {
      if (!v.w || !v.h) continue;
      if (v.el.width !== v.w || v.el.height !== v.h) {
        v.el.width = v.w;
        v.el.height = v.h;
      }
      const cw = v.el.clientWidth;
      const ch = v.el.clientHeight;
      v.frame(t, cw / ch, cw, ch);
      r.setViewport(0, 0, v.w, v.h);
      r.setScissor(0, 0, v.w, v.h);
      r.setScissorTest(true);
      r.clear();
      r.render(v.scene, v.cam);
      v.ctx.clearRect(0, 0, v.w, v.h);
      v.ctx.drawImage(r.domElement, 0, this.buf.h - v.h, v.w, v.h, 0, 0, v.w, v.h);
      if (!v.shown) {
        v.shown = true;
        v.onLive();
      }
    }
  };

  /** Máy yếu: hạ dần độ phân giải khi quá nửa số khung hình bị chậm, đứng yên thì không thấp hơn màn hình thường; hết chậm thì nâng lại. */
  private adapt(ms: number) {
    const dt = ms - this.prev;
    this.prev = ms;
    if (!this.motion || dt >= 200) return;
    this.frames++;
    if (dt > 30) this.slow++;
    if (this.frames < 90) return;
    if (this.slow > 45) {
      this.dpr = Math.max(Math.min(0.8, this.full), this.dpr * 0.78);
      this.rest = Math.max(Math.min(1, this.full), this.rest * 0.78);
    } else if (this.slow < 6 && this.dpr < this.full && this.raises < 4) {
      this.raises++;
      this.dpr = Math.min(this.full, this.dpr / 0.78);
      this.rest = Math.min(this.full, this.rest / 0.78);
    }
    this.frames = this.slow = 0;
  }

  private add(el: HTMLCanvasElement, built: Built, onLive: () => void): Mounted {
    const ctx = el.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không cấp canvas 2D');
    const v: View = { el, ...built, onLive, ctx, on: false, shown: false, w: 0, h: 0 };
    this.views.push(v);
    this.io.observe(el);
    return { remove: () => this.drop(v) };
  }

  private drop(v: View) {
    if (!this.views.includes(v)) return;
    this.views = this.views.filter((x) => x !== v);
    this.io.unobserve(v.el);
    v.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      const mat = o.material as ShaderMaterial | MeshBasicMaterial;
      if (mat instanceof ShaderMaterial) for (const u of Object.values(mat.uniforms)) if (u.value instanceof Texture) u.value.dispose();
      mat.dispose();
    });
  }

  private async tex(name: string, aniso = 1): Promise<Texture> {
    const img = new Image();
    img.src = `${ASSET}${name}.webp`;
    await img.decode();
    const t = new Texture(img);
    t.minFilter = LinearFilter;
    t.generateMipmaps = false;
    if (aniso > 1) {
      t.generateMipmaps = true;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = Math.min(aniso, this.renderer.capabilities.getMaxAnisotropy());
    }
    t.needsUpdate = true;
    return t;
  }

  /* ============================== Ảnh thật + bản đồ độ sâu = lưới 3D ============================== */
  private photoMesh(map: Texture, dm: Texture, aspect: number, near: number, far: number, mist: number) {
    const geo = new PlaneGeometry(2, 2, this.small ? 150 : 260, this.small ? 110 : 180);
    const mat = new ShaderMaterial({
      uniforms: { map: { value: map }, dm: { value: dm }, t: { value: 0 }, mist: { value: mist } },
      vertexShader: `uniform sampler2D dm; varying vec2 u; varying float vd;
        void main(){ vec2 p=position.xy*1.05; u=p*.5+.5; vd=texture2D(dm,clamp(u,.002,.998)).r;
          float dist=1./mix(${(1 / far).toFixed(5)},${(1 / near).toFixed(5)},vd);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(vec3(p.x*${(aspect * T).toFixed(5)},p.y*${T},-1.)*dist,1.); }`,
      fragmentShader: `uniform sampler2D map,dm; uniform float t,mist; varying vec2 u; varying float vd; ${NOISE}
        void main(){ vec2 c=clamp(u,.001,.999); float w=texture2D(dm,c).g, z=1./(vd+.12);
          vec2 o=vec2(0.); float gl=0.;
          if(w>.004){ vec2 q=vec2(c.x*26.*z*.35,z*9.); float a=vn(q*1.7+vec2(t*.35,t*.9))-.5, b=vn(q*3.1-vec2(t*.5,t*.6))-.5;
            o=w*vec2(a*.0055+b*.003,b*.004)*(.35+vd);
            gl=smoothstep(.72,.98,vn(q*vec2(5.,2.6)+vec2(t*.8,-t*1.1)))*smoothstep(.45,.75,vn(q*.6+t*.12)); }
          vec3 col=texture2D(map,clamp(c+o,.001,.999),-.6).rgb;
          col+=w*gl*vec3(.085,.09,.08);
          float band=smoothstep(.30,.42,c.y)*(1.-smoothstep(.46,.74,c.y))*(1.-smoothstep(.16,.5,vd));
          float f=band*mist; if(f>.004) f*=smoothstep(.42,.85,fbm(vec2(c.x*3.2-t*.022,c.y*7.+t*.008)));
          gl_FragColor=vec4(mix(col,vec3(.93,.965,.955),f),1.); }`,
    });
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    return mesh;
  }

  /* ============================== 1. Cửa hang ============================== */
  async hero(el: HTMLCanvasElement, dom: { wrap: HTMLElement; head: HTMLElement; dock: HTMLElement }, onLive: () => void): Promise<Mounted> {
    const A = 1600 / 1067;
    const NEAR = 2.5;
    const FAR = 9.5;
    const xl = this.fine ? '-xl' : '';
    const [bg, dm, boat, cave] = await Promise.all([`hero-bg${xl}`, 'hero-depth', `hero-boat${xl}`, `hero-cave${xl}`].map((n) => this.tex(`home3d/${n}`, n === 'hero-depth' ? 1 : 4)));
    const scene = new Scene();
    const cam = new PerspectiveCamera(36, 1, 0.02, 40);
    const back = this.photoMesh(bg, dm, A, NEAR, FAR, 0.75);
    const hull = 1 / lerp(1 / FAR, 1 / NEAR, 0.548);
    const ship = plate(boat, [0.275, 0.45923, 0.7, 0.81537], hull, hull, A, true);
    const mouth = plate(cave, [-0.62, -0.42, 1.62, 1.42], 1.02, 1.42, A, false);
    [back, ship, mouth].forEach((x, i) => (x.renderOrder = i));
    ship.material.depthTest = mouth.material.depthTest = false;
    scene.add(back, ship, mouth);

    // Khoảng trống giữa tiêu đề và ô tìm kiếm (tính theo chiều cao khung), dùng để canh cửa hang trên màn dọc
    let gap: [number, number] | null = null;
    const measure = (ch: number): [number, number] => {
      const box = el.getBoundingClientRect();
      const top = dom.head.getBoundingClientRect().bottom - box.top;
      const bottom = dom.dock.getBoundingClientRect().top - box.top;
      return [top / ch, Math.max(bottom, top + 120) / ch];
    };

    const frame: View['frame'] = (t, asp, _cw, ch) => {
      const r = dom.wrap.getBoundingClientRect();
      const p = this.motion ? clamp(-r.top / Math.max(1, r.height - innerHeight)) : 0;
      const tall = asp < 0.9;
      const near = 0.36;
      const out = ease(clamp(p / 0.5));
      const go = ease(clamp((p - 0.12) / 0.88));
      const z = lerp(near, tall ? -0.42 : -0.92, go);
      const open = (T * 1.2) / (1.2 + near);
      let start = open / 0.8;
      let rise = 0.12;
      const now = measure(ch);
      // Khung càng dẹt thuyền càng thấp: nâng cảnh để thân thuyền nằm trên ô tìm kiếm
      let end = clamp(2 * (0.515 + 0.245 * asp - now[1]), 0.27, 0.56);
      if (tall) {
        gap = gap && this.motion ? [lerp(gap[0], now[0], 0.12), lerp(gap[1], now[1], 0.12)] : now;
        const top = gap[0] + 14 / ch;
        const bottom = gap[1] + 34 / ch;
        start = Math.max((open * A) / 1.32 / asp, open / (bottom - top));
        rise = 1 - (top + bottom);
        end = 0.34 + Math.max(0, 0.64 - gap[1]) * 1.6;
      }
      let tv = lerp(start, tall ? 0.36 : 0.315, out);
      if (z < 0.06) tv = Math.min(tv, (0.95 * T * FAR) / (FAR + z), (0.95 * T * A * FAR) / (FAR + z) / asp);
      const m = this.mouse;
      cam.position.set(m.px * 0.075, -m.py * 0.04 + (this.motion ? Math.sin(t * 0.5) * 0.004 : 0), z);
      cam.rotation.set(m.py * 0.012, -m.px * 0.02, 0);
      lens(cam, tv, asp, tall ? 0 : lerp(Math.min(0.34, 0.2 * asp), 0, out), lerp(rise, end, out));
      back.material.uniforms.t.value = ship.material.uniforms.t.value = t;
      back.material.uniforms.mist.value = lerp(0.75, 0.15, go); // ra gần vách đá thì sương tan, vách và buồm hiện rõ
      dom.wrap.style.setProperty('--p', p.toFixed(4));
    };
    return this.add(el, { scene, cam, frame }, onLive);
  }

  /* ============================== 2. Bản đồ vịnh từ dữ liệu độ cao thật ============================== */
  async bay(el: HTMLCanvasElement, dom: { pins: HTMLElement }, first: CruiseRoute | null, onLive: () => void, opts: BayOptions = {}): Promise<MountedBay> {
    const small = this.small;
    const HEIGHT_MAX = 480;
    const W = bay.widthKm / 5.3;
    const D = W / bay.aspect;
    /** Mét ngoài đời -> đơn vị cảnh, nhân 3,1 lần cho dễ thấy */
    const LIFT = (W / (bay.widthKm * 1000)) * 3.1;
    const [hm, col] = await Promise.all([this.tex('home3d/bay-height'), this.tex(small ? 'home3d/bay-2k' : 'home3d/bay-4k', 8)]);
    const scene = new Scene();
    const cam = new PerspectiveCamera(38, 1, 0.02, 40);
    const uni = {
      hm: { value: hm },
      col: { value: col },
      t: { value: 0 },
      fd: { value: 3 },
      off: { value: new Vector2() },
      span: { value: new Vector2(2.3, 1.9) },
      sun: { value: new Vector3(-0.83, 0.36, 0.42).normalize() },
      eye: { value: cam.position },
    };
    // inner: ô lưới dày đi theo máy quay; outer: phần còn lại của vịnh, lưới thưa
    const land = (inner: boolean) =>
      new ShaderMaterial({
        uniforms: uni,
        side: DoubleSide,
        vertexShader: `uniform sampler2D hm; uniform vec2 off; varying vec2 u; varying vec3 w; varying float hh;
          void main(){ vec2 p=position.xz${inner ? '+off' : ''}; u=vec2(p.x/${W.toFixed(4)}+.5,.5-p.y/${D.toFixed(4)});
            float s=texture2D(hm,u).r; hh=s*s*${HEIGHT_MAX.toFixed(1)}; w=vec3(p.x,hh*${LIFT.toFixed(7)}${inner ? '' : '-.0015'},p.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader: `uniform sampler2D hm,col; uniform vec2 off,span; uniform float t,fd; uniform vec3 sun,eye; varying vec2 u; varying vec3 w; varying float hh; ${NOISE}
          void main(){ ${inner ? '' : 'vec2 q=abs(w.xz-off); if(q.x<span.x-.03&&q.y<span.y-.03) discard;'}
            if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) discard;
            vec3 c=texture2D(col,u).rgb; vec4 h=texture2D(hm,u); float sh=h.g*h.g*2500.; vec3 V=normalize(eye-w); float far=length(eye-w);
            float sea=smoothstep(4.,26.,sh)*(1.-smoothstep(1.,5.,hh));
            vec3 rock=c*(.93+.22*vn(w.xz*260.+hh*.05));
            vec2 g=w.xz*46.; float k=1./(1.+far*.55);
            float n1=vn(g+vec2(t*.5,t*.3)),n2=vn(g.yx*1.7-vec2(t*.4,-t*.2)),n3=vn(g*3.3+t); vec3 N=normalize(vec3((n1-n2)*.16*k+(n3-.5)*.10*k,1.,(n2+n3-1.)*.12*k));
            vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(V,N),0.),4.);
            vec3 deep=c*mix(vec3(1.02,1.10,1.06),vec3(.60,.74,.82),smoothstep(0.,620.,sh));
            vec3 water=mix(deep,vec3(.80,.72,.63),fr*.62)+vec3(1.,.80,.55)*(pow(max(dot(R,sun),0.),90.)*.55+pow(max(dot(R,sun),0.),9.)*.13);
            float foam=smoothstep(60.,8.,sh)*smoothstep(.45,.8,n3)*.28; water+=foam;
            vec3 o=mix(rock,water,sea);
            float e=min(min(u.x,1.-u.x),min(u.y,1.-u.y)); float fog=1.-exp(-pow(max(far/fd-1.02,0.)*.92,1.7)); fog=max(fog,1.-smoothstep(0.,.07,e));
            gl_FragColor=vec4(mix(o,vec3(.925,.80,.665),clamp(fog,0.,1.)),1.); }`,
      });
    const grid = (w: number, d: number, nx: number, nz: number) => new PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
    const outer = new Mesh(grid(W, D, small ? 180 : 250, small ? 130 : 185), land(false));
    const inner = new Mesh(grid(4.6, 3.8, small ? 270 : 440, small ? 224 : 364), land(true));
    outer.frustumCulled = inner.frustumCulled = false;
    scene.add(outer, inner);
    const toWorld = ([u, v]: number[], y = 0) => new Vector3((u - 0.5) * W, y, (v - 0.5) * D);

    // Lộ trình
    const lineU = { t: uni.t, w: { value: 0.01 }, prog: { value: 1 } };
    const lines = {} as Record<CruiseRoute, { mesh: Mesh; curve: CatmullRomCurve3; pts: Vector3[] }>;
    for (const [key, r] of Object.entries(bay.routes)) {
      const curve = new CatmullRomCurve3(r.pts.map((p) => toWorld(p, 0.006)));
      const mesh = new Mesh(ribbon(curve), dashes(lineU, r.km));
      mesh.visible = false;
      mesh.renderOrder = 3;
      mesh.frustumCulled = false;
      scene.add(mesh);
      lines[key as CruiseRoute] = { mesh, curve, pts: r.pts.map((p) => toWorld(p)) };
    }
    const ship = sailboat();
    scene.add(ship);

    /** Màn hẹp chỉ hiện điểm dừng của tuyến để các nhãn không đè nhau */
    const STOPS: Record<CruiseRoute, string[]> = { 'ha-long': ['tc', 'ss', 'tt'], 'lan-ha': ['tc', 'lh'], 'bai-tu-long': ['tc', 'btl'] };
    const AZIMUTH: Record<CruiseRoute, number> = { 'ha-long': 0.62, 'lan-ha': 0.5, 'bai-tu-long': -0.78 };
    const cur = { x: 0, z: 0, d: 3, az: 0.5, el: 0.56, dAz: 0, dZoom: 1 };
    const goal = { ...cur };
    let route = first;
    let refit = true;
    let snap = true;
    let dims = '';
    let prog = 0;
    let sailAt = 0;
    let last = 0;
    let sway = 0;

    const place = (o: { x: number; z: number; d: number; az: number; el: number }, asp: number, wide: boolean) => {
      cam.position.set(o.x + Math.sin(o.az) * Math.cos(o.el) * o.d, 0.02 + Math.sin(o.el) * o.d, o.z + Math.cos(o.az) * Math.cos(o.el) * o.d);
      cam.lookAt(o.x, 0.02, o.z);
      lens(cam, 0.345, asp, wide ? 0.3 : 0, wide ? 0.1 : 0.08);
      cam.updateMatrixWorld();
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    };
    const v3 = new Vector3();
    const screen = (p: Vector3, cw: number, ch: number) => {
      v3.copy(p).project(cam);
      return { x: (v3.x * 0.5 + 0.5) * cw, y: (-v3.y * 0.5 + 0.5) * ch, ahead: v3.z < 1 };
    };
    /** Mép phải của bảng chọn: rộng 392px, canh theo khung nội dung 1376px như .home-map-panel và .list-map-panel */
    const panelEdge = (cw: number) => Math.max(24, (cw - 1376) / 2) + 392;
    /** Lùi máy đến khi cả tuyến lọt vào vùng trống bên cạnh bảng chọn. */
    /** Màn hẹp không đủ chỗ cho Bái Tử Long: lùi xa tới đó sẽ lộ mép bản đồ */
    const WHOLE = innerWidth < 700 ? (['tc', 'tt', 'lh'] as const) : (['tc', 'tt', 'lh', 'btl'] as const);
    const whole = (opts.fit ?? WHOLE.map((k) => bay.uv[k])).map((p) => toWorld(p));
    const fit = (asp: number, cw: number, ch: number, wide: boolean) => {
      if (!route && opts.at && !opts.fit) return;
      const pts = route ? lines[route].pts : whole;
      const box = wide ? [panelEdge(cw) + 84, cw - 150, 175, ch - 90] : cw > 900 ? [120, cw - 160, 130, ch - 90] : [78, cw - 78, Math.min(150, ch * 0.38), ch - 100];
      for (let i = 0; i < 40; i++) {
        place(goal, asp, wide);
        const at = pts.map((p) => screen(p, cw, ch));
        const xs = at.map((p) => p.x);
        const ys = at.map((p) => p.y);
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        const px = (2 * 0.345 * goal.d) / ch;
        const dx = ((x0 + x1) / 2 - (box[0] + box[1]) / 2) * px * 0.7;
        const dy = (((y0 + y1) / 2 - (box[2] + box[3]) / 2) * px * 0.7) / Math.sin(goal.el);
        goal.x += Math.cos(goal.az) * dx + Math.sin(goal.az) * dy;
        goal.z += -Math.sin(goal.az) * dx + Math.cos(goal.az) * dy;
        goal.d = clamp(goal.d * (1 + (Math.max((x1 - x0) / (box[1] - box[0]), (y1 - y0) / (box[3] - box[2])) - 1) * 0.5), 2.2, 14);
      }
    };
    const aim = () => {
      if (route) {
        const { pts } = lines[route];
        const mid = pts.reduce((s, p) => s.add(p), new Vector3()).divideScalar(pts.length);
        Object.assign(goal, { x: mid.x, z: mid.z, d: 4, az: AZIMUTH[route], el: 0.55, dAz: 0, dZoom: 1 });
      } else {
        const p = toWorld(opts.at ?? [0.55, 0.36]);
        const view = opts.at ? { az: 0.42, el: 0.46 } : innerWidth < 700 ? { az: 0.5, el: 0.55 } : { az: 0.12, el: 0.66 };
        Object.assign(goal, { x: p.x, z: p.z, d: innerWidth < 700 ? 2.6 : 2.3, ...view, dAz: 0, dZoom: 1 });
      }
      refit = true;
      this.dirty = true;
    };
    const focus = (r: CruiseRoute | null) => {
      route = r;
      prog = this.motion ? 0 : 1;
      sailAt = 0;
      for (const [k, l] of Object.entries(lines)) l.mesh.visible = k === r;
      aim();
    };
    const settle = () => {
      if (!this.motion) Object.assign(cur, goal);
      this.dirty = true;
    };
    const pins = [...dom.pins.querySelectorAll<HTMLElement>('[data-at]')].map((node) => {
      const at = node.dataset.at as keyof typeof bay.uv;
      const uv = node.dataset.uv?.split(',').map(Number) ?? bay.uv[at];
      return { node, at, own: !!node.dataset.uv, pos: toWorld(uv, Number(node.dataset.h) || 0.05) };
    });
    focus(first);

    const frame: View['frame'] = (t, asp, cw, ch) => {
      const dt = clamp(t - last, 0, 0.1);
      last = t;
      const roomy = cw > 900;
      const wide = roomy && opts.panel !== false;
      if (!dom.pins.matches(':hover,:focus-within')) sway += dt;
      if (dims !== `${cw}x${ch}`) {
        if (dims) aim();
        dims = `${cw}x${ch}`;
      }
      if (refit) {
        fit(asp, cw, ch, wide);
        refit = false;
        if (snap || !this.motion) Object.assign(cur, goal);
        snap = false;
      }
      const k = this.motion ? 1 - Math.pow(0.02, dt) : 1;
      for (const n of Object.keys(cur) as (keyof typeof cur)[]) cur[n] = lerp(cur[n], goal[n], k);
      const d = cur.d * cur.dZoom;
      place({ x: cur.x, z: cur.z, el: cur.el, az: cur.az + cur.dAz + (this.motion ? Math.sin(sway * 0.12) * 0.05 : 0), d }, asp, wide);

      const step = 4.6 / (small ? 270 : 440);
      uni.off.value.set(Math.round(cur.x / step) * step, Math.round(cur.z / step) * step);
      uni.t.value = t;
      uni.fd.value = d;
      prog = this.motion ? Math.min(1, prog + dt / 2.2) : 1;
      lineU.prog.value = ease(prog);
      lineU.w.value = 0.0036 * d * (wide ? 1 : 1.3);

      ship.visible = !!route;
      if (route) {
        if (this.motion) sailAt = (sailAt + dt / (bay.routes[route].km * 1.1)) % 1;
        const q = Math.min(sailAt, ease(prog));
        const heading = lines[route].curve.getTangentAt(q);
        ship.position.copy(lines[route].curve.getPointAt(q));
        ship.rotation.y = Math.atan2(heading.x, heading.z);
        ship.scale.setScalar(0.0125 * d);
      }

      for (const { node, at, own, pos } of pins) {
        const { x, y, ahead } = screen(pos, cw, ch);
        const mine = own || (!route ? !!opts.at || (WHOLE as readonly string[]).includes(at) : roomy ? route === 'ha-long' || at !== 'ss' : STOPS[route].includes(at));
        const on = ahead && mine && x > (wide ? panelEdge(cw) + 58 : 30) && x < cw - 30 && y > 90 && y < ch - 30;
        // Nhãn riêng của trang luôn nằm trọn trong khung: đẩy nhãn vào, chân ghim vẫn đúng chỗ
        const half = own ? node.offsetWidth / 2 + 10 : 0;
        const right = cw - half - (wide ? 72 : 0); // chừa cột nút điều khiển
        const shift = own ? clamp(x, Math.min((wide ? panelEdge(cw) : 0) + half, right), right) - x : 0;
        if (own) node.style.setProperty('--shift', `${shift.toFixed(1)}px`);
        node.style.transform = `translate(${(x + shift).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,calc(-100% - var(--stem)))`;
        node.dataset.off = String(!on);
        node.tabIndex = on ? 0 : -1;
      }
    };
    const mounted = this.add(el, { scene, cam, frame }, onLive);
    return {
      ...mounted,
      focus,
      look: (pin) => {
        const p = toWorld(typeof pin === 'string' ? bay.uv[pin as keyof typeof bay.uv] : pin);
        refit = false;
        Object.assign(goal, { x: p.x, z: p.z, d: innerWidth < 700 ? 2.4 : 1.9, dAz: 0, dZoom: 1 });
        settle();
      },
      orbit: (angle, zoom) => {
        goal.dAz = clamp(goal.dAz + angle, -1.1, 1.1);
        goal.dZoom = clamp(goal.dZoom * zoom, 0.55, 1.5);
        settle();
      },
    };
  }

  /* ============================== 3. Hoàng hôn ============================== */
  async sunset(el: HTMLCanvasElement, onLive: () => void): Promise<Mounted> {
    const A = 4 / 3;
    const FAR = 9;
    const [map, dm] = await Promise.all([this.tex(this.fine ? 'home3d/sunset-xl' : 'cruise-sunset-1600', 4), this.tex('home3d/sunset-depth')]);
    const scene = new Scene();
    const cam = new PerspectiveCamera(36, 1, 0.02, 40);
    const mesh = this.photoMesh(map, dm, A, 2.3, FAR, 0);
    scene.add(mesh);
    const frame: View['frame'] = (t, asp) => {
      const r = el.getBoundingClientRect();
      const p = this.motion ? clamp((innerHeight - r.top) / (innerHeight + r.height)) : 0.5;
      const z = lerp(-0.02, -0.75, p);
      cam.position.set(this.mouse.px * 0.09 + (this.motion ? Math.sin(t * 0.16) * 0.05 : 0), 0, z);
      cam.rotation.set(0, -this.mouse.px * 0.012, 0);
      const cover = (0.9 * T * FAR) / (FAR + z);
      lens(cam, Math.min(cover, (cover * A) / asp), asp, asp < 0.9 ? 0.36 : 0, asp > 1.2 ? 0.14 : 0.2);
      mesh.material.uniforms.t.value = t;
    };
    return this.add(el, { scene, cam, frame }, onLive);
  }

  /* ============================== 4. Ảnh thật có chiều sâu, dùng cho đầu trang và ảnh lớn ============================== */
  /** id: ảnh trong thư viện đã có bản đồ độ sâu; focus: điểm giữ lại khi khung cắt ảnh, trùng object-position của ảnh tĩnh */
  async relief(el: HTMLCanvasElement, photo: { id: string; aspect: number; focus: [number, number] }, onLive: () => void): Promise<Mounted> {
    const A = photo.aspect;
    const FAR = 9;
    // Chiều rộng ảnh cần có để phủ kín khung mà không phải phóng to
    const need = Math.max(el.clientWidth, el.clientHeight * A) * this.full;
    const file = this.small ? `${photo.id}-960` : need > 1600 && HAS_XL.has(photo.id) ? `xl/${photo.id}` : `${photo.id}-1600`;
    const [map, dm] = await Promise.all([this.tex(file, 4), this.tex(`depth/${photo.id}`)]);
    const scene = new Scene();
    const cam = new PerspectiveCamera(36, 1, 0.02, 40);
    const mesh = this.photoMesh(map, dm, A, 2.4, FAR, 0);
    scene.add(mesh);
    const frame: View['frame'] = (t, asp) => {
      const r = el.getBoundingClientRect();
      const first = r.top + scrollY < 200;
      const p = !this.motion ? 0 : first ? clamp(-r.top / r.height) : clamp((innerHeight - r.top) / (innerHeight + r.height));
      const z = lerp(-0.02, first ? -0.8 : -0.6, p);
      cam.position.set(this.mouse.px * 0.085 + (this.motion ? Math.sin(t * 0.16) * 0.045 : 0), -this.mouse.py * 0.03, z);
      cam.rotation.set(0, -this.mouse.px * 0.012, 0);
      const cover = (0.93 * T * FAR) / (FAR + z);
      const tv = Math.min(cover, (cover * A) / asp);
      const spare = [(cover * A) / (tv * asp) - 1, cover / tv - 1];
      lens(cam, tv, asp, (0.5 - photo.focus[0]) * 2 * spare[0], (photo.focus[1] - 0.5) * 2 * spare[1]);
      mesh.material.uniforms.t.value = t;
    };
    return this.add(el, { scene, cam, frame }, onLive);
  }
}

/** Dịch ống kính để chừa chỗ cho chữ mà không làm méo phối cảnh. */
function lens(cam: PerspectiveCamera, tanV: number, aspect: number, sx = 0, sy = 0) {
  cam.fov = (Math.atan(tanV) * 360) / Math.PI;
  cam.aspect = aspect;
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8] = -sx;
  cam.projectionMatrix.elements[9] = -sy;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

/** Mảng ảnh có alpha, đặt đúng tia nhìn của ảnh gốc. */
function plate(map: Texture, [x0, y0, x1, y1]: number[], distL: number, distR: number, aspect: number, sway: boolean) {
  map.premultiplyAlpha = true; // mép buồm và mép hang không bị viền tối khi thu nhỏ ảnh
  const mat = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { map: { value: map }, t: { value: 0 } },
    vertexShader: `uniform float t; varying vec2 u; void main(){ u=uv;
      vec2 f=vec2(mix(${x0.toFixed(4)},${x1.toFixed(4)},uv.x),mix(${y1.toFixed(4)},${y0.toFixed(4)},uv.y));
      vec2 p=vec2(f.x*2.-1.,1.-f.y*2.);
      ${sway ? 'float k=sin(t*.75)*.0045; p+=vec2(-(p.y+.55)*k*1.4, p.x*k*.5+sin(t*1.05)*.0022);' : ''}
      float d=mix(${distL.toFixed(3)},${distR.toFixed(3)},smoothstep(0.,1.,f.x));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(vec3(p.x*${(aspect * T).toFixed(5)},p.y*${T},-1.)*d,1.); }`,
    fragmentShader: 'uniform sampler2D map; varying vec2 u; void main(){ gl_FragColor=texture2D(map,u); }',
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1, 24, 12), mat);
  mesh.frustumCulled = false;
  return mesh;
}

function ribbon(curve: CatmullRomCurve3, n = 260): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = curve.getPointAt(i / n);
    const d = curve.getTangentAt(i / n);
    for (const s of [-1, 1]) {
      pos.push(a.x, a.y, a.z);
      side.push(-d.z * s, d.x * s);
      uv.push(i / n, s);
    }
    const j = i * 2;
    if (i < n) index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('side', new Float32BufferAttribute(side, 2));
  g.setIndex(index);
  return g;
}

function dashes(shared: Record<string, { value: number }>, km: number) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...shared, len: { value: km } },
    vertexShader: 'attribute vec2 side; uniform float w; varying vec2 u; void main(){ u=uv; vec3 p=position; p.xz+=side*w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `uniform float t,prog,len; varying vec2 u; void main(){ if(u.x>prog) discard;
      float d=smoothstep(.62,.56,fract(u.x*len*1.15-t*.55)); float e=smoothstep(1.,.6,abs(u.y)); gl_FragColor=vec4(1.,.97,.9,e*mix(.28,1.,d)); }`,
  });
}

/** Thuyền trên lộ trình: thân trắng, một cánh buồm nâu cam. */
function sailboat(): Group {
  const hull = new Shape();
  hull.moveTo(0, 1.5);
  hull.quadraticCurveTo(0.5, 0.8, 0.45, -1);
  hull.lineTo(-0.45, -1);
  hull.quadraticCurveTo(-0.5, 0.8, 0, 1.5);
  const body = new ExtrudeGeometry(hull, { depth: 0.35, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.35, 0);
  const sail = new BufferGeometry();
  sail.setAttribute('position', new Float32BufferAttribute([0, 0.35, 0.75, 0, 2.5, 0.2, 0, 0.35, -0.75], 3));
  const g = new Group();
  g.add(new Mesh(body, new MeshBasicMaterial({ color: 0xffffff })), new Mesh(sail, new MeshBasicMaterial({ color: 0xd9762f, side: DoubleSide })));
  g.renderOrder = 4;
  return g;
}
