import {
  DitheringShapes,
  DitheringTypes,
  ShaderFitOptions,
  ShaderMount,
  ditheringFragmentShader,
  getShaderColorFromString,
  type DitheringUniforms,
} from "@paper-design/shaders";

const speed = 0.2;

export function mount(field: HTMLElement, paused: boolean) {
  const surface = field.querySelector<HTMLElement>(".particles")!;
  const ink = () =>
    getShaderColorFromString(
      getComputedStyle(field).getPropertyValue("--gold").trim(),
    );
  const uniforms: DitheringUniforms = {
    u_colorBack: [0, 0, 0, 0],
    u_colorFront: ink(),
    u_shape: DitheringShapes.simplex,
    u_type: DitheringTypes["4x4"],
    u_pxSize: 2.5,
    u_scale: 0.6,
    u_offsetX: -0.45,
    u_offsetY: 0,
    u_rotation: 0,
    u_originX: 0.5,
    u_originY: 0.5,
    u_worldWidth: 0,
    u_worldHeight: 0,
    u_fit: ShaderFitOptions.none,
  };
  const shader = new ShaderMount(surface, ditheringFragmentShader, {
    ...uniforms,
  });
  // The canvas is fixed, so observe the scrolling window that clips it.
  let visible = false;
  function sync() {
    shader.setSpeed(visible && !paused ? speed : 0);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(field);

  return {
    setPaused(value: boolean) {
      paused = value;
      sync();
    },
    refresh() {
      shader.setUniforms({ u_colorFront: ink() });
    },
  };
}
