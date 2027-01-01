import { ComponentRenderer, Element, type ElementConfig } from '@kinyo/ui/core';
import { Group, type Object3D } from 'three';
import { componentGroup } from './groups';

export type Resource = { dispose(): void };
type Factory<T extends Resource = Resource> = () => T;

export interface Resources {
  /** The component holds this resource until unmount. */
  own<T extends Resource>(resource: T): T;
  /** A stable factory is evaluated once while any component in this scene uses it. */
  shared<T extends Resource>(factory: Factory<T>): T;
}
export interface ObjectContext extends Resources {
  group: Group;
}

declare module '@kinyo/ui/core' {
  interface RenderContexts {
    threeObject: ObjectContext;
  }
}

function finish<T>(items: Iterable<T>, dispose: (item: T) => void) {
  let failed = false;
  let first: unknown;
  for (const item of items) {
    try {
      dispose(item);
    } catch (error) {
      if (!failed) first = error;
      failed = true;
    }
  }
  if (failed) throw first;
}

// Sharing is scoped to one scene. Two factories may deliberately return
// the same resource. Count the actual owners of that resource only once.
class Pool {
  frame?: SceneOwner<object>[];
  changes?: Group[];
  visiting = false;
  structureChanged = false;
  readonly entries = new Map<Factory, Resource>();
  private readonly refs = new Map<Resource, { count: number; factories?: Set<Factory> }>();
  private readonly released = new WeakSet<Resource>();

  hold(value: Resource, acquire: boolean, factory?: Factory) {
    let ref = this.refs.get(value);
    if (!ref) this.refs.set(value, (ref = { count: 0 }));
    if (acquire) ref.count++;
    if (factory) (ref.factories ??= new Set()).add(factory);
  }

  release(value: Resource) {
    const ref = this.refs.get(value)!;
    if (--ref.count) return;
    this.refs.delete(value);
    if (ref.factories) for (const factory of ref.factories) this.entries.delete(factory);
    this.released.add(value);
    value.dispose();
  }

  // A factory can synchronously tear down the scene before returning.
  // Only a fresh, unowned result needs cleanup in that case.
  discard(value: Resource) {
    if (this.refs.has(value) || this.released.has(value)) return;
    this.released.add(value);
    value.dispose();
  }
}

type Node = ThreeComponent<object>;
type Constructor<C extends Node> = new (config: ElementConfig) => C;

// Associate only component boundaries. A mesh may move between groups, and
// its draw slot may change without changing its logical owner.
const owners = new WeakMap<Object3D, Node>();

/** @internal */
export function componentOf(object: Object3D) {
  for (let node: Object3D | null = object; node; node = node.parent) {
    const component = owners.get(node);
    if (component) return component;
  }
}

// Both the WebGL root and a nested object can own keyed descendants.
// Nothing here knows about draw order, materials or instance buffer slots.
export abstract class SceneOwner<P extends object> extends Element<P> {
  private pool?: Pool;
  private held?: Set<Resource>;
  private nodes?: Map<string, Node>;
  private next?: Map<string, Node>;
  private container?: Object3D;
  private cursor?: IterableIterator<string>;
  private matched = 0;
  private prefix() {
    const next = new Map<string, Node>();
    if (this.matched && this.nodes) {
      for (const [key, node] of this.nodes) {
        next.set(key, node);
        if (next.size === this.matched) break;
      }
    }
    return next;
  }

  protected get hasObjects() {
    return !!this.nodes?.size;
  }

  protected resources(): Resources {
    const pool = (this.pool ??= new Pool());
    const hold = <T extends Resource>(value: T, factory?: Factory): T => {
      if (this.disposed) {
        pool.discard(value);
        throw Error('Cannot acquire resources after destroy');
      }
      const acquire = !this.held?.has(value);
      pool.hold(value, acquire, factory);
      if (acquire) {
        (this.held ??= new Set()).add(value);
      }
      return value;
    };
    return {
      own: (resource) => hold(resource),
      shared: <T extends Resource>(factory: Factory<T>) => {
        if (this.disposed) throw Error('Cannot acquire resources after destroy');
        let resource = pool.entries.get(factory) as T | undefined;
        if (!resource) {
          resource = hold(factory(), factory);
          pool.entries.set(factory, resource);
          return resource;
        }
        return hold(resource);
      },
    };
  }

  /** Declare one child during the synchronous update. Key identity is local to this parent. */
  protected child<C extends Node>(Component: Constructor<C>, key: string, props: C['props']): C {
    if (!this.container || this.disposed) throw Error('child() requires an active scene update');
    if (typeof key !== 'string') throw TypeError('A 3D child needs a string key');
    // Most repeated declarations have an identical key prefix. Only
    // materialize a second map when a key changes, moves or disappears.
    if (!this.next && this.nodes && (this.cursor ??= this.nodes.keys()).next().value === key) {
      const node = this.childMap[key];
      if (node && node.constructor === Component && !node.disposed && this.nodes.get(key) === node) {
        this.matched++;
        this.view.compose(node, props);
        return node as C;
      }
    }
    const next = (this.next ??= this.prefix());
    if (next.has(key)) throw Error('Duplicate 3D child key: ' + key);
    const previous = this.nodes?.get(key);
    if (this.childMap[key] && this.childMap[key] !== previous) throw Error('Conflicting child key: ' + key);
    let node = previous;
    if (!node || node.disposed || node.constructor !== Component) {
      node = new Component({ key, pixelRatio: this.PR, direct: false });
      node.pool = this.pool;
      node.view.bindParent(this);
      this.childMap[key] = node;
    }
    next.set(key, node);
    if (node !== previous) {
      if (this.pool!.changes) this.pool!.structureChanged = true;
      this.container.add(node.group);
    }
    this.view.compose(node, props);
    return node as C;
  }

