module.exports = {
  preset: 'jest-expo',
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/firebase/setupIntegration.ts'],
  testMatch: ['<rootDir>/tests/firebase/**/*.test.ts'],
  testTimeout: 30000,
};
