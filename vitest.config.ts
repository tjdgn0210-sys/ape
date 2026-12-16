import path from 'node:path';

import { defineConfig } from 'vitest/config';

// 규칙(시간표 생성·시작·정산·회복·알림 계산)은 모두 순수 함수나 저장소라서 노드에서 바로 검사한다.
// 네이티브 모듈은 tests/setup.ts에서 가짜로 바꾼다.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
});
