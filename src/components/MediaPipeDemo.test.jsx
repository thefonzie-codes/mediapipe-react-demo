import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { MediaPipeDemo } from './MediaPipeDemo.jsx'

const drawingUtilsInstances = vi.hoisted(() => [])
const detectorInstances = vi.hoisted(() => [])

vi.mock('@mediapipe/tasks-vision', () => {
  const makeFakeDetector = () => {
    const result = {
      faceLandmarks: [[{ x: 0.5, y: 0.5, z: 0 }]],
      landmarks: [[{ x: 0.5, y: 0.5, z: 0 }]],
      detections: [
        {
          categories: [{ categoryName: 'cat', score: 0.9 }],
          boundingBox: { originX: 10, originY: 20, width: 50, height: 60 },
          keypoints: [],
        },
      ],
      gestures: [[{ categoryName: 'Thumb_Up', score: 0.9 }]],
    }
    const detector = {
      detectForVideo: vi.fn().mockReturnValue(result),
      recognizeForVideo: vi.fn().mockReturnValue(result),
      close: vi.fn(),
    }
    detectorInstances.push(detector)
    return detector
  }

  class DrawingUtils {
    constructor(ctx) {
      this.ctx = ctx
      this.drawLandmarks = vi.fn()
      this.drawConnectors = vi.fn()
      this.drawBoundingBox = vi.fn()
      drawingUtilsInstances.push(this)
    }
  }

  return {
    DrawingUtils,
    FilesetResolver: {
      forVisionTasks: vi.fn().mockResolvedValue({ wasmFileset: true }),
    },
    FaceLandmarker: Object.assign(
      { createFromOptions: vi.fn(() => Promise.resolve(makeFakeDetector())) },
      {
        FACE_LANDMARKS_TESSELATION: [],
        FACE_LANDMARKS_RIGHT_EYE: [],
        FACE_LANDMARKS_LEFT_EYE: [],
        FACE_LANDMARKS_FACE_OVAL: [],
        FACE_LANDMARKS_LIPS: [],
      }
    ),
    ObjectDetector: { createFromOptions: vi.fn(() => Promise.resolve(makeFakeDetector())) },
    PoseLandmarker: Object.assign(
      { createFromOptions: vi.fn(() => Promise.resolve(makeFakeDetector())) },
      { POSE_CONNECTIONS: [] }
    ),
    GestureRecognizer: { createFromOptions: vi.fn(() => Promise.resolve(makeFakeDetector())) },
    HandLandmarker: Object.assign(
      { createFromOptions: vi.fn(() => Promise.resolve(makeFakeDetector())) },
      { HAND_CONNECTIONS: [] }
    ),
  }
})

const lastDrawingUtils = () => drawingUtilsInstances.at(-1)

describe('MediaPipeDemo', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(2)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      canvas: { width: 0, height: 0 },
      clearRect: vi.fn(),
      fillText: vi.fn(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    drawingUtilsInstances.length = 0
    detectorInstances.length = 0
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

    const video = await screen.findByTestId('video-feed')
    expect(video).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.queryByText('Loading models...')).not.toBeInTheDocument()
    })
  })

  it('renders the overlay canvas on top of the camera feed', async () => {
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')
    expect(await screen.findByTestId('overlay-canvas')).toBeInTheDocument()
  })

  it('displays detection results once frames are processed', async () => {
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')

    expect(await screen.findByText(/detections/)).toBeInTheDocument()
  })

  it('minimizes and re-expands the detection results', async () => {
    const user = userEvent.setup()
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')
    expect(await screen.findByText(/detections/)).toBeInTheDocument()

    const minimize = screen.getByRole('button', { name: 'Minimize' })
    await user.click(minimize)

    expect(screen.queryByText(/detections/)).not.toBeInTheDocument()

    const expand = screen.getByRole('button', { name: 'Expand' })
    await user.click(expand)

    expect(await screen.findByText(/detections/)).toBeInTheDocument()
  })

  it('draws face landmarks on the overlay in face mode', async () => {
    render(<MediaPipeDemo />)

    await screen.findByTestId('overlay-canvas')

    await waitFor(() => {
      expect(lastDrawingUtils()?.drawConnectors).toHaveBeenCalled()
    })

    const drawing = lastDrawingUtils()
    expect(drawing.drawConnectors).toHaveBeenCalledWith(
      [{ x: 0.5, y: 0.5, z: 0 }],
      [],
      { color: '#C0C0C070', lineWidth: 1 }
    )
    expect(drawing.drawLandmarks).toHaveBeenCalled()
  })

  it('runs gesture mode with recognizeForVideo and draws the hand/gesture overlay', async () => {
    const user = userEvent.setup()
    render(<MediaPipeDemo />)

    await screen.findByTestId('overlay-canvas')

    await user.click(screen.getByRole('button', { name: 'Gesture Detection' }))

    const gestureDetector = detectorInstances.at(-1)
    await waitFor(() => {
      expect(gestureDetector.recognizeForVideo).toHaveBeenCalled()
    })
    expect(gestureDetector.detectForVideo).not.toHaveBeenCalled()

    await waitFor(() => {
      expect(lastDrawingUtils()?.drawConnectors).toHaveBeenCalled()
    })
    expect(lastDrawingUtils().ctx.fillText).toHaveBeenCalledWith(expect.stringContaining('Thumb_Up'), 10, 24)
  })

  it('switches detection mode when a button is clicked', async () => {
    const user = userEvent.setup()
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')

    const objectButton = screen.getByRole('button', { name: 'Object Detection' })
    await user.click(objectButton)

    expect(objectButton).toHaveStyle('border-color: rgb(24, 144, 255)')
    expect(screen.getByRole('button', { name: 'Facial Recognition' })).not.toHaveStyle(
      'border-color: rgb(24, 144, 255)'
    )
  })

  it('recreates the detector with the new confidence threshold', async () => {
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')

    const slider = screen.getByRole('slider', { name: 'Face detection confidence' })
    expect(screen.getByTestId('confidence-value')).toHaveTextContent('50%')

    fireEvent.change(slider, { target: { value: '0.8' } })
    fireEvent.pointerUp(slider)

    expect(screen.getByTestId('confidence-value')).toHaveTextContent('80%')

    await waitFor(() => {
      expect(FaceLandmarker.createFromOptions.mock.calls.at(-1)[1]).toMatchObject({
        minFaceDetectionConfidence: 0.8,
      })
    })
  })

  it('recreates the detector with the new max detections', async () => {
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')

    const slider = screen.getByRole('slider', { name: 'Max faces' })
    fireEvent.change(slider, { target: { value: '3' } })
    fireEvent.pointerUp(slider)

    expect(screen.getByTestId('count-value')).toHaveTextContent('3')

    await waitFor(() => {
      expect(FaceLandmarker.createFromOptions.mock.calls.at(-1)[1]).toMatchObject({
        numFaces: 3,
      })
    })
  })

  it('analyzes an uploaded video file', async () => {
    const user = userEvent.setup()
    render(<MediaPipeDemo />)

    await screen.findByTestId('video-feed')

    await user.click(screen.getByRole('button', { name: 'Upload Video' }))

    const file = new File(['dummy'], 'sample.mp4', { type: 'video/mp4' })
    await user.upload(screen.getByLabelText('Choose a video file'), file)

    const video = screen.getByTestId('video-feed')
    await waitFor(() => {
      expect(video.src).toContain('blob:mock')
    })

    fireEvent.loadedData(video)

    expect(await screen.findByText(/detections/)).toBeInTheDocument()
  })
})