  // One dispatch function for all retained objects. The renderer owns
  // only a host and its setup result, without an extra per-instance closure.
  /** @internal */
  protected static drawObject(this: ObjectRenderer) {
    const { host, task } = this;
    const pool = host.pool!;
    if (!pool.frame) return host.reconcile(host.group, task);
    const group = host.group;
    const changes = pool.changes;
    const branch = changes && !pool.visiting;
    if (branch) {
      changes.push(group);
      pool.visiting = true;
    }
    host.container = group;
    try {
      const result: unknown = task();
      if (result && typeof (result as Promise<unknown>).then === 'function')
        throw TypeError('3D updates must be synchronous');
    } finally {
      if (branch) pool.visiting = false;
      host.container = undefined;
      if (host.nodes || host.next) pool.frame.push(host);
    }
  }

  protected didSubmit() {
    if (this.pool) this.pool.structureChanged = false;
  }

  // The root only calls this for a set of independently scheduled children.
  // Publish the shallowest changed groups after the whole transaction commits.
  protected refreshObjects(refresh: () => void) {
    const pool = this.pool!;
    const changes: Group[] = [];
    pool.changes = changes;
    try {
      this.reconcile(undefined, refresh);
      return pool.structureChanged ? undefined : changes;
    } finally {
      pool.changes = undefined;
    }
  }

  protected reconcile(container: Object3D | undefined, update: () => void) {
    // Retire keys only when the outermost declaration succeeds. A later
    // sibling may throw after a nested parent already switched child types.
    const pool = this.pool!;
    const root = !pool.frame;
    const frame = (pool.frame ??= []);
    this.container = container;
    let ok = false;
    try {
      const result: unknown = update();
      if (result && typeof (result as Promise<unknown>).then === 'function')
        throw TypeError('3D updates must be synchronous');
      ok = true;
    } finally {
      this.container = undefined;
      if (container && (this.nodes || this.next)) frame.push(this);
      if (root) {
        pool.frame = undefined;
        // Postorder also releases tentative descendants before their parent.
        finish(frame, (parent) => parent.settle(ok));
      }
    }
  }

  private settle(commit: boolean) {
    if (this.disposed) return;
    const previous = this.nodes;
    if (commit && !this.next && this.matched && previous && this.matched !== previous.size)
      this.next = this.prefix();
    const same = !!previous && !this.next && this.matched === previous.size;
    this.cursor = undefined;
    this.matched = 0;
    const next = this.next;
    if (commit && same) return;
    if (!commit) {
      this.next = undefined;
      this.view.retryComposition();
      if (next)
        finish(next, ([key, node]) => {
          const old = previous?.get(key);
          if (node === old) return;
          if (old && !this.disposed) this.childMap[key] = old;
          else delete this.childMap[key];
          node.destroy();
        });
      return;
    }
    // A retiring child's hook may tear down this parent. Keep both maps
    // available until its remaining siblings have been visited.
    try {
      if (previous)
        finish(previous, ([key, node]) => {
          if (node === next?.get(key)) return;
          if (this.childMap[key] === node) delete this.childMap[key];
          node.destroy();
        });
    } finally {
      this.next = undefined;
      if (!this.disposed) this.nodes = next;
    }
  }

  protected releaseResources() {
    const held = this.held;
    this.held = undefined;
    const pool = this.pool!;
    if (held) finish(held, (item) => pool.release(item));
  }

  protected childrenForDisposal() {
    const children = super.childrenForDisposal();
    // A replacement already occupies childMap while its old instance is
    // still live until the enclosing scene update commits or rolls back.
    if (this.nodes)
      for (const [key, child] of this.nodes)
        if (!child.disposed && this.childMap[key] !== child) children.push(child);
    return children;
  }

  destroy() {
    if (this.disposed) return;
    if (this.pool) this.pool.structureChanged = true;
    try {
      super.destroy();
    } finally {
      if (this.nodes) for (const key of this.nodes.keys()) delete this.childMap[key];
      if (this.next) for (const key of this.next.keys()) delete this.childMap[key];
      this.cursor = undefined;
      this.nodes = this.next = undefined;
      try {
        this.releaseResources();
      } finally {
        this.pool = undefined;
      }
    }
  }
}

/** A retained 3D subtree with its own Motmot lifecycle, props and state.
 * Its meshes are rendered by the closest ThreeElement or ThreeStage. */
export abstract class ThreeComponent<P extends object = object> extends SceneOwner<P> {
  readonly group: Group = componentGroup();

  constructor(config: ElementConfig = {}) {
    super(config, false);
    owners.set(this.group, this);
  }

  /** @deprecated Implement render(context) in new components. */
  protected createObject?(context: ObjectContext): () => void;

  render(context: ObjectContext): () => void {
    if (!this.createObject) throw TypeError('ThreeComponent requires render(context)');
    return this.createObject(context);
  }

  /** @internal */
  buildRenderer() {
    const update = this.render(Object.assign(this.resources(), { group: this.group }));
    if (typeof update !== 'function') throw TypeError('render must return a synchronous update function');
    return new ObjectRenderer(this, update, ThreeComponent.drawObject);
  }

  destroy() {
    if (this.disposed) return;
    owners.delete(this.group);
    try {
      super.destroy();
    } finally {
      this.group.removeFromParent();
      this.group.clear();
    }
  }
}

class ObjectRenderer extends ComponentRenderer {
  constructor(readonly host: ThreeComponent, readonly task: () => void, draw: () => void) {
    super(draw);
  }
}
