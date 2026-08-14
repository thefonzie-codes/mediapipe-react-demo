import '@testing-library/jest-dom/vitest'

Object.defineProperty(navigator, 'mediaDevices', {
  value: {
    getUserMedia: vi.fn().mockResolvedValue({
      getVideoTracks: () => [{ stop: vi.fn() }],
      getTracks: () => [{ stop: vi.fn() }],
    }),
  },
  configurable: true,
})

globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16)
globalThis.cancelAnimationFrame = (id) => clearTimeout(id)

URL.createObjectURL = vi.fn(() => 'blob:mock-video')
URL.revokeObjectURL = vi.fn()

HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
