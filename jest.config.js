module.exports = {
  preset: '@react-native/jest-preset',
  // scripts/ 의 테스트는 node 테스트 실행기로 돌립니다 (npm run test:scripts).
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/scripts/'],
  setupFiles: ['<rootDir>/jest/setup.js'],
  // ESM으로 배포되는 패키지도 Babel로 변환합니다.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native(-[a-z-]+)?|@react-native(-community)?|@react-navigation|marked|github-slugger)/)',
  ],
};
