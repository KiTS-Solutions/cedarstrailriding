// The contract between the engine (scene3d-engine.ts) and a scene (ridge-scene.ts, cedar-scene.ts).
// A scene owns its Transform graph, Camera and Programs; the engine owns the Renderer, the canvas
// and the frame loop, and calls draw() only while the scene's mount is on screen.
export type SceneImpl = {
  /** Render one frame. `progress` is 0..1 through the scene's section; `pointer` is -1..1 on both axes. */
  draw(progress: number, pointer: [number, number]): void;
  /** The canvas box changed (CSS px). */
  resize(w: number, h: number): void;
  /** Free the scene's GPU buffers and programs. Safe on a lost context. */
  dispose(): void;
};
