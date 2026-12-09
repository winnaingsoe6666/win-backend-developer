import { useEffect, useRef } from "react";

/**
 * Three.js hero background: a wide field of square points that rolls like a
 * slow wave (a "data terrain"). Uses the site's theme colours, follows the
 * mouse with gentle parallax, sinks as you scroll, and pauses offscreen.
 *
 * Falls back to the existing CSS backdrop when WebGL is unavailable or the
 * visitor prefers reduced motion (the component simply renders nothing).
 */

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  attribute float aRand;
  attribute float aAccent;
  varying float vAlpha;
  varying float vAccent;
  void main() {
    vec3 p = position;
    float w = sin(p.x * 0.16 + uTime * 0.55) * 1.1
            + cos(p.z * 0.21 + uTime * 0.42) * 0.9
            + sin((p.x + p.z) * 0.07 + uTime * 0.25) * 0.8;
    p.y += w;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * uPixelRatio * (24.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    float depth = smoothstep(70.0, 8.0, -mv.z);
    float crest = smoothstep(-1.2, 2.4, w);
    vAlpha = depth * (0.25 + 0.75 * aRand) * (0.45 + 0.55 * crest);
    vAccent = aAccent * crest;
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
    vec3 col = mix(uColor, uAccent, vAccent);
    gl_FragColor = vec4(col, vAlpha * uOpacity);
  }
`;

/** Resolve any CSS colour (including oklch) to linear-ish RGB 0..1 via a 1px canvas. */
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
  const primary = s.getPropertyValue("--primary").trim() || "#4fe08b";
  const copper = s.getPropertyValue("--copper").trim() || "#3fc1c9";
  const light = document.documentElement.classList.contains("theme-light");
  return {
    base: cssColorToRgb(primary),
    accent: cssColorToRgb(copper),
    opacity: light ? 0.75 : 0.9,
  };
}

export function HeroScene() {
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
          powerPreference: "low-power",
        });
      } catch {
        return; // no WebGL: keep the CSS backdrop
      }
      canvas.className = "absolute inset-0 h-full w-full";
      host.appendChild(canvas);
      document.documentElement.classList.add("has-hero-scene");

      const mobile = window.innerWidth < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
      renderer.setPixelRatio(dpr);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
      const baseCam = new THREE.Vector3(0, 7, 20);
      camera.position.copy(baseCam);

      // Point lattice on the XZ plane.
      const cols = mobile ? 70 : 140;
      const rows = mobile ? 45 : 80;
      const spacing = 0.9;
      const count = cols * rows;
      const pos = new Float32Array(count * 3);
      const rand = new Float32Array(count);
      const accent = new Float32Array(count);
      let i = 0;
      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++) {
          pos[i * 3] = (x - cols / 2) * spacing;
          pos[i * 3 + 1] = 0;
          pos[i * 3 + 2] = -z * spacing + 8;
          rand[i] = Math.random();
          accent[i] = Math.random() < 0.035 ? 1 : 0;
          i++;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
      geo.setAttribute("aAccent", new THREE.BufferAttribute(accent, 1));

      const colors = themeColors();
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: mobile ? 2.2 : 2.6 },
          uPixelRatio: { value: dpr },
          uColor: { value: new THREE.Color(...colors.base) },
          uAccent: { value: new THREE.Color(...colors.accent) },
          uOpacity: { value: colors.opacity },
        },
      });
      const points = new THREE.Points(geo, mat);
      scene.add(points);

      const resize = () => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // Theme switches update the colours.
      const mo = new MutationObserver(() => {
        const c = themeColors();
        mat.uniforms.uColor.value.setRGB(...c.base);
        mat.uniforms.uAccent.value.setRGB(...c.accent);
        mat.uniforms.uOpacity.value = c.opacity;
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

      const mouse = { x: 0, y: 0 };
      const onMove = (e: PointerEvent) => {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      let visible = true;
      const io = new IntersectionObserver((es) => {
        visible = es.some((e) => e.isIntersecting);
      });
      io.observe(host);

      const clock = new THREE.Clock();
      const look = new THREE.Vector3(0, 0, -12);
      let raf = 0;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (!visible || document.hidden) return;
        const t = clock.getElapsedTime();
        mat.uniforms.uTime.value = t;
        // Scroll sinks the camera into the field; mouse adds parallax.
        const scroll = Math.min(window.scrollY / Math.max(host.clientHeight, 1), 1);
        const tx = baseCam.x + mouse.x * 2.2;
        const ty = baseCam.y - scroll * 3.5 - mouse.y * 1.2;
        camera.position.x += (tx - camera.position.x) * 0.04;
        camera.position.y += (ty - camera.position.y) * 0.04;
        camera.lookAt(look);
        renderer.render(scene, camera);
      };
      loop();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        mo.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", onMove);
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

  return (
    <div
      ref={hostRef}
      className="hero-scene-mask absolute inset-0 pointer-events-none"
      aria-hidden
    />
  );
}
