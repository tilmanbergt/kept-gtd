// Origin: Manuscript (tilmanbergt/manuscript) src/supernote/penUpListener.ts.
import {PluginManager} from 'sn-plugin-lib';
import {errorMessage} from '../utils/errorMessage';
import {logWarn} from '../utils/log';

/**
 * NOTE's pen-up event and the plugin's life events (docs/dev/history/technical-design-day-page.md
 * §2.2, §4): one registration each, handed to every handler under its own key. Registered while
 * at least one handler is there. Handlers must stay tiny: the pen-up one runs on every stroke.
 */
const PEN_UP_EVENT = 'event_pen_up';
/** Registration order "always last": other plugins' listeners go first. */
const ORDER_LAST = 2;

type Handler = (payload: unknown, at: number) => void;

type Channel = {
  handlers: Map<string, Handler>;
  subscription: {remove: () => void} | null;
};

const penUps: Channel = {handlers: new Map(), subscription: null};
const life: Channel = {handlers: new Map(), subscription: null};

function dispatch(channel: Channel, payload: unknown): void {
  const at = Date.now();
  for (const [key, handler] of channel.handlers) {
    try {
      handler(payload, at);
    } catch (error) {
      logWarn('penUpListener: handler failed', key, errorMessage(error));
    }
  }
}

function add(channel: Channel, key: string, handler: Handler, register: () => {remove: () => void}): boolean {
  channel.handlers.set(key, handler);
  if (channel.subscription) {
    return true;
  }
  try {
    channel.subscription = register();
    return true;
  } catch (error) {
    logWarn('penUpListener: not registered', errorMessage(error));
    channel.subscription = null;
    channel.handlers.delete(key);
    return false;
  }
}

function remove(channel: Channel, key: string): void {
  channel.handlers.delete(key);
  if (channel.handlers.size > 0 || !channel.subscription) {
    return;
  }
  try {
    channel.subscription.remove();
  } catch (error) {
    logWarn('penUpListener: not removed', errorMessage(error));
  }
  channel.subscription = null;
}

/** Hands every pen-up's raw payload and arrival time to `handler`, under `key`. */
export function addPenUpHandler(key: string, handler: Handler): boolean {
  return add(penUps, key, handler, () =>
    PluginManager.registerEventListener(PEN_UP_EVENT, ORDER_LAST, {onMsg: (msg: unknown) => dispatch(penUps, msg)}),
  );
}

export function removePenUpHandler(key: string): void {
  remove(penUps, key);
}

export function hasPenUpHandler(key: string): boolean {
  return penUps.handlers.has(key);
}

/**
 * The plugin's life events (`registerPluginLifeListener`: 2 view in the foreground, 3 no view,
 * still running). The SDK replays the last event to a new listener.
 */
export function addLifeHandler(key: string, handler: Handler): boolean {
  return add(life, key, handler, () => PluginManager.registerPluginLifeListener({onMsg: (msg: unknown) => dispatch(life, msg)}));
}

export function removeLifeHandler(key: string): void {
  remove(life, key);
}
