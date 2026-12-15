/**
 * Jest setup for both projects (jest.config.js): makes errors that happen after a test was torn
 * down, or that no error boundary caught, fail with their own message instead of a follow-on one.
 */

// React reports an error no boundary caught by dispatching an ErrorEvent on `window`; the test
// environment has ErrorEvent but no dispatchEvent, so the report itself failed with "window.dispatchEvent
// is not a function" and hid the error. Rethrowing the event's error makes the test fail with it.
const testWindow = (global as unknown as {window?: {ErrorEvent?: unknown; dispatchEvent?: unknown}}).window;
if (testWindow && typeof testWindow.ErrorEvent === 'function' && typeof testWindow.dispatchEvent !== 'function') {
  testWindow.dispatchEvent = (event: {error?: unknown}) => {
    throw event.error;
  };
}

// react-native's Jest preset calls back requestAnimationFrame with jest.now(), which throws once the
// test file's environment is torn down - a frame requested at a test's end (the e-ink refresh asks for
// two) then fails whichever test runs next in that worker. Date.now() follows fake timers as well.
(global as unknown as {requestAnimationFrame: (cb: (time: number) => void) => unknown}).requestAnimationFrame = cb =>
  setTimeout(() => cb(Date.now()), 0);
