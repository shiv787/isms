module.exports = {
  testEnvironment: 'node',
  testTimeout: 15000,
  testMatch: ['**/tests/**/*.test.js'],
  globalSetup: '<rootDir>/tests/setup/globalSetup.js',
  collectCoverageFrom: [
    'server/**/*.js',
    '!server/index.js'
  ]
};
