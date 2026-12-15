// Two projects: the unit tests, and the scenario tests that run the whole app against the fake
// device (test-helpers/fakeDevice, docs/dev/history/technical-design-quality-hardening.md §4).
// Coverage (npm run coverage, docs/dev/history/technical-design-test-tiers.md §3.5): every source file counts,
// also the ones no test loads; the summary feeds the area matrix (scripts/coverage-report.mjs), lcov is for reading.
module.exports = {
  collectCoverageFrom: ['App.tsx', 'src/**/*.{ts,tsx}', '!src/generated/**'],
  coverageReporters: ['json-summary', 'lcov'],
  // A loaded machine (coverage, every worker busy) can take far longer than Jest's 5 s for a scenario's
  // first render. A test cut off by the timeout keeps rendering after its teardown and fails others with it.
  testTimeout: 30000,
  projects: [
    {
      displayName: 'unit',
      preset: 'react-native',
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/scenarios/'],
      setupFiles: ['<rootDir>/test-helpers/jestSetup.ts'],
      setupFilesAfterEnv: ['<rootDir>/test-helpers/jestAfterEnv.ts'],
    },
    {
      displayName: 'scenarios',
      preset: 'react-native',
      testMatch: ['<rootDir>/__tests__/scenarios/**/*.test.ts?(x)'],
      setupFiles: ['<rootDir>/test-helpers/jestSetup.ts', '<rootDir>/test-helpers/fakeDevice/setup.ts'],
      setupFilesAfterEnv: ['<rootDir>/test-helpers/jestAfterEnv.ts'],
    },
  ],
};
