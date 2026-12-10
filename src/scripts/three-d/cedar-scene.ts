// Scene 2, "the cedar": a few thousand gold points scattered around the panel converge into the
// Lebanon-cedar silhouette as the About section scrolls in. A pure function of progress: the
// vertex shader mixes each point from `start` to `target` over its own delay window.
import { Camera, Geometry, Mesh, Program, Transform } from "ogl";
import type { OGLRenderingContext } from "ogl";
import { clamp01 } from "../motion-math.ts";
import { sampleCedarSteps } from "./cedar.ts";
import { TIERS } from "./quality.ts";
import type { SceneImpl } from "./scene-types.ts";
import { withCleanup } from "./steps.ts";
import type { Steps } from "./steps.ts";

const SEED = 7;
const FOV = 28;
/** Camera distance that frames the cedar (y in [-1, 1]) with a little air on a square panel. */
const CAM_Z = 4.6;
const PARALLAX = (3 * Math.PI) / 180;
/** The brief's mix window per point is [delay, delay + 0.6] with delay <= 0.4, so progress 1
 *  finishes everything; the engine's section progress 0.5 (section centred) maps to 1 here. */
const ASSEMBLE_AT = 0.5;
/** Scales the sampled start cloud (radius 3) down so the scatter sits inside the frustum (half-height
 *  about 1.0 at CAM_Z) instead of being cut by the canvas edge. The shader also fades scattered
 *  points out towards the canvas edge, so nothing ever ends in a straight clip line. */
const SPREAD = 0.4;

const VERT = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec3 start;
attribute float delay;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uProgress;
uniform float uSpread;
uniform float uDpr;
varying float vShade;
varying float vEdge;
void main() {
  float t = smoothstep(delay, delay + 0.6, uProgress);
  vec3 p = mix(start * uSpread, position, t);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  // Soft fade towards the canvas edge for every point, so none is ever cut by it in a straight
  // line. The tree itself (CAM_Z) reaches about 0.83 in clip space, inside the fade.
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vEdge = 1.0 - smoothstep(0.88, 1.0, max(abs(ndc.x), abs(ndc.y)));
  gl_PointSize = (2.0 + delay * 2.5) * uDpr;
  vShade = 0.82 + 0.3 * fract(delay * 37.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uGold;
varying float vShade;
varying float vEdge;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(0.32, 0.5, d)) * vEdge;
  if (a <= 0.0) discard;
  gl_FragColor = vec4(uGold * vShade * a, a);
}`;

/**
 * Builds the scene in slices (yielding between each): the point sampling is the big CPU piece, then
 * the buffer upload and the program compile/link each get their own slice so none of them lands in
 * a frame together. Abandoning the job (generator.return()) frees whatever it had already created.
 */
export function buildCedarScene(gl: OGLRenderingContext, o: { tier: 1 | 2; rtl: boolean }): Steps<SceneImpl> {
  return withCleanup(function* (own) {
    const { target, start, delay } = yield* sampleCedarSteps(TIERS[o.tier].cedarPoints, SEED);
    yield;
    const geometry = own(
      new Geometry(gl, {
        position: { size: 3, data: target },
        start: { size: 3, data: start },
        delay: { size: 1, data: delay },
      }),
    );
    yield;
    const program = own(
      new Program(gl, {
        vertex: VERT,
        fragment: FRAG,
        transparent: true, // premultiplied output (the renderer is created premultipliedAlpha)
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uProgress: { value: 0 },
          uSpread: { value: SPREAD },
          uDpr: { value: gl.renderer.dpr },
          uGold: { value: [0xc9 / 255, 0xa2 / 255, 0x27 / 255] },
        },
      }),
    );
    yield;
    const rig = new Transform();
    new Mesh(gl, { mode: gl.POINTS, geometry, program, frustumCulled: false }).setParent(rig);

    const camera = new Camera(gl, { fov: FOV, near: 0.5, far: 20 });
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt([0, 0, 0]);

    const scene: SceneImpl = {
      draw(progress, pointer) {
        program.uniforms.uProgress.value = clamp01(progress / ASSEMBLE_AT);
        program.uniforms.uDpr.value = gl.renderer.dpr;
        rig.rotation.y = pointer[0] * PARALLAX;
        rig.rotation.x = -pointer[1] * PARALLAX * 0.5;
        gl.renderer.render({ scene: rig, camera, sort: false, frustumCull: false });
      },
      resize(w, h) {
        camera.perspective({ aspect: w / Math.max(1, h) });
      },
      dispose() {
        geometry.remove();
        program.remove();
      },
    };
    return scene;
  });
}
