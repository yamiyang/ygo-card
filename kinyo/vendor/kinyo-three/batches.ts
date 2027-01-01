import {
  Box3,
  BufferGeometry,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedMesh,
  LessEqualDepth,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshNormalMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PerspectiveCamera,
  Scene,
  Sphere,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type IndexedGroup, location } from './groups';

export interface DrawStats {
  readonly calls: number;
  readonly triangles: number;
  readonly batches: number;
  readonly instances: number;
  readonly updatedInstances: number;
  /** A retained draw list was patched without rebuilding the scene. */
  readonly incremental: boolean;
  /** Groups and leaf objects inspected during collection or patching. */
  readonly visitedNodes: number;
}

const supported = new Set<Function>([
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshNormalMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
]);

// Instanced normals cannot represent shear. A mirrored winding would also
// require a different cull mode. Test the final transform, including parents.
function regular(matrix: Matrix4) {
  const e = matrix.elements;
  const ax = e[0],
    ay = e[1],
    az = e[2],
    bx = e[4],
    by = e[5],
    bz = e[6],
    cx = e[8],
    cy = e[9],
    cz = e[10];
  const x = ax * ax + ay * ay + az * az,
    y = bx * bx + by * by + bz * bz,
    z = cx * cx + cy * cy + cz * cz;
  const xy = ax * bx + ay * by + az * bz,
    yz = bx * cx + by * cy + bz * cz,
    zx = cx * ax + cy * ay + cz * az;
  return (
    ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx) > 0 &&
    xy * xy <= 1e-16 * x * y &&
    yz * yz <= 1e-16 * y * z &&
    zx * zx <= 1e-16 * z * x
  );
}

function compatibleMaterial(material: Material) {
  return (
    material.visible &&
    supported.has(material.constructor) &&
    !material.transparent &&
    material.opacity === 1 &&
    !material.alphaHash &&
    !material.alphaTest &&
    material.blending === NormalBlending &&
    material.depthWrite &&
    material.depthTest &&
    material.depthFunc === LessEqualDepth &&
    material.colorWrite &&
    !material.stencilWrite &&
    !material.polygonOffset &&
    !material.clippingPlanes &&
    material.onBeforeCompile === Material.prototype.onBeforeCompile &&
    material.onBeforeRender === Material.prototype.onBeforeRender &&
    material.customProgramCacheKey === Material.prototype.customProgramCacheKey
  );
}

function compatible(mesh: Mesh) {
  return (
    !mesh.renderOrder &&
    !mesh.children.length &&
    !mesh.castShadow &&
    !mesh.receiveShadow &&
    !mesh.morphTargetInfluences &&
    !('isInstancedBufferGeometry' in mesh.geometry) &&
    mesh.onBeforeRender === Mesh.prototype.onBeforeRender &&
    mesh.onAfterRender === Mesh.prototype.onAfterRender &&
    mesh.intersectsFrustum === Mesh.prototype.intersectsFrustum &&
    regular(mesh.matrixWorld)
  );
}

// Many components attach a mesh without a local transform. In that
// case its world matrix is the group matrix. Keep both public matrices
// current even when returning from an earlier non-identity pose.
function updateLeaf(mesh: Mesh, force: boolean) {
  const p = mesh.position,
    q = mesh.quaternion,
    s = mesh.scale;
  if (
    mesh.parent &&
    mesh.matrixAutoUpdate &&
    mesh.matrixWorldAutoUpdate &&
    !mesh.pivot &&
    p.x === 0 &&
    p.y === 0 &&
    p.z === 0 &&
    s.x === 1 &&
    s.y === 1 &&
    s.z === 1 &&
    q.x === 0 &&
    q.y === 0 &&
    q.z === 0 &&
    q.w === 1
  ) {
    mesh.matrix.identity();
    mesh.matrixWorld.copy(mesh.parent.matrixWorld);
    mesh.matrixWorldNeedsUpdate = false;
  } else mesh.updateMatrixWorld(force);
}

// A slot belongs to the renderer, never to the component. Compare the final
// packed float values so a static matrix does not turn dirty every frame.
class Batch {
  readonly sources: Mesh[] = [];
  mesh?: InstancedMesh;

