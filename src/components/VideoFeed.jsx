import { useRef, useState, useEffect } from "react";

export const VideoFeed = ({ ref, source, file, onFrame }) => {
  const fallbackRef = useRef(null);
  const videoRef = ref ?? fallbackRef;
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const videoEl = videoRef.current;
    let cancelled = false;
    let stream = null;
    let objectUrl = null;

    if (source === "camera") {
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
    } else if (file) {
      objectUrl = URL.createObjectURL(file);
      videoEl.src = objectUrl;
      videoEl.onloadeddata = () => setIsPlaying(true);
      const playPromise = videoEl.play();
      if (playPromise?.catch) playPromise.catch(() => {});
    }

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      videoEl.onloadeddata = null;
      videoEl.srcObject = null;
      videoEl.removeAttribute("src");
      setIsPlaying(false);
    };
  }, [source, file, videoRef]);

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
      <video ref={videoRef} autoPlay playsInline muted loop data-testid="video-feed" />
    </div>
  );
};
