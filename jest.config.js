/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  transform: {
    '^.+\\.[tj]sx?$': [
      'ts-jest',
      {
        tsconfig: {
          allowJs: true,
          module: 'commonjs',
          esModuleInterop: true,
          types: ['jest', 'node'],
        },
      },
    ],
  },
  transformIgnorePatterns: ['node_modules/(?!(@noble)/)'],
  setupFiles: ['<rootDir>/src/__tests__/setupTests.ts'],
  clearMocks: true,
};