  private shadow?: Float32Array;
  readonly edits: number[] = [];
  // Pack while the source is hot. Delay mutation of the actual buffer
  // until every subtree, including the last, has passed validation.
  stage(slot: number, matrix: Matrix4) {
    const data = this.mesh!.instanceMatrix.array;
    const offset = slot * 16,
      e = matrix.elements;
    for (let i = 0; i < 16; i++) {
      if (data[offset + i] === Math.fround(e[i])) continue;
      const shadow = (this.shadow ??= new Float32Array(data.length));
      for (let j = 0; j < 16; j++) shadow[offset + j] = e[j];
      const spans = this.edits,
        end = spans.length - 1;
      if (end >= 0 && spans[end] === offset) spans[end] += 16;
      else spans.push(offset, offset + 16);
      return true;
    }
    return false;
  }

  commit() {
    const attr = this.mesh!.instanceMatrix;
    let changed = 0;
    for (let i = 0; i < this.edits.length; i += 2) {
      const start = this.edits[i],
        end = this.edits[i + 1];
      attr.array.set(this.shadow!.subarray(start, end), start);
      attr.addUpdateRange(start, end - start);
      changed += end - start;
    }
    attr.needsUpdate = true;
    return changed / 16;
  }

  prepare() {
    const n = this.sources.length;
    let mesh = this.mesh;
    let fresh = false;
    if (!mesh || mesh.instanceMatrix.count < n) {
      mesh?.dispose();
      const { geometry, material } = this.sources[0];
      mesh = this.mesh = new InstancedMesh(geometry, material, 2 ** Math.ceil(Math.log2(n)));
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      // Per-source clipping has already run. A cached aggregate sphere
      // would be wrong after motion, partial updates or compaction.
      mesh.frustumCulled = false;
      this.shadow = undefined;
      fresh = true;
    }
    const attr = mesh.instanceMatrix;
    const data = attr.array;
    let changed = 0,
      start = -1,
      end = 0;
    for (let i = 0; i < n; i++) {
      const matrix = this.sources[i].matrixWorld.elements;
      const offset = i * 16;
      let dirty = fresh || i >= mesh.count;
      for (let j = 0; !dirty && j < 16; j++) dirty = data[offset + j] !== Math.fround(matrix[j]);
      if (dirty) {
        for (let j = 0; j < 16; j++) data[offset + j] = matrix[j];
        changed++;
        if (start !== -1 && offset !== end) {
          attr.addUpdateRange(start, end - start);
          start = -1;
        }
        if (start === -1) start = offset;
        end = offset + 16;
      }
    }
    mesh.count = n;
    if (changed && !fresh) {
      attr.addUpdateRange(start, end - start);
      attr.needsUpdate = true;
    }
    return changed;
  }
}

// This is an index of a successful traversal, not ownership of an object.
// Detached nodes must never be retained by the lookup table.
interface Slot {
  node: Object3D;
  parent: number;
  index: number;
  children: number;
  batch?: Batch;
  geometry?: BufferGeometry;
  instance: number;
}

function plainGroup(node: Object3D) {
  const kind: Function = node.constructor;
  return (
    kind === Group &&
    node.visible &&
    !node.renderOrder &&
    node.updateMatrix === Group.prototype.updateMatrix &&
    node.updateMatrixWorld === Group.prototype.updateMatrixWorld &&
    node.updateWorldMatrix === Group.prototype.updateWorldMatrix
  );
}

// Key by actual assets. A changed material or geometry identity requires
// regrouping, even when the new asset currently has the same parameters.
export class Batches {
  stats: DrawStats = {
    calls: 0,
    triangles: 0,
    instances: 0,
    batches: 0,
    updatedInstances: 0,
    incremental: false,
    visitedNodes: 0,
  };
  private readonly buckets = new Map<BufferGeometry, Map<Material, Batch>>();
  private readonly frustum = new Frustum();
  private readonly projection = new Matrix4();
  private readonly previous = new Matrix4();
  private readonly scratch = new Matrix4();
  // Reuse a world-space proof across a run of camera or object updates.
  // Any sphere whose *current* center is inside this box also intersects
  // the view when all six planes contain the entire box.
  private readonly centers = new Box3();
  private readonly point = new Vector3();
  private covered = false;
  private clipped = false;

