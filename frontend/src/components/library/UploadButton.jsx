import { useRef, useState } from "react";

export default function UploadButton({ onUpload, uploading, disabled }) {
  const input = useRef(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(null);

  async function handleChange(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    setError(null);
    setMessage(file.name);
    try {
      const saved = await onUpload(file);
      setMessage(`Added ${saved.title}`);
    } catch (err) {
      setMessage("");
      setError(err.message);
    }
  }

  return (
    <div className="file-upload">
      <button className="upload-btn" onClick={() => input.current.click()} disabled={disabled || uploading}>
        {uploading ? "Uploading…" : "+ Add book"}
      </button>
      <input type="file" hidden ref={input} accept=".epub,.pdf" onChange={handleChange} />
      {error
        ? <span role="alert">{error}</span>
        : <span role="status">{message || "EPUB or PDF"}</span>}
    </div>
  );
}
