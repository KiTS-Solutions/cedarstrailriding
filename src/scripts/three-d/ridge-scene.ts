// Scene 1, "the ridge": a seeded, flat-shaded low-poly range under warm fog, with one gold trail
// ribbon per home trail that draws in as the Trails section scrolls through. The camera dollies
// along the range with scroll; in RTL the whole scene is mirrored (root scale.x = -1) and the
// dolly runs the other way, so the render is the exact mirror of the LTR one.
import { Camera, Geometry, Mesh, Program, Transform } from "ogl";
import type { OGLRenderingContext } from "ogl";
import { clamp01 } from "../motion-math.ts";
import { buildTerrainSteps, buildTrailRibbonsSteps, facetSurface } from "./terrain.ts";
import type { TrailRibbons } from "./terrain.ts";
import { TIERS } from "./quality.ts";
import type { SceneImpl } from "./scene-types.ts";
import { withCleanup } from "./steps.ts";
import type { Steps } from "./steps.ts";

const SEED = 11; // the same seed the build-time SVG fallback uses
const WIDTH = { 1: 22, 2: 34 } as const; // phones see ~10 units of it, desktops ~18
const DEPTH = 10;
const HEIGHT = 4;
const FOV = 36;
const CAM_Y = 7;
const CAM_Z = 11;
const LOOK_Y = 0.5;
const LOOK_Z = -1;
/** Lens shift (NDC): pushes the range down the frame so the top third stays open sky for the h2. */
const LENS_SHIFT = 0.08;
const DOLLY = 0.15; // of the terrain width, across progress
const PARALLAX = (3 * Math.PI) / 180;
const RIBBON_LIFT = 0.05;
const RIBBON_SEED = 5;

// Site tokens as linear-agnostic sRGB floats (the shaders output sRGB directly).
const rgb = (hex: number): [number, number, number] => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const CEDAR_DEEP = rgb(0x3c4710);
const CEDAR_SOFT = rgb(0x596334);
const SAND = rgb(0xf5efe2);
const WARM_WHITE = rgb(0xfbf7ee);
const GOLD = rgb(0xc9a227);

