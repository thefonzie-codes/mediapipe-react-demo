import { useEffect, useRef } from "react";
import {
  DrawingUtils,
  FaceLandmarker,
  HandLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

const drawLandmarksLoop = (drawingUtils, landmarks, connections, style) => {
  if (connections) {
    drawingUtils.drawConnectors(landmarks, connections, style.connectors);
  }
  drawingUtils.drawLandmarks(landmarks, style.landmarks);
};

const draw = (ctx, drawingUtils, mode, results) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  if (mode === "face") {
    for (const landmarks of results.faceLandmarks ?? []) {
      drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_TESSELATION,
        { color: "#C0C0C070", lineWidth: 1 },
      );
      drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, {
        color: "#FF3030",
      });
      drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, {
        color: "#30FF30",
      });
      drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, {
        color: "#E0E0E0",
      });
      drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, {
        color: "#E0E0E0",
      });
      drawingUtils.drawLandmarks(landmarks, { color: "#FF3030", radius: 2 });
    }
    return;
  }

  if (mode === "pose") {
    for (const landmarks of results.landmarks ?? []) {
      drawLandmarksLoop(drawingUtils, landmarks, PoseLandmarker.POSE_CONNECTIONS, {
        connectors: { color: "#00FF00", lineWidth: 4 },
        landmarks: { color: "#FF0000", lineWidth: 1, radius: 3 },
      });
    }
    return;
  }

  if (mode === "gesture") {
    for (const landmarks of results.landmarks ?? []) {
      drawLandmarksLoop(drawingUtils, landmarks, HandLandmarker.HAND_CONNECTIONS, {
        connectors: { color: "#00FF00", lineWidth: 4 },
        landmarks: { color: "#FF0000", lineWidth: 1, radius: 3 },
      });
    }
    const gesture = results.gestures?.[0]?.[0];
    if (gesture?.categoryName) {
      ctx.font = "16px sans-serif";
      ctx.fillStyle = "#FF0000";
      ctx.fillText(
        `${gesture.categoryName} (${Math.round((gesture.score ?? 0) * 100)}%)`,
        10,
        24,
      );
    }
    return;
  }

  if (mode === "object") {
    for (const detection of results.detections ?? []) {
      if (detection.boundingBox) {
        drawingUtils.drawBoundingBox(detection.boundingBox, {
          color: "#FF0000",
          fillColor: "rgba(255, 0, 0, 0.15)",
          lineWidth: 4,
        });
        const category = detection.categories?.[0];
        if (category?.categoryName) {
          ctx.font = "16px sans-serif";
          ctx.fillStyle = "#FF0000";
          ctx.fillText(
            `${category.categoryName} ${Math.round((category.score ?? 0) * 100)}%`,
            detection.boundingBox.originX,
            detection.boundingBox.originY - 6,
          );
        }
      }
      if (detection.keypoints?.length) {
        drawingUtils.drawLandmarks(detection.keypoints, { color: "#00FF00", radius: 3 });
      }
    }
  }
};

export const OverlayCanvas = ({ videoRef, mode, results }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || !results) return;

    if (
      video.videoWidth > 0 &&
      (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)
    ) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    draw(ctx, new DrawingUtils(ctx), mode, results);
  }, [results, mode, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="overlay-canvas"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    />
  );
};