  private coversCenters() {
    const { min, max } = this.centers;
    if (this.centers.isEmpty()) return false;
    for (const plane of this.frustum.planes) {
      const n = plane.normal;
      this.point.set(n.x >= 0 ? min.x : max.x, n.y >= 0 ? min.y : max.y, n.z >= 0 ? min.z : max.z);
      if (!(plane.distanceToPoint(this.point) >= 0)) return false;
    }
    return true;
  }

  private contains(mesh: Mesh) {
    const sphere = mesh.geometry.boundingSphere;
    if (
      this.covered &&
      sphere &&
      sphere.radius >= 0 &&
      !('boundingSphere' in mesh) &&
      this.centers.containsPoint(this.point.copy(sphere.center).applyMatrix4(mesh.matrixWorld))
    )
      return true;
    return mesh.intersectsFrustum(this.frustum);
  }
  private readonly list: Object3D[] = [];
  private readonly materials = new Map<Material, boolean>();
  private readonly bounds = new Map<BufferGeometry, Sphere | null>();
  // A subtree forms a contiguous run in preorder. Only its entry point
  // needs an offset. The plan is rebuilt on topology changes.
  private readonly plan: Slot[] = [];
  private readonly edits: Batch[] = [];

  private reusable = false;
  private mask = 0;
  private rootCount = 0;
  private visited = 0;

  private supported(material: Material) {
    let eligible = this.materials.get(material);
    if (eligible === undefined) this.materials.set(material, (eligible = compatibleMaterial(material)));
    return eligible;
  }

  private remember(node: Object3D, index: number, parent: number) {
    const offset = this.visited++;
    let slot = this.plan[offset];
    if (!slot || slot.node !== node) {
      if (location in node) (node as IndexedGroup)[location] = offset;
      slot = this.plan[offset] = {
        node,
        index,
        parent,
        children: node.children.length,
        batch: undefined,
        geometry: undefined,
        instance: 0,
      };
    } else {
      slot.parent = parent;
      slot.index = index;
      slot.children = node.children.length;
      slot.batch = undefined;
      slot.geometry = undefined;
    }
    return offset;
  }

  private collect(node: Object3D, index: number, camera: PerspectiveCamera, force: boolean, parent: number) {
    const offset = this.remember(node, index, parent);
    if (plainGroup(node)) {
      const changed = node.updateWorldMatrix(false, false, force);
      const children = node.children;
      for (let i = 0; i < children.length; i++) this.collect(children[i], i, camera, changed, offset);
      return;
    }
    node.updateMatrixWorld(force);
    if (node.visible && node.constructor === Mesh) {
      const mesh = node as Mesh;
      const material = mesh.material;
      const slot = this.plan[offset];
      slot.geometry = mesh.geometry;
      // A shared bounding sphere can change visibility outside the dirty
      // subtree. Capture one snapshot per asset after culling has run.
      if (!this.bounds.has(mesh.geometry)) this.bounds.set(mesh.geometry, null);
      if (
        mesh.updateMatrixWorld !== Mesh.prototype.updateMatrixWorld ||
        mesh.updateMatrix !== Mesh.prototype.updateMatrix
      )
        this.reusable = false;
      if (
        !mesh.children.length &&
        !mesh.castShadow &&
        mesh.intersectsFrustum === Mesh.prototype.intersectsFrustum &&
        (!mesh.layers.test(camera.layers) || (mesh.frustumCulled && !mesh.intersectsFrustum(this.frustum)))
      ) {
        this.clipped = true;
        return;
      }
      if (!Array.isArray(material) && this.supported(material) && compatible(mesh)) {
        const geometry = mesh.geometry;
        let byMaterial = this.buckets.get(geometry);
        if (!byMaterial) this.buckets.set(geometry, (byMaterial = new Map()));
        let batch = byMaterial.get(material);
        if (!batch) byMaterial.set(material, (batch = new Batch()));
        if (!this.clipped && geometry.boundingSphere)
          this.centers.expandByPoint(
            this.point.copy(geometry.boundingSphere.center).applyMatrix4(mesh.matrixWorld)
          );
        slot.batch = batch;
        slot.instance = batch.sources.length;
        batch.sources.push(mesh);
        return;
      }
    }
    // Unknown callbacks, hidden branches, lights and ordered subtrees may
    // have renderer-side effects. Always traverse those scenes normally.
    this.reusable = false;
    if (node.visible) this.list.push(node);
  }

