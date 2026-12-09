import { useEffect, useRef } from "react";

/**
 * Page-wide Three.js background. One cloud of square points morphs between
 * shapes as you scroll through sections:
 *   wave terrain → sphere → double helix → orbit rings → cube lattice → spiral galaxy
 * The cloud rotates, reacts to the mouse (points are pushed away from the
 * cursor ray), and dims behind reading content. Lazy-loaded, paused when the
 * tab is hidden, and skipped for reduced motion / no WebGL.
 */

const SHAPES = 6;

/** Section id → shape index. */
const SECTION_SHAPES: [string, number][] = [
  ["top", 0],
  ["about", 1],
  ["fintech-systems", 2],
  ["ai-engineering", 3],
  ["stack", 4],
  ["career", 5],
  ["work", 1],
  ["awards", 2],
  ["contact", 3],
];

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;      // 0..SHAPES-1, fractional
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uMouse;       // mouse point in world space
  uniform float uMouseOn;
  attribute vec3 aS0; attribute vec3 aS1; attribute vec3 aS2;
  attribute vec3 aS3; attribute vec3 aS4; attribute vec3 aS5;
  attribute float aRand;
  attribute float aAccent;
  varying float vAlpha;
  varying float vAccent;

  vec3 shapeAt(float i) {
    if (i < 0.5) return aS0;
    if (i < 1.5) return aS1;
    if (i < 2.5) return aS2;
    if (i < 3.5) return aS3;
    if (i < 4.5) return aS4;
    return aS5;
  }

  void main() {
    float a = floor(uMorph);
    float b = min(a + 1.0, ${SHAPES - 1}.0);
    float f = uMorph - a;
    // per-point stagger makes the morph ripple instead of moving as one block
    float t = smoothstep(0.0, 1.0, clamp(f * 1.6 - aRand * 0.6, 0.0, 1.0));
    vec3 p = mix(shapeAt(a), shapeAt(b), t);

    // terrain wave only on the first shape, faded out as it morphs away
    float waveAmt = (1.0 - clamp(uMorph, 0.0, 1.0));
    float w = sin(p.x * 0.16 + uTime * 0.55) * 1.1 + cos(p.z * 0.21 + uTime * 0.42) * 0.9;
    p.y += w * waveAmt;

    // breathing jitter
    p += 0.12 * vec3(sin(uTime * 1.3 + aRand * 40.0), cos(uTime * 1.1 + aRand * 30.0), sin(uTime * 0.9 + aRand * 20.0)) * (1.0 - waveAmt);

    vec4 world = modelMatrix * vec4(p, 1.0);
    // mouse repel
    vec3 d = world.xyz - uMouse;
    float dist = length(d);
    world.xyz += normalize(d + 0.0001) * uMouseOn * smoothstep(5.0, 0.0, dist) * 2.2;

    vec4 mv = viewMatrix * world;
    gl_PointSize = uSize * uPixelRatio * (24.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    float depth = smoothstep(80.0, 6.0, -mv.z);
    vAlpha = depth * (0.35 + 0.65 * aRand);
    vAccent = aAccent;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vAccent;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (max(abs(c.x), abs(c.y)) > 0.5) discard; // square points
    gl_FragColor = vec4(mix(uColor, uAccent, vAccent), vAlpha * uOpacity);
  }
`;

function cssColorToRgb(value: string): [number, number, number] {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d");
  if (!ctx) return [0.3, 0.9, 0.55];
  ctx.fillStyle = "#000";
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
}

function themeColors() {
  const s = getComputedStyle(document.documentElement);
  const light = document.documentElement.classList.contains("theme-light");
  return {
    base: cssColorToRgb(s.getPropertyValue("--primary").trim() || "#4fe08b"),
    accent: cssColorToRgb(s.getPropertyValue("--copper").trim() || "#3fc1c9"),
    light,
  };
}

/** Build the six target shapes for `n` points. */
function buildShapes(n: number, mobile: boolean) {
  const shapes = Array.from({ length: SHAPES }, () => new Float32Array(n * 3));
  const R = mobile ? 6.5 : 9;
  const cols = Math.ceil(Math.sqrt(n * 2));
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const r1 = Math.random();
    const r2 = Math.random();
    // 0: terrain plane
    {
      const x = (i % cols) - cols / 2;
      const z = Math.floor(i / cols);
      shapes[0].set([x * 0.9, -4, -z * 0.9 + 6], i * 3);
    }
    // 1: sphere (fibonacci)
    {
      const y = 1 - 2 * u;
      const rad = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      shapes[1].set([Math.cos(th) * rad * R, y * R, Math.sin(th) * rad * R - 6], i * 3);
    }
    // 2: double helix
    {
      const strand = i % 2;
      const t = u * Math.PI * 10;
      const rr = R * 0.45;
      const rung = r1 < 0.18;
      const x = rung ? (r2 * 2 - 1) * rr * Math.cos(t) : Math.cos(t + strand * Math.PI) * rr;
      const z = rung ? (r2 * 2 - 1) * rr * Math.sin(t) : Math.sin(t + strand * Math.PI) * rr;
      shapes[2].set([x, (u - 0.5) * R * 2.6, z - 6], i * 3);
    }
    // 3: orbit rings (3 tilted rings + core)
    {
      const ring = i % 4;
      const ang = r1 * Math.PI * 2;
      if (ring === 3) {
        const rad = Math.cbrt(r2) * R * 0.25;
        const th = r1 * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        shapes[3].set(
          [
            rad * Math.sin(ph) * Math.cos(th),
            rad * Math.cos(ph),
            rad * Math.sin(ph) * Math.sin(th) - 6,
          ],
          i * 3,
        );
      } else {
        const rr = R * (0.65 + ring * 0.22);
        const tilt = ring * 1.05;
        const x = Math.cos(ang) * rr;
        const y = Math.sin(ang) * rr * Math.cos(tilt);
        const z = Math.sin(ang) * rr * Math.sin(tilt);
        shapes[3].set([x, y, z - 6], i * 3);
      }
    }
    // 4: cube lattice (points on cube edges + faces)
    {
      const s = R * 0.7;
      const g = 9;
      const face = Math.floor(r1 * 6);
      const a = (Math.round(Math.random() * g) / g) * 2 - 1;
      const b = (Math.round(Math.random() * g) / g) * 2 - 1;
      const v: [number, number, number] =
        face === 0
          ? [1, a, b]
          : face === 1
            ? [-1, a, b]
            : face === 2
              ? [a, 1, b]
              : face === 3
                ? [a, -1, b]
                : face === 4
                  ? [a, b, 1]
                  : [a, b, -1];
      shapes[4].set([v[0] * s, v[1] * s, v[2] * s - 6], i * 3);
    }
    // 5: spiral galaxy
    {
      const arms = 3;
      const arm = i % arms;
      const rad = Math.pow(r1, 0.6) * R * 1.3;
      const ang = rad * 0.55 + (arm / arms) * Math.PI * 2 + (r2 - 0.5) * 0.5;
      shapes[5].set(
        [Math.cos(ang) * rad, (Math.random() - 0.5) * 0.8, Math.sin(ang) * rad - 6],
        i * 3,
      );
    }
  }
  return shapes;
}

export function GlobalScene() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;

    import("three").then((THREE) => {
      if (disposed) return;
      const canvas = document.createElement("canvas");
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: false,
          powerPreference: "high-performance",
        });
      } catch {
        return;
      }
      canvas.className = "block h-full w-full";
      host.appendChild(canvas);
      document.documentElement.classList.add("has-hero-scene");

      const mobile = window.innerWidth < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
      renderer.setPixelRatio(dpr);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
      camera.position.set(0, 4, 20);

      const n = mobile ? 4200 : 9000;
      const shapes = buildShapes(n, mobile);
      const rand = new Float32Array(n);
      const accent = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        rand[i] = Math.random();
        accent[i] = Math.random() < 0.06 ? 1 : 0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(shapes[0], 3));
      shapes.forEach((s, k) => geo.setAttribute(`aS${k}`, new THREE.BufferAttribute(s, 3)));
      geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
      geo.setAttribute("aAccent", new THREE.BufferAttribute(accent, 1));

      const col = themeColors();
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        blending: col.light ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uMorph: { value: 0 },
          uSize: { value: mobile ? 2.4 : 2.8 },
          uPixelRatio: { value: dpr },
          uMouse: { value: new THREE.Vector3(999, 999, 999) },
          uMouseOn: { value: 0 },
          uColor: { value: new THREE.Color(...col.base) },
          uAccent: { value: new THREE.Color(...col.accent) },
          uOpacity: { value: 1 },
        },
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      scene.add(points);

      const resize = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
      };
      resize();
      window.addEventListener("resize", resize);

      const mo = new MutationObserver(() => {
        const c = themeColors();
        mat.uniforms.uColor.value.setRGB(...c.base);
        mat.uniforms.uAccent.value.setRGB(...c.accent);
        mat.blending = c.light ? THREE.NormalBlending : THREE.AdditiveBlending;
        mat.needsUpdate = true;
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

      // Mouse → world point on the z = -6 plane.
      const ndc = new THREE.Vector2(0, 0);
      let mouseActive = false;
      const ray = new THREE.Raycaster();
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 6);
      const hit = new THREE.Vector3();
      const onMove = (e: PointerEvent) => {
        ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
        ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
        mouseActive = true;
      };
      const onLeave = () => {
        mouseActive = false;
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);

      // Scroll position → target morph value, interpolated between sections.
      const sections = SECTION_SHAPES.map(([id, shape]) => ({
        el: document.getElementById(id),
        shape,
      })).filter((s): s is { el: HTMLElement; shape: number } => !!s.el);
      const targetMorph = () => {
        const mid = window.scrollY + window.innerHeight * 0.5;
        let prev = sections[0];
        for (const s of sections) {
          const top = s.el.getBoundingClientRect().top + window.scrollY;
          if (top > mid) {
            const prevTop = prev.el.getBoundingClientRect().top + window.scrollY;
            const span = Math.max(top - prevTop, 1);
            const f = Math.min(Math.max((mid - prevTop) / span, 0), 1);
            // stay on the previous shape for most of the section, morph near the boundary
            const e = Math.min(Math.max((f - 0.55) / 0.45, 0), 1);
            return prev.shape + (s.shape - prev.shape) * e;
          }
          prev = s;
        }
        return prev.shape;
      };

      const clock = new THREE.Clock();
      let morph = 0;
      let raf = 0;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (document.hidden) return;
        const t = clock.getElapsedTime();
        mat.uniforms.uTime.value = t;
        morph += (targetMorph() - morph) * 0.06;
        mat.uniforms.uMorph.value = Math.min(Math.max(morph, 0), SHAPES - 1);

        // rotate shapes (not the terrain), tilt with mouse
        const away = Math.min(morph, 1);
        points.rotation.y = t * 0.08 * away + ndc.x * 0.35 * away;
        points.rotation.x = -ndc.y * 0.2 * away;
        // keep shapes to the right of reading content on wide screens
        const shift = window.innerWidth >= 1024 ? 7 : 0;
        points.position.x += (shift * away - points.position.x) * 0.05;

        // dim behind reading content, full strength on the hero
        const heroH = window.innerHeight;
        const onHero = 1 - Math.min(window.scrollY / heroH, 1);
        const light = document.documentElement.classList.contains("theme-light");
        mat.uniforms.uOpacity.value = (light ? 0.55 : 0.8) * (0.28 + 0.72 * onHero);

        if (mouseActive) {
          ray.setFromCamera(ndc, camera);
          if (ray.ray.intersectPlane(plane, hit)) mat.uniforms.uMouse.value.copy(hit);
          mat.uniforms.uMouseOn.value += (1 - mat.uniforms.uMouseOn.value) * 0.1;
        } else {
          mat.uniforms.uMouseOn.value *= 0.9;
        }

        camera.position.x += (ndc.x * 1.5 - camera.position.x) * 0.03;
        camera.lookAt(0, 0, -6);
        renderer.render(scene, camera);
      };
      loop();

      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerleave", onLeave);
        mo.disconnect();
        geo.dispose();
        mat.dispose();
        renderer.dispose();
        canvas.remove();
        document.documentElement.classList.remove("has-hero-scene");
      };
    });

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return <div ref={hostRef} className="fixed inset-0 z-0 pointer-events-none" aria-hidden />;
}
