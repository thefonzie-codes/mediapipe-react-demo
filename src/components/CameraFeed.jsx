import { useRef, useState, useEffect } from "react";

export const CameraFeed = ({ ref, onFrame }) => {
  const fallbackRef = useRef(null);
  const videoRef = ref ?? fallbackRef;
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const videoEl = videoRef.current;
    let cancelled = false;
    let stream = null;

    const startCamera = async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        videoEl.srcObject = s;
        setIsPlaying(true);

        const track = s.getVideoTracks()[0];
        track.onended = () => setIsPlaying(false);
      } catch (err) {
        console.error("Camera access denied:", err);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
      videoEl.srcObject = null;
      setIsPlaying(false);
    };
  }, [videoRef]);

  useEffect(() => {
    if (!isPlaying || !onFrame) return;

    const videoEl = videoRef.current;
    let animationId;

    const tick = () => {
      if (videoEl.readyState >= 2) {
        onFrame(videoEl);
      }
      animationId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [isPlaying, onFrame, videoRef]);

  return (
    <div style={{ width: "100%", height: "auto" }}>
      <video ref={videoRef} autoPlay playsInline data-testid="camera-video" />
    </div>
  );
};