  // Only stage candidate slots. If any later check fails, no buffer has
  // been changed and the normal traversal can safely rebuild every batch.
  private patch(node: Object3D, offset: number, camera: PerspectiveCamera, force: boolean): number {
    this.visited++;
    const slot = this.plan[offset++];
    if (!slot || slot.node !== node || slot.children !== node.children.length) return -1;
    if (plainGroup(node)) {
      const changed = node.updateWorldMatrix(false, false, force);
      const children = node.children;
      if (children.length === 1) {
        const child = this.plan[offset];
        if (child?.batch && child.node === children[0]) {
          this.visited++;
          return this.leaf(child.node, child, camera, changed) ? offset + 1 : -1;
        }
      }
      for (let i = 0; i < children.length; i++) {
        offset = this.patch(children[i], offset, camera, changed);
        if (offset < 0) return -1;
      }
      return offset;
    }
    return this.leaf(node, slot, camera, force) ? offset : -1;
  }

  private leaf(node: Object3D, slot: Slot, camera: PerspectiveCamera, force: boolean) {
    if (!node.visible || node.children.length || node.constructor !== Mesh) return false;
    const mesh = node as Mesh;
    if (
      mesh.updateMatrixWorld !== Mesh.prototype.updateMatrixWorld ||
      mesh.updateMatrix !== Mesh.prototype.updateMatrix
    )
      return false;
    updateLeaf(mesh, force);
    if (!compatible(mesh)) return false;
    const visible = mesh.layers.test(camera.layers) && (!mesh.frustumCulled || this.contains(mesh));
    const batch = slot.batch;
    if (!visible) return !batch && slot.geometry === mesh.geometry;
    if (!batch?.mesh || batch.mesh.geometry !== mesh.geometry || batch.mesh.material !== mesh.material)
      return false;
    const first = !batch.edits.length;
    if (batch.stage(slot.instance, mesh.matrixWorld) && first) this.edits.push(batch);
    return true;
  }

  private stableParent(offset: number, scene: Scene): boolean {
    if (offset < 0) return true;
    const slot = this.plan[offset],
      parent = slot.node;
    const owner = slot.parent < 0 ? scene : this.plan[slot.parent].node;
    if (
      !plainGroup(parent) ||
      parent.parent !== owner ||
      owner.children[slot.index] !== parent ||
      slot.children !== parent.children.length ||
      !this.stableParent(slot.parent, scene)
    )
      return false;
    this.scratch.copy(parent.matrixWorld);
    parent.updateWorldMatrix(false, false);
    return this.scratch.equals(parent.matrixWorld);
  }

