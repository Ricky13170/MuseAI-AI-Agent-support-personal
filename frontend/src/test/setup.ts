import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Dọn dẹp giao diện React sau mỗi bài test
afterEach(() => {
  cleanup()

  // Khôi phục các mock đã tạo bằng vi.spyOn()
  vi.restoreAllMocks()
})
