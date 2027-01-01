import {
  Element,
  RootRenderer,
  pickAt,
  useElement,
  type ElementConfig,
  type Canvas,
  type Painter,
} from '@kinyo/ui/core';
import {
  CanvasTexture,
  Matrix4,
  SRGBColorSpace,
  PerspectiveCamera,
  Scene,
  Vector2,
  WebGLRenderer,
  Raycaster,
  type Group,
  type Intersection,
  type Mesh,
  type Object3D,
  type Texture,
} from 'three';

import { componentOf, SceneOwner, type Resources, type ThreeComponent } from './components';
import { Batches } from './batches';

export type { DrawStats } from './batches';
export { ThreeComponent, type ObjectContext, type Resources } from './components';
export interface SceneContext extends Resources {
  scene: Scene;
  camera: PerspectiveCamera;
}

export interface ObjectPick {
  hit: Intersection<Mesh>;
  mesh: Mesh;
  component: ThreeComponent | undefined;
}

declare module '@kinyo/ui/core' {
  interface RenderContexts {
    threeScene: SceneContext;
  }
}

interface Device {
  renderer: WebGLRenderer;
  clients: Set<Element>;
  restored: () => void;
}
const drawingSize = new Vector2();
const devices = new WeakMap<Element, Device>();

function acquire(root: Element, client: Element, target?: Canvas) {
  // A stage can itself own a 2D texture containing a ThreeElement. Its
  // scratch target must never resize or overwrite the visible WebGL root.
  let device = target ? undefined : devices.get(root);
  if (!device) {
    const canvas =
      target ??
      (typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas'));
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    // A pre-bound WebGL2 context keeps its original viewport when Motmot
    // resizes the canvas, even if Three already sees the new buffer size.
    renderer.setViewport(0, 0, canvas.width, canvas.height);
    const clients = new Set<Element>();
    const restored = () => {
      for (const element of clients) void element.view.requestPaint().catch(console.error);
    };
    canvas.addEventListener('webglcontextrestored', restored);
    device = { renderer, clients, restored };
    if (!target) devices.set(root, device);
  }
  device.clients.add(client);
  return device;
}

function release(root: Element, client: Element, device: Device) {
  device.clients.delete(client);
  if (device.clients.size) return;
  if (devices.get(root) === device) devices.delete(root);
  const { renderer, restored } = device;
  renderer.domElement.removeEventListener('webglcontextrestored', restored);
  renderer.dispose();
}

/**
 * A Three scene in a normal Element tree. Only the returned synchronous
 * update function reads props/state. The scene and its resources persist.
 */
export abstract class ThreeElement<P extends object = object> extends SceneOwner<P> {
  protected readonly nativeRoot: boolean = false;
  private readonly compositor = new Batches();
  /** Diagnostic switch. An invalidated frame will use the ordinary mesh path. */
  batching = true;
  get stats() {
    return this.compositor.stats;
  }
  protected projection?: { scene: Scene; camera: PerspectiveCamera };
  protected readonly panels = new Map<string, () => void>();
  private device?: Device;
  private owner?: Element;
  private frames = 0;

  /** Request a coalesced redraw for an external input, e.g. a loaded texture. */
  invalidate() {
    return this.view.requestPaint();
  }

  get framesRendered() {
    return this.frames;
  }

  /** @deprecated Implement render(context) in new scenes. */
  protected createScene?(context: SceneContext): () => void;

  render(context: SceneContext): () => void {
    if (!this.createScene) throw TypeError('ThreeElement requires render(context)');
    return this.createScene(context);
  }

  private submit(
    scene: Scene,
    camera: PerspectiveCamera,
    width: number,
    height: number,
    target?: Canvas,
    changes?: Group[]
  ) {
    if (!width || !height || this.disposed) return;
    if (this.device && target && target !== this.device.renderer.domElement) {
      release(this.owner!, this, this.device);
      this.device = undefined;
    }
    if (!this.device) {
      let root: Element = this;
      while (root.view.parent) root = root.view.parent;
      this.owner = root;
      this.device = acquire(root, this, target);
    }
    const { renderer } = this.device;
    if (renderer.getContext().isContextLost()) throw Error('WebGL context lost');
    // Motmot has already applied DPR and may have resized the target itself.
    const size = renderer.getDrawingBufferSize(drawingSize);
    if (size.x !== width || size.y !== height) {
      renderer.setSize(width, height, false);
    }
    this.compositor.render(renderer, scene, camera, this.batching && this.hasObjects, changes);
    this.didSubmit();
    this.frames++;
    return renderer.domElement;
  }

  /** @internal */
  buildRenderer(): Painter | RootRenderer {
    const scene = new Scene();
    const camera = new PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.z = 5;
    if (this.nativeRoot) this.projection = { scene, camera };
    let update: () => void;
    try {
      update = this.render({ scene, camera, ...this.resources() });
      if (typeof update !== 'function') throw TypeError('render must return a synchronous update function');
    } catch (error) {
      this.cleanup();
      throw error;
    }
    const sync = () => {
      const { width, height } = this.config;
      camera.aspect = height ? width / height : 1;
      camera.updateProjectionMatrix();
      this.reconcile(scene, update);
      for (const panel of this.panels.values()) panel();
    };
    if (this.nativeRoot)
      return new RootRenderer(
        (canvas) => {
          sync();
          this.submit(scene, camera, canvas.width, canvas.height, canvas);
        },
        this.panels.size
          ? undefined
          : (canvas, refresh) => {
              const changes = this.refreshObjects(refresh);
              this.submit(scene, camera, canvas.width, canvas.height, canvas, changes);
            }
      );
    return () => {
      sync();
      const w = Math.round(this.config.width * this.PR);
      const h = Math.round(this.config.height * this.PR);
      // One scratch WebGL renderer per 2D root. Copy synchronously, before
      // another scene reuses it. Hidden elements defer only the GPU work.
      this.view.record((ctx) => {
        const source = this.submit(scene, camera, w, h);
        if (source) ctx.drawImage(source, 0, 0);
      });
    };
  }

  private cleanup() {
    this.compositor.dispose();
    this.panels.clear();
    this.projection = undefined;
    if (this.device) {
      release(this.owner!, this, this.device);
      this.device = this.owner = undefined;
    }
    this.releaseResources();
  }

  destroy() {
    if (this.disposed) return;
    try {
      super.destroy();
    } finally {
      this.cleanup();
    }
  }
}

/** A WebGL-first Motmot root. Render straight to the target, with no 2D copy. */
export abstract class ThreeStage<P extends object = object> extends ThreeElement<P> {
  protected readonly nativeRoot = true;

  private readonly targets = new WeakMap<Texture, Element>();
  private readonly ray = new Raycaster();
  private readonly pointer = new Vector2();
  private controlInverse?: Matrix4;

  /** @internal Captured drags can leave the viewport. Intersect the local
   * XY plane at the original pickup depth, including parent transforms. */
  controlPoint(x: number, y: number, group: Group, z: number) {
    const { width, height } = this.config;
    if (!this.projection || this.disposed || !width || !height) return;
    const inverse = (this.controlInverse ??= new Matrix4()).copy(group.matrixWorld);
    if (!inverse.determinant()) return;
    this.ray.setFromCamera(
      this.pointer.set((2 * x) / width - 1, 1 - (2 * y) / height),
      this.projection.camera
    );
    const { origin, direction } = this.ray.ray.applyMatrix4(inverse.invert());
    if (Math.abs(direction.z) < 1e-8) return;
    const distance = (z - origin.z) / direction.z;
    if (distance >= 0 && Number.isFinite(distance))
      return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance };
  }

  private pickMesh(x: number, y: number, scope?: Object3D) {
    const { width, height } = this.config;
    if (!this.projection || this.disposed || !(x >= 0 && y >= 0 && x < width && y < height)) return;
    const { camera, scene } = this.projection;
    const ray = this.ray;
    ray.layers.mask = camera.layers.mask;
    ray.setFromCamera(this.pointer.set((2 * x) / width - 1, 1 - (2 * y) / height), camera);
    const depth = -ray.ray.direction.clone().transformDirection(camera.matrixWorldInverse).z;
    ray.near = camera.near / depth;
    ray.far = camera.far / depth;
    hits: for (const hit of ray.intersectObject<Mesh>(scope ?? scene, true)) {
      const mesh = hit.object;
      if (!mesh.isMesh) continue;
      for (let node: Object3D | null = mesh; node; node = node.parent) if (!node.visible) continue hits;
      const material = Array.isArray(mesh.material)
        ? mesh.material[hit.face?.materialIndex ?? 0]
        : mesh.material;
      if (material?.visible) return { hit, mesh, material };
    }
  }

  /** Pick the nearest visible mesh in logical stage coordinates. Automatic
   * batching preserves the source mesh and its nearest owning ThreeComponent.
   * Bare meshes have no component. Explicit InstancedMesh hits retain hit.instanceId. */
  pickObject(x: number, y: number, scope?: Object3D): ObjectPick | undefined {
    if (scope) {
      // A caller may still hold the mesh of a retired key.
      const scene = this.projection?.scene;
      let node: Object3D | null = scope;
      while (node && node !== scene) node = node.parent;
      if (!node) return;
    }
    const result = this.pickMesh(x, y, scope);
    if (!result) return;
    const { hit, mesh } = result;
    return { hit, mesh, component: componentOf(mesh) };
  }

  /** Pick the first visible mesh, respecting solid occluders in the given subtree.
   * Use logical stage coordinates. Geometry must use a standard map with UV0. */
  pickPanel(x: number, y: number, scope?: Object3D) {
    const surface = this.pickMesh(x, y, scope);
    if (!surface) return;
    const { hit, mesh, material } = surface;
    const map = (material as { map?: Texture }).map;
    if (!map || !hit.uv || map.channel !== 0) return;
    const panel = this.targets.get(map);
    if (!panel) return;
    const uv = map.transformUv(hit.uv);
    const result = pickAt(panel, uv.x * panel.config.width, uv.y * panel.config.height);
    if (result) return { ...result, panel, mesh };
  }

  /** Bind a fixed-resolution 2D component to a texture on this stage. */
  protected panel<T extends object>(
    Component: new (config: ElementConfig) => Element<T>,
    options: { key: string; width: number; height: number; pixelRatio?: number; alpha?: boolean },
    props: () => T
  ) {
    const { key } = options;
    if (this.panels.has(key)) throw Error('Duplicate panel key: ' + key);
    const canvas =
      typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
    const child = useElement(Component, { ...options, canvas, pixelRatio: options.pixelRatio ?? this.PR });
    const texture = new CanvasTexture(this.childMap[key].view.canvas);
    this.targets.set(texture, this.childMap[key]);
    texture.colorSpace = SRGBColorSpace;
    this.resources().own(texture);
    let revision = -1;
    this.panels.set(key, () => {
      const source = child(props()).surface();
      if (revision === source.revision && texture.image === source.canvas) return;
      texture.image = source.canvas;
      if (revision !== -1) texture.needsUpdate = true;
      revision = source.revision;
    });
    return texture;
  }
}