  // When the last draw clipped objects, a moving camera tends to change
  // the visible set. Go straight to collection instead of trying twice.
  private retain(changes: Group[] | undefined, scene: Scene, camera: PerspectiveCamera, force: boolean) {
    if (
      !this.reusable ||
      changes?.length === 0 ||
      this.mask !== camera.layers.mask ||
      (changes
        ? !this.previous.equals(this.projection)
        : this.clipped || this.previous.equals(this.projection)) ||
      this.rootCount !== scene.children.length
    )
      return false;
    // Shared materials may change eligibility from a different component.
    for (const material of this.materials.keys()) if (!compatibleMaterial(material)) return false;
    for (const [geometry, bounds] of this.bounds) {
      const current = geometry.boundingSphere;
      if (bounds ? !current || !bounds.equals(current) : !!current) return false;
    }
    if (!changes) {
      // Camera update. Revalidate every raw object, including external
      // mutations made by the scene callback, without rehashing assets.
      this.previous.copy(this.projection);
      this.frustum.setFromProjectionMatrix(this.projection, camera.coordinateSystem, camera.reversedDepth);
      this.covered = this.coversCenters();
      if (!this.covered) return false;
      let offset = 0;
      for (const node of scene.children) {
        offset = this.patch(node, offset, camera, force);
        if (offset < 0) return false;
      }
      return offset === this.plan.length;
    }
    let previous = -1;
    for (const node of changes) {
      const offset = (node as IndexedGroup)[location];
      const slot = this.plan[offset];
      if (!slot || slot.node !== node) return false;
      const parent = slot.parent < 0 ? scene : this.plan[slot.parent].node;
      if (
        node.parent !== parent ||
        parent.children[slot.index] !== node ||
        (slot.parent !== previous && !this.stableParent(slot.parent, scene))
      )
        return false;
      previous = slot.parent;
      if (this.patch(node, offset, camera, true) < 0) return false;
    }
    return true;
  }

  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    enabled: boolean,
    changes?: Group[]
  ) {
    let batches = 0,
      instances = 0,
      updatedInstances = 0,
      incremental = false;
    this.visited = 0;
    if (
      !enabled ||
      scene.overrideMaterial ||
      camera.parent ||
      scene.updateMatrixWorld !== Scene.prototype.updateMatrixWorld ||
      scene.updateWorldMatrix !== Scene.prototype.updateWorldMatrix ||
      scene.onBeforeRender !== Scene.prototype.onBeforeRender ||
      scene.onAfterRender !== Scene.prototype.onAfterRender ||
      !scene.matrixWorldAutoUpdate
    ) {
      this.dispose();
      renderer.render(scene, camera);
    } else {
      const children = scene.children;
      try {
        this.scratch.copy(scene.matrixWorld);
        const force = scene.updateWorldMatrix(false, false);
        if (camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
        this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        incremental = this.scratch.equals(scene.matrixWorld) && this.retain(changes, scene, camera, force);
        if (incremental) {
          batches = this.stats.batches;
          instances = this.stats.instances;
          for (const batch of this.edits) updatedInstances += batch.commit();
        } else {
          const attempted = this.visited;
          this.visited = 0;
          this.reusable = true;
          this.previous.copy(this.projection);
          this.mask = camera.layers.mask;
          this.rootCount = children.length;
          this.list.length = 0;
          this.clipped = false;
          this.centers.makeEmpty();
          this.materials.clear();
          this.bounds.clear();
          for (const group of this.buckets.values())
            for (const batch of group.values()) batch.sources.length = 0;
          this.frustum.setFromProjectionMatrix(
            this.projection,
            camera.coordinateSystem,
            camera.reversedDepth
          );
          for (let i = 0; i < children.length; i++) this.collect(children[i], i, camera, force, -1);
          for (const geometry of this.bounds.keys())
            this.bounds.set(geometry, geometry.boundingSphere?.clone() ?? null);
          this.covered = !this.clipped && this.coversCenters();
          this.plan.length = this.visited;
          this.visited += attempted;
          for (const [geometry, byMaterial] of this.buckets) {
            for (const [material, batch] of byMaterial) {
              const n = batch.sources.length;
              if (n < 2) {
                if (n) this.list.push(batch.sources[0]);
                batch.mesh?.dispose();
                batch.mesh = undefined;
                byMaterial.delete(material);
                continue;
              }
              updatedInstances += batch.prepare();
              batch.mesh!.layers.mask = camera.layers.mask;
              batches++;
              instances += n;
              this.list.push(batch.mesh!);
            }
            if (!byMaterial.size) this.buckets.delete(geometry);
          }
        }
        // Draw without reparenting the source meshes or firing scene events.
        scene.children = this.list;
        scene.matrixWorldAutoUpdate = false;
        renderer.render(scene, camera);
      } catch (error) {
        this.reusable = false;
        throw error;
      } finally {
        scene.children = children;
        scene.matrixWorldAutoUpdate = true;
        for (const batch of this.edits) batch.edits.length = 0;
        this.edits.length = 0;
      }
    }
    const { calls, triangles } = renderer.info.render;
    this.stats = {
      calls,
      triangles,
      instances,
      batches,
      updatedInstances,
      incremental,
      visitedNodes: this.visited,
    };
  }

  dispose() {
    this.reusable = false;
    this.plan.length = 0;
    this.bounds.clear();
    this.list.length = 0;
    this.materials.clear();
    for (const group of this.buckets.values()) for (const batch of group.values()) batch.mesh?.dispose();
    this.buckets.clear();
  }
}
