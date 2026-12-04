// A recording stand-in for the Web Audio API, for the soundtrack unit tests. It keeps every node,
// every connection, every scheduled automation and every source start and stop, on a clock the
// test moves by hand.

export interface ParamEvent {
  readonly kind: "set" | "linear" | "exp" | "target" | "cancel";
  readonly value: number;
  readonly time: number;
}

export class FakeParam {
  value: number;
  readonly events: ParamEvent[] = [];
  readonly inputs: FakeNode[] = [];
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(value: number, time: number) {
    this.events.push({ kind: "set", value, time });
    this.value = value;
    return this;
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.events.push({ kind: "linear", value, time });
    return this;
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw new RangeError("exponential ramp to a value <= 0");
    this.events.push({ kind: "exp", value, time });
    return this;
  }
  setTargetAtTime(value: number, time: number) {
    this.events.push({ kind: "target", value, time });
    return this;
  }
  cancelScheduledValues(time: number) {
    this.events.push({ kind: "cancel", value: this.value, time });
    return this;
  }
  /** The last scheduled ramp or set value. */
  last(): ParamEvent | undefined {
    return [...this.events].reverse().find((e) => e.kind !== "cancel");
  }
}

export class FakeNode {
  readonly outputs: (FakeNode | FakeParam)[] = [];
  disconnected = false;
  readonly ctx: FakeContext;
  readonly kind: string;
  constructor(ctx: FakeContext, kind: string) {
    this.ctx = ctx;
    this.kind = kind;
    ctx.nodes.push(this);
  }
  connect(target: FakeNode | FakeParam) {
    this.outputs.push(target);
    if (target instanceof FakeParam) target.inputs.push(this);
    return target;
  }
  disconnect() {
    this.disconnected = true;
    this.outputs.length = 0;
  }
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1);
  constructor(ctx: FakeContext) {
    super(ctx, "gain");
  }
}

export class FakeFilter extends FakeNode {
  type = "lowpass";
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
  constructor(ctx: FakeContext) {
    super(ctx, "filter");
  }
}

export class FakeDynamics extends FakeNode {
  readonly threshold = new FakeParam(-24);
  readonly knee = new FakeParam(30);
  readonly ratio = new FakeParam(12);
  readonly attack = new FakeParam(0.003);
  readonly release = new FakeParam(0.25);
  constructor(ctx: FakeContext) {
    super(ctx, "dynamics");
  }
}

export class FakeSource extends FakeNode {
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  type = "sine";
  buffer: unknown = null;
  loop = false;
  readonly frequency = new FakeParam(440);
  readonly detune = new FakeParam(0);
  constructor(ctx: FakeContext, kind: "oscillator" | "buffer") {
    super(ctx, kind);
  }
  start(time = 0) {
    this.startedAt = time;
    this.ctx.started.push(this);
  }
  stop(time = this.ctx.currentTime) {
    this.stoppedAt = time;
  }
}

export class FakeContext {
  currentTime = 0;
  sampleRate = 8000;
  state: "running" | "suspended" | "closed" = "running";
  readonly nodes: FakeNode[] = [];
  readonly started: FakeSource[] = [];
  readonly destination: FakeNode;
  suspends = 0;
  resumes = 0;
  constructor() {
    this.destination = new FakeNode(this, "destination");
  }
  createGain() {
    return new FakeGain(this);
  }
  createBiquadFilter() {
    return new FakeFilter(this);
  }
  createDynamicsCompressor() {
    return new FakeDynamics(this);
  }
  createOscillator() {
    return new FakeSource(this, "oscillator");
  }
  createBufferSource() {
    return new FakeSource(this, "buffer");
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { length, getChannelData: () => data };
  }
  suspend() {
    this.suspends += 1;
    this.state = "suspended";
    return Promise.resolve();
  }
  resume() {
    this.resumes += 1;
    this.state = "running";
    return Promise.resolve();
  }
  of<T extends FakeNode>(kind: string): T[] {
    return this.nodes.filter((n) => n.kind === kind) as T[];
  }
}

/** Manual interval timers: the test calls `run()` to fire them. */
export function manualTimers() {
  const live = new Map<number, () => void>();
  let id = 0;
  return {
    setInterval: (fn: () => void) => {
      id += 1;
      live.set(id, fn);
      return id;
    },
    clearInterval: (handle: unknown) => void live.delete(handle as number),
    run: () => [...live.values()].forEach((fn) => fn()),
    count: () => live.size,
  };
}

/** Cast a fake to the DOM type it stands in for. */
export const asContext = (ctx: FakeContext): AudioContext => ctx as unknown as AudioContext;
