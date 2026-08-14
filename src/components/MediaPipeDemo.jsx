import { useCallback, useEffect, useRef, useState } from "react";
import { CameraFeed } from "./CameraFeed";
import { OverlayCanvas } from "./OverlayCanvas";
import {
  FilesetResolver,
  FaceLandmarker,
  ObjectDetector,
  PoseLandmarker,
  GestureRecognizer,
} from "@mediapipe/tasks-vision";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";
const MODEL_BASE = "https://storage.googleapis.com/mediapipe-models";

const MODES = [
  {
    key: "face",
    label: "Facial Recognition",
    create: (resolver) =>
      FaceLandmarker.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
        },
        runningMode: "VIDEO",
        numFaces: 1,
      }),
    detect: (detector, video, ts) => detector.detectForVideo(video, ts),
  },
  {
    key: "object",
    label: "Object Detection",
    create: (resolver) =>
      ObjectDetector.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite`,
        },
        runningMode: "VIDEO",
        maxResults: 3,
      }),
    detect: (detector, video, ts) => detector.detectForVideo(video, ts),
  },
  {
    key: "pose",
    label: "Pose Detection",
    create: (resolver) =>
      PoseLandmarker.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
        },
        runningMode: "VIDEO",
        numPoses: 1,
      }),
    detect: (detector, video, ts) => detector.detectForVideo(video, ts),
  },
  {
    key: "gesture",
    label: "Gesture Detection",
    create: (resolver) =>
      GestureRecognizer.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task`,
        },
        runningMode: "VIDEO",
        numHands: 1,
      }),
    detect: (detector, video, ts) => detector.recognizeForVideo(video, ts),
  },
];

export const MediaPipeDemo = () => {
  const [mode, setMode] = useState("face");
  const [resolver, setResolver] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState(null);

  const videoRef = useRef(null);
  const detectorRef = useRef(null);
  const lastTsRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setIsLoading(true);
      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
        if (cancelled) return;
        setResolver(fileset);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!resolver) return;

    let cancelled = false;
    const config = MODES.find((m) => m.key === mode) ?? MODES[0];

    const setup = async () => {
      setIsLoading(true);
      setResults(null);
      try {
        const detector = await config.create(resolver);
        if (cancelled) {
          detector.close();
          return;
        }
        detectorRef.current = { detector, detect: config.detect };
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    setup();

    return () => {
      cancelled = true;
      detectorRef.current?.detector?.close();
      detectorRef.current = null;
    };
  }, [mode, resolver]);

  const handleFrame = useCallback((video) => {
    const { detector, detect } = detectorRef.current ?? {};
    if (!detector || !video || video.readyState < 2) return;

    const ts = performance.now();
    if (ts - lastTsRef.current < 1000 / 30) return;
    lastTsRef.current = ts;

    setResults(detect(detector, video, ts));
  }, []);

  return (
    <div style={{ minHeight: "100vh", fontFamily: "sans-serif", padding: "20px" }}>
      <h1 style={{ textAlign: "center", marginBottom: "20px" }}>
        MediaPipe React Demo
      </h1>

      <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginBottom: "20px", flexWrap: "wrap" }}>
        {MODES.map((m) => (
          <button
            key={m.key}
            onClick={() => setMode(m.key)}
            style={{
              padding: "8px 16px",
              border: "1px solid " + (mode === m.key ? "#1890ff" : "#d9d9d9"),
              borderRadius: "4px",
              background: mode === m.key ? "#1890ff" : "#fff",
              color: mode === m.key ? "#fff" : "#1890ff",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {isLoading && <p style={{ textAlign: "center", color: "#888" }}>Loading models...</p>}

      {resolver && (
        <div style={{ position: "relative", width: "100%", maxWidth: "640px", margin: "0 auto" }}>
          <CameraFeed ref={videoRef} onFrame={handleFrame} />
          <OverlayCanvas videoRef={videoRef} mode={mode} results={results} />
        </div>
      )}

      {results && (
        <div style={{ marginTop: "20px", textAlign: "center" }}>
          <pre style={{ fontSize: "12px", color: "#555", maxHeight: "400px", overflow: "auto" }}>
            {JSON.stringify(results, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
