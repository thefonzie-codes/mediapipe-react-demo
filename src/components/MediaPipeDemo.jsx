import { useCallback, useEffect, useRef, useState } from "react";
import { VideoFeed } from "./VideoFeed";
import { OverlayCanvas } from "./OverlayCanvas";
import { SettingsPanel } from "./SettingsPanel";
import {
  FilesetResolver,
  FaceLandmarker,
  ObjectDetector,
  PoseLandmarker,
  GestureRecognizer,
} from "@mediapipe/tasks-vision";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";
const MODEL_BASE = "https://storage.googleapis.com/mediapipe-models";

const DEFAULT_SETTINGS = {
  face: { confidence: 0.5, count: 1 },
  object: { confidence: 0.5, count: 3 },
  pose: { confidence: 0.5, count: 1 },
  gesture: { confidence: 0.5, count: 1 },
};

const MODES = [
  {
    key: "face",
    label: "Facial Recognition",
    confidenceLabel: "Face detection confidence",
    countLabel: "Max faces",
    countMax: 5,
    create: (resolver, { confidence, count }) =>
      FaceLandmarker.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
        },
        runningMode: "VIDEO",
        numFaces: count,
        minFaceDetectionConfidence: confidence,
        minFacePresenceConfidence: confidence,
        minTrackingConfidence: confidence,
      }),
    detect: (detector, video, ts) => detector.detectForVideo(video, ts),
  },
  {
    key: "object",
    label: "Object Detection",
    confidenceLabel: "Object confidence",
    countLabel: "Max objects",
    countMax: 10,
    create: (resolver, { confidence, count }) =>
      ObjectDetector.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite`,
        },
        runningMode: "VIDEO",
        maxResults: count,
        scoreThreshold: confidence,
      }),
    detect: (detector, video, ts) => detector.detectForVideo(video, ts),
  },
  {
    key: "pose",
    label: "Pose Detection",
    confidenceLabel: "Pose detection confidence",
    countLabel: "Max poses",
    countMax: 4,
    create: (resolver, { confidence, count }) =>
      PoseLandmarker.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
        },
        runningMode: "VIDEO",
        numPoses: count,
        minPoseDetectionConfidence: confidence,
        minPosePresenceConfidence: confidence,
        minTrackingConfidence: confidence,
      }),
    detect: (detector, video, ts) => detector.detectForVideo(video, ts),
  },
  {
    key: "gesture",
    label: "Gesture Detection",
    confidenceLabel: "Hand detection confidence",
    countLabel: "Max hands",
    countMax: 4,
    create: (resolver, { confidence, count }) =>
      GestureRecognizer.createFromOptions(resolver, {
        baseOptions: {
          modelAssetPath: `${MODEL_BASE}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task`,
        },
        runningMode: "VIDEO",
        numHands: count,
        minHandDetectionConfidence: confidence,
        minHandPresenceConfidence: confidence,
        minTrackingConfidence: confidence,
        cannedGesturesClassifierOptions: { scoreThreshold: confidence },
      }),
    detect: (detector, video, ts) => detector.recognizeForVideo(video, ts),
  },
];

export const MediaPipeDemo = () => {
  const [mode, setMode] = useState("face");
  const [source, setSource] = useState("camera");
  const [videoFile, setVideoFile] = useState(null);
  const [resolver, setResolver] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isResultsOpen, setIsResultsOpen] = useState(true);

  const videoRef = useRef(null);
  const detectorRef = useRef(null);
  const lastTsRef = useRef(0);

  const activeConfig = MODES.find((m) => m.key === mode) ?? MODES[0];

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
    const options = settings[mode];

    const setup = async () => {
      setIsLoading(true);
      setResults(null);
      try {
        const detector = await config.create(resolver, options);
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
  }, [mode, resolver, settings]);

  const handleFrame = useCallback((video) => {
    const { detector, detect } = detectorRef.current ?? {};
    if (!detector || !video || video.readyState < 2) return;

    const ts = performance.now();
    if (ts - lastTsRef.current < 1000 / 30) return;
    lastTsRef.current = ts;

    setResults(detect(detector, video, ts));
  }, []);

  return (
    <div style={{ minHeight: "100vh", fontFamily: "sans-serif", padding: "20px", boxSizing: "border-box" }}>
      <h1 style={{ textAlign: "center", marginBottom: "20px" }}>
        MediaPipe React Demo
      </h1>

      <div style={{ display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" }}>
        <aside style={{ flex: "0 0 280px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "16px",
              border: "1px solid #d9d9d9",
              borderRadius: "8px",
              background: "#fafafa",
            }}
          >
            <strong style={{ marginBottom: "4px" }}>Detection Mode</strong>
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => setMode(m.key)}
                style={{
                  padding: "10px 14px",
                  border: "1px solid " + (mode === m.key ? "#1890ff" : "#d9d9d9"),
                  borderRadius: "6px",
                  background: mode === m.key ? "#1890ff" : "#fff",
                  color: mode === m.key ? "#fff" : "#1890ff",
                  cursor: "pointer",
                  fontSize: "14px",
                  textAlign: "left",
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <SettingsPanel
            mode={activeConfig}
            settings={settings[mode]}
            onSettingsChange={(next) =>
              setSettings((prev) => ({ ...prev, [mode]: next }))
            }
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "16px",
              border: "1px solid #d9d9d9",
              borderRadius: "8px",
              background: "#fafafa",
            }}
          >
            <strong style={{ marginBottom: "4px" }}>Video Source</strong>
            <div style={{ display: "flex", gap: "8px" }}>
              {[
                { key: "camera", label: "Live Camera" },
                { key: "file", label: "Upload Video" },
              ].map((s) => (
                <button
                  key={s.key}
                  onClick={() => setSource(s.key)}
                  style={{
                    flex: 1,
                    padding: "10px 14px",
                    border: "1px solid " + (source === s.key ? "#1890ff" : "#d9d9d9"),
                    borderRadius: "6px",
                    background: source === s.key ? "#1890ff" : "#fff",
                    color: source === s.key ? "#fff" : "#1890ff",
                    cursor: "pointer",
                    fontSize: "14px",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {source === "file" && (
              <label
                style={{
                  display: "block",
                  fontSize: "13px",
                  color: "#888",
                  marginTop: "4px",
                }}
              >
                Choose a video file
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                  style={{ display: "block", marginTop: "6px", fontSize: "12px" }}
                />
              </label>
            )}

            {source === "file" && videoFile && (
              <div style={{ fontSize: "12px", color: "#555", wordBreak: "break-all" }}>
                {videoFile.name}
              </div>
            )}
          </div>
        </aside>

        <main style={{ flex: "1 1 480px", minWidth: "300px", display: "flex", flexDirection: "column", gap: "16px" }}>
          {isLoading && <p style={{ textAlign: "center", color: "#888" }}>Loading models...</p>}

          {source === "file" && !videoFile && (
            <div
              style={{
                width: "100%",
                maxWidth: "640px",
                margin: "0 auto",
                aspectRatio: "16 / 9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px dashed #d9d9d9",
                borderRadius: "8px",
                color: "#888",
                fontSize: "14px",
              }}
            >
              Choose a video file from the sidebar to analyze
            </div>
          )}

          {(source === "camera" || videoFile) && resolver && (
            <div style={{ position: "relative", width: "100%", maxWidth: "640px", margin: "0 auto" }}>
              <VideoFeed ref={videoRef} source={source} file={videoFile} onFrame={handleFrame} />
              <OverlayCanvas videoRef={videoRef} mode={mode} results={results} />
            </div>
          )}

          {results && (
            <div
              style={{
                maxWidth: "640px",
                width: "100%",
                margin: "0 auto",
                border: "1px solid #d9d9d9",
                borderRadius: "8px",
                background: "#fafafa",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 16px",
                }}
              >
                <strong>Detection Results</strong>
                <button
                  onClick={() => setIsResultsOpen((open) => !open)}
                  aria-expanded={isResultsOpen}
                  aria-label={isResultsOpen ? "Minimize" : "Expand"}
                  style={{
                    padding: "4px 12px",
                    border: "1px solid #d9d9d9",
                    borderRadius: "4px",
                    background: "#fff",
                    color: "#1890ff",
                    cursor: "pointer",
                    fontSize: "16px",
                    lineHeight: 1,
                  }}
                >
                  {isResultsOpen ? "\u2303" : "\u2304"}
                </button>
              </div>
              {isResultsOpen && (
                <pre
                  style={{
                    fontSize: "12px",
                    color: "#555",
                    maxHeight: "300px",
                    overflow: "auto",
                    margin: 0,
                    padding: "12px 16px",
                    borderTop: "1px solid #e8e8e8",
                    textAlign: "left",
                  }}
                >
                  {JSON.stringify(results, null, 2)}
                </pre>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
