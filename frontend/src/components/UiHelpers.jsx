export function CopyButton({ text, label = "Copy", onToast }) {
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(String(text ?? ""));
      onToast?.("Copied to clipboard", "success");
    } catch {
      onToast?.("Copy failed", "error");
    }
  }

  return (
    <button type="button" className="btn btn-ghost btn-sm copy-btn" onClick={handleCopy}>
      {label}
    </button>
  );
}

export function MethodBadge({ method }) {
  const m = String(method || "GET").toUpperCase();
  return <span className={`method-badge method-${m.toLowerCase()}`}>{m}</span>;
}
