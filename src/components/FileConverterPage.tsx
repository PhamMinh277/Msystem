import { useCallback, useRef, useState } from "react";
import {
  convertFile,
  detectFormat,
  downloadBlob,
  formatLabel,
  slugName,
  targetFormats,
  type ConvertFormat,
  type ConversionJob,
} from "../services/file-convert";

interface FileConverterPageProps {
  t: (section: string, key: string, vars?: Record<string, string | number>) => string;
}

const ACCEPT_EXTENSIONS = ".docx,.pdf,.xlsx,.mp3,.mp4";

export default function FileConverterPage({ t }: FileConverterPageProps) {
  const [file, setFile] = useState<File | null>(null);
  const [toFormat, setToFormat] = useState<ConvertFormat | null>(null);
  const [job, setJob] = useState<ConversionJob | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  const fromFormat = file ? detectFormat(file) : null;
  const targets = fromFormat ? targetFormats(fromFormat) : [];

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const items = Array.from(event.dataTransfer.items);
      const fileItem = items.find((item) => item.kind === "file" && item.webkitGetAsEntry?.());
      if (fileItem) {
        const f = fileItem.webkitGetAsEntry() as FileSystemFileEntry;
        f.file((file) => handleFile(file));
      }
    },
    []
  );

  const handleFile = (selected: File) => {
    const fmt = detectFormat(selected);
    if (!fmt) {
      setJob({
        id: "error",
        file: selected,
        fromFormat: "unknown",
        toFormat: "unknown",
        status: "error",
        resultUrl: null,
        resultName: null,
        error: "Định dạng file không được hỗ trợ. Chỉ chấp nhận: Word, Excel, PDF, MP3, MP4.",
        progress: 0,
      });
      setFile(null);
      setToFormat(null);
      return;
    }
    setFile(selected);
    setJob(null);
    if (fmt) {
      const tgts = targetFormats(fmt);
      if (tgts.length > 0) {
        setToFormat(tgts[0]);
      } else {
        setToFormat(null);
      }
    } else {
      setToFormat(null);
    }
  };

  const handleSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (selected) handleFile(selected);
  };

  const handleConvert = async () => {
    if (!file || !toFormat) return;
    const id = `conv-${Date.now()}`;
    const current: ConversionJob = {
      id,
      file,
      fromFormat: fromFormat!,
      toFormat,
      status: "converting",
      resultUrl: null,
      resultName: null,
      error: null,
      progress: 0,
    };
    setJob(current);
    try {
      const blob = await convertFile(file, toFormat);
      const name = slugName(file.name, `.${toFormat}`);
      const url = URL.createObjectURL(blob);
      setJob({ ...current, status: "done", resultUrl: url, resultName: name, progress: 100 });
    } catch (error) {
      setJob({
        ...current,
        status: "error",
        error: error instanceof Error ? error.message : "Chuyển đổi thất bại. Vui lòng thử lại.",
        progress: 0,
      });
    }
  };

  const handleDownload = () => {
    if (!job?.resultUrl || !job?.resultName) return;
    const blob = fetch(job.resultUrl).then((r) => r.blob());
    void blob.then((b) => downloadBlob(b, job.resultName!));
  };

  const handleRemove = () => {
    setFile(null);
    setToFormat(null);
    setJob(null);
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const convertDisabled = !file || !toFormat || job?.status === "converting";

  return (
    <div className="module-page converter-page">
      <section className="module-hero">
        <div>
          <p className="eyebrow">{t("converter", "eyebrow")}</p>
          <h1>{t("converter", "heroTitle")}</h1>
          <p className="module-subtitle">{t("converter", "heroSubtitle")}</p>
        </div>
        <div className="module-hero-art converter-art" aria-hidden="true">
          <span>↻</span>
        </div>
      </section>

      {job && job.status === "error" && (
        <p className="module-warning" role="alert">
          {job.error}
        </p>
      )}

      <section className="converter-panel" aria-labelledby="converter-heading">
        <div className="module-panel-heading">
          <div>
            <p className="eyebrow">{t("converter", "record")}</p>
            <h2 id="converter-heading">{t("converter", "convertFile")}</h2>
          </div>
        </div>

        <div className="converter-drop" ref={dropRef} onDragOver={handleDragOver} onDrop={handleDrop}>
          <input
            id="file-input"
            type="file"
            accept={ACCEPT_EXTENSIONS}
            hidden
            onChange={handleSelect}
          />
          <label htmlFor="file-input" className="drop-label">
            {file ? (
              <>
                <span className="drop-icon" aria-hidden="true">📄</span>
                <strong>{file.name}</strong>
                <p className="drop-hint">{t("converter", "fileSelected", { size: (file.size / 1024).toFixed(1) })}</p>
                <button type="button" className="drop-remove" onClick={handleRemove} aria-label={t("common", "remove")}>
                  ×
                </button>
              </>
            ) : (
              <>
                <span className="drop-icon" aria-hidden="true">↗</span>
                <strong>{t("converter", "chooseFile")}</strong>
                <p className="drop-hint">{t("converter", "dropHint")}</p>
              </>
            )}
          </label>
        </div>

        {file && fromFormat && targets.length > 0 && (
          <div className="converter-format-row">
            <div className="field">
              <label>{t("converter", "fromFormat")}</label>
                            <span className="format-chip">{formatLabel(fromFormat)}</span>
            </div>
            <div className="field">
              <label>{t("converter", "toFormat")}</label>
              <select
                value={toFormat ?? ""}
                onChange={(event) => setToFormat(event.target.value as ConvertFormat)}
                disabled={job?.status === "converting"}
              >
                {targets.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {formatLabel(fmt)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="converter-actions">
          <button
            className="button button-primary"
            type="button"
            disabled={convertDisabled}
            onClick={handleConvert}
          >
            {job?.status === "converting" ? t("converter", "converting") : t("converter", "convertBtn")}
          </button>
          {job?.status === "done" && (
            <button className="button button-secondary" type="button" onClick={handleDownload}>
              <span aria-hidden="true">↓</span> {t("converter", "download")}
            </button>
          )}
        </div>

        {job && job.status === "converting" && (
          <div className="converter-progress">
            <div className="progress-track">
              <div className="progress-bar" style={{ width: `${job.progress}%` }} />
            </div>
            <p className="progress-hint">{t("converter", "pleaseWait")}</p>
          </div>
        )}
      </section>

      <p className="converter-note"><span aria-hidden="true">✧</span> {t("converter", "privacyNote")}</p>
    </div>
  );
}
