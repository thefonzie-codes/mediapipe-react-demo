import { useEffect, useState } from "react";

export const SettingsPanel = ({ mode, settings, onSettingsChange }) => {
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const commit = (patch) => onSettingsChange({ ...settings, ...patch });

  return (
    <div
      style={{
        maxWidth: "640px",
        margin: "0 auto 20px",
        padding: "12px 16px",
        border: "1px solid #d9d9d9",
        borderRadius: "6px",
        background: "#fafafa",
        fontFamily: "sans-serif",
        fontSize: "14px",
      }}
    >
      <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
        <label style={{ flex: "1 1 200px", display: "block" }}>
          <div>
            {mode.confidenceLabel}:{" "}
            <strong data-testid="confidence-value">{Math.round(draft.confidence * 100)}%</strong>
          </div>
          <input
            type="range"
            min="0.05"
            max="1"
            step="0.05"
            value={draft.confidence}
            aria-label={mode.confidenceLabel}
            onChange={(e) => setDraft((prev) => ({ ...prev, confidence: Number(e.target.value) }))}
            onPointerUp={() => commit({ confidence: draft.confidence })}
            onKeyUp={() => commit({ confidence: draft.confidence })}
            style={{ width: "100%" }}
          />
        </label>

        <label style={{ flex: "1 1 200px", display: "block" }}>
          <div>
            {mode.countLabel}: <strong data-testid="count-value">{draft.count}</strong>
          </div>
          <input
            type="range"
            min="1"
            max={mode.countMax}
            step="1"
            value={draft.count}
            aria-label={mode.countLabel}
            onChange={(e) => setDraft((prev) => ({ ...prev, count: Number(e.target.value) }))}
            onPointerUp={() => commit({ count: draft.count })}
            onKeyUp={() => commit({ count: draft.count })}
            style={{ width: "100%" }}
          />
        </label>
      </div>
    </div>
  );
};
