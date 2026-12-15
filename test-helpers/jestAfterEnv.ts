/**
 * Runs in every test file after Jest is set up (jest.config.js `setupFilesAfterEnv`): every tree a
 * test renders with react-test-renderer is unmounted when the test ends. A tree left mounted keeps
 * rendering when its pending work resolves - after the file's environment is torn down, where it
 * fails inside whichever test runs next in that worker. @testing-library/react-native cleans up its
 * own trees; the scenarios close the app in `scenario()`.
 */
import TestRenderer, {act} from 'react-test-renderer';

const mountedTrees: TestRenderer.ReactTestRenderer[] = [];
const create = TestRenderer.create;
(TestRenderer as {create: typeof TestRenderer.create}).create = (...args: Parameters<typeof TestRenderer.create>) => {
  const tree = create(...args);
  mountedTrees.push(tree);
  return tree;
};

afterEach(() => {
  const trees = mountedTrees.splice(0);
  if (trees.length === 0) return;
  act(() => {
    for (const tree of trees) tree.unmount();
  });
});
