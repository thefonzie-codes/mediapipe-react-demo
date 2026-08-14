import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MediaPipeDemo } from './MediaPipeDemo.jsx'

vi.mock('@mediapipe/tasks-vision', () => {
  const makeFakeDetector = () => ({
    detectForVideo: vi.fn().mockReturnValue({ detections: [{ categories: [] }] }),
    close: vi.fn(),
  })

  return {
    FilesetResolver: {
      forVisionTasks: vi.fn().mockResolvedValue({ wasmFileset: true }),
    },
    FaceLandmarker: { createFromOptions: vi.fn().mockResolvedValue(makeFakeDetector()) },
    ObjectDetector: { createFromOptions: vi.fn().mockResolvedValue(makeFakeDetector()) },
    PoseLandmarker: { createFromOptions: vi.fn().mockResolvedValue(makeFakeDetector()) },
    GestureRecognizer: { createFromOptions: vi.fn().mockResolvedValue(makeFakeDetector()) },
  }
})

describe('MediaPipeDemo', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(2)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('renders the heading and all four mode buttons', () => {
    render(<MediaPipeDemo />)

    expect(screen.getByRole('heading', { name: 'MediaPipe React Demo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Facial Recognition' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Object Detection' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pose Detection' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gesture Detection' })).toBeInTheDocument()
  })

  it('shows a loading message while models load, then mounts the camera feed', async () => {
    render(<MediaPipeDemo />)

    expect(screen.getByText('Loading models...')).toBeInTheDocument()

    const video = await screen.findByTestId('camera-video')
    expect(video).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.queryByText('Loading models...')).not.toBeInTheDocument()
    })
  })

  it('displays detection results once frames are processed', async () => {
    render(<MediaPipeDemo />)

    await screen.findByTestId('camera-video')

    expect(await screen.findByText(/detections/)).toBeInTheDocument()
  })

  it('switches detection mode when a button is clicked', async () => {
    const user = userEvent.setup()
    render(<MediaPipeDemo />)

    await screen.findByTestId('camera-video')

    const objectButton = screen.getByRole('button', { name: 'Object Detection' })
    await user.click(objectButton)

    expect(objectButton).toHaveStyle('border-color: rgb(24, 144, 255)')
    expect(screen.getByRole('button', { name: 'Facial Recognition' })).not.toHaveStyle(
      'border-color: rgb(24, 144, 255)'
    )
  })
})