const TERRAIN_VERT = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
uniform vec3 uLight;
uniform float uHeight;
varying float vH;
varying float vLight;
varying float vDist;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vH = position.y / uHeight;
  vLight = max(dot(normalize(normalMatrix * normal), uLight), 0.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const TERRAIN_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uLow;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform vec3 uFog;
uniform vec2 uFogRange;
varying float vH;
varying float vLight;
varying float vDist;
void main() {
  float h = clamp(vH * 1.05, 0.0, 1.0);
  vec3 c = h < 0.5 ? mix(uLow, uMid, h * 2.0) : mix(uMid, uHigh, (h - 0.5) * 2.0);
  c *= 0.36 + 0.92 * vLight;
  c = mix(c, uLow, (1.0 - smoothstep(7.0, 11.0, vDist)) * 0.6); // the dark front ridge the cards overlap
  float f = smoothstep(uFogRange.x, uFogRange.y, vDist);
  c = mix(c, uFog, f * f);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const RIBBON_VERT = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute float along;
attribute float line;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uProgress;
varying float vAlong;
varying float vReveal;
varying float vDist;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vAlong = along;
  vReveal = clamp(uProgress * 1.6 - line * 0.08, 0.0, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
  gl_Position.z -= 0.0008 * gl_Position.w;
}`;

const RIBBON_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uGold;
uniform vec3 uFog;
uniform vec2 uFogRange;
varying float vAlong;
varying float vReveal;
varying float vDist;
void main() {
  if (vAlong > vReveal) discard;
  float f = smoothstep(uFogRange.x, uFogRange.y, vDist);
  vec3 c = mix(uGold, uFog, f * f * 0.6);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Builds the scene in slices (see buildCedarScene): terrain, then ribbons, then each Geometry and Program on its own. */
export function buildRidgeScene(
  gl: OGLRenderingContext,
  o: { tier: 1 | 2; lines: number; rtl: boolean },
): Steps<SceneImpl> {
  return withCleanup(function* (own) {
    const { cols, rows } = TIERS[o.tier];
    const width = WIDTH[o.tier];
    const terrain = yield* buildTerrainSteps({ seed: SEED, cols, rows, width, depth: DEPTH, height: HEIGHT });
    yield;

    const lineCount = Math.max(0, Math.floor(o.lines));
    let ribbons: TrailRibbons | null = null;
    if (lineCount > 0) {
      // Ribbon heights come from the drawn facets, not the continuous noise, so on the coarse
      // phone mesh they lie on the surface; two segments per grid column put a vertex on every
      // column boundary.
      ribbons = yield* buildTrailRibbonsSteps(facetSurface(terrain), {
        count: lineCount,
        seed: RIBBON_SEED,
        segments: cols * 2,
        halfWidth: o.tier === 1 ? 0.09 : 0.06,
        lift: RIBBON_LIFT,
      });
      yield;
    }

    const fogRange: [number, number] = [8, 19];
    const terrainGeometry = own(
      new Geometry(gl, {
        position: { size: 3, data: terrain.positions },
        normal: { size: 3, data: terrain.normals },
      }),
    );
    yield;
    const terrainProgram = own(
      new Program(gl, {
        vertex: TERRAIN_VERT,
        fragment: TERRAIN_FRAG,
        cullFace: false, // the mirrored RTL root flips winding; OGL's documented "no culling" value
        uniforms: {
          uLight: { value: [-0.45, 0.78, 0.43] },
          uHeight: { value: HEIGHT },
          uLow: { value: CEDAR_DEEP },
          uMid: { value: CEDAR_SOFT },
          uHigh: { value: SAND },
          uFog: { value: WARM_WHITE },
          uFogRange: { value: fogRange },
        },
      }),
    );
    yield;
    const ribbonProgram = own(
      new Program(gl, {
        vertex: RIBBON_VERT,
        fragment: RIBBON_FRAG,
        cullFace: false,
        uniforms: {
          uProgress: { value: 0 },
          uGold: { value: GOLD },
          uFog: { value: WARM_WHITE },
          uFogRange: { value: fogRange },
        },
      }),
    );
    yield;
    let ribbonGeometry: Geometry | null = null;
    if (ribbons) {
      ribbonGeometry = own(
        new Geometry(gl, {
          position: { size: 3, data: ribbons.positions },
          along: { size: 1, data: ribbons.along },
          line: { size: 1, data: ribbons.line },
        }),
      );
      yield;
    }

    // rig (pointer parallax) > root (RTL mirror) > meshes. The camera stays outside the mirror.
    const rig = new Transform();
    const root = new Transform();
    root.setParent(rig);
    root.scale.x = o.rtl ? -1 : 1;
    const terrainMesh = new Mesh(gl, { geometry: terrainGeometry, program: terrainProgram, frustumCulled: false });
    terrainMesh.setParent(root);
    if (ribbonGeometry) {
      new Mesh(gl, { geometry: ribbonGeometry, program: ribbonProgram, frustumCulled: false }).setParent(root);
    }

    const camera = new Camera(gl, { fov: FOV, near: 1, far: 60 });
    const projection = (aspect: number): void => {
      camera.perspective({ aspect });
      camera.projectionMatrix[9] = LENS_SHIFT;
    };
    projection(21 / 9);

    const scene: SceneImpl = {
      draw(progress, pointer) {
        const p = clamp01(progress);
        const dir = o.rtl ? -1 : 1;
        const camX = (p - 0.5) * DOLLY * width * dir;
        camera.position.set(camX, CAM_Y, CAM_Z);
        camera.lookAt([camX, LOOK_Y, LOOK_Z]);
        rig.rotation.y = pointer[0] * PARALLAX;
        rig.rotation.x = pointer[1] * PARALLAX * 0.5;
        ribbonProgram.uniforms.uProgress.value = p;
        gl.renderer.render({ scene: rig, camera, sort: false, frustumCull: false });
      },
      resize(w, h) {
        projection(w / Math.max(1, h));
      },
      dispose() {
        terrainGeometry.remove();
        ribbonGeometry?.remove();
        terrainProgram.remove();
        ribbonProgram.remove();
      },
    };
    return scene;
  });
}
