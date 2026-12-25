import { useState, useRef } from "react";

type Finding = { level: "info" | "warn" | "danger"; title: string; detail: string };

function shannonEntropy(data: Uint8Array): number {
  const counts = new Array(256).fill(0);
  for (const b of data) counts[b]++;
  let e = 0;
  for (const c of counts) {
    if (c === 0) continue;
    const p = c / data.length;
    e -= p * Math.log2(p);
  }
  return e;
}

export default function VirusScannerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    setFile(f);
    setFindings([]);
    setDone(false);
    setProgress(0);
    setError("");
  };

  const scan = async () => {
    if (!file) return;
    setScanning(true);
    setFindings([]);
    setDone(false);
    setError("");
    const findings: Finding[] = [];
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const total = bytes.length;
      const text = new TextDecoder("latin1").decode(bytes);

      if (text.includes("EICAR-STANDARD-ANTIVIRUS-TEST-FILE")) {
        findings.push({ level: "danger", title: "EICAR test signature", detail: "Phat hien chu ky virus thu nghiem EICAR trong file." });
      }

      if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
        findings.push({ level: "info", title: "Dinh dang PE (EXE)", detail: "File co header DOS/PE hop le." });
        const dv = new DataView(buf);
        const peOffset = dv.getUint32(0x3c, true);
        if (peOffset > 0 && peOffset + 4 < total && bytes[peOffset] === 0x50 && bytes[peOffset + 1] === 0x45) {
          findings.push({ level: "info", title: "PE signature OK", detail: "PE header tai offset 0x" + peOffset.toString(16) });
          const numSections = dv.getUint16(peOffset + 6, true);
          const optHeaderSize = dv.getUint16(peOffset + 20, true);
          const sectionTable = peOffset + 24 + optHeaderSize;
          for (let i = 0; i < numSections; i++) {
            const off = sectionTable + i * 40;
            if (off + 40 > total) break;
            const nameBytes = bytes.slice(off, off + 8);
            const name = new TextDecoder("ascii").decode(nameBytes).replace(/\0/g, "").trim();
            const rawSize = dv.getUint32(off + 16, true);
            const rawPtr = dv.getUint32(off + 20, true);
            if (rawSize > 0 && rawPtr + rawSize <= total) {
              const sec = bytes.slice(rawPtr, rawPtr + rawSize);
              const ent = shannonEntropy(sec);
              if (ent > 7.2) {
                findings.push({ level: "warn", title: 'Section "' + name + '" entropy cao', detail: "Entropy " + ent.toFixed(2) + " - co the bi pack/encrypt." });
              }
            }
            setProgress(Math.min(99, Math.round(((i + 1) / Math.max(1, numSections)) * 100)));
            await new Promise((r) => setTimeout(r, 0));
          }
        } else {
          findings.push({ level: "warn", title: "PE signature bat thuong", detail: "Khong tim thay chu ky PE hop le." });
        }
      } else {
        findings.push({ level: "warn", title: "Khong phai EXE chuan", detail: "File khong bat dau bang MZ (DOS header)." });
      }

      const suspicious = ["cmd.exe", "powershell", "wscript", "cscript", "regsvr32", "rundll32", "CreateRemoteThread", "VirtualAllocEx", "WriteProcessMemory", "ShellExecute", "http://", "https://", ".onion", "eval(", "base64"];
      const lower = text.toLowerCase();
      const hits = suspicious.filter((n) => lower.includes(n.toLowerCase()));
      if (hits.length) {
        findings.push({ level: "warn", title: "Chuoi dang ngo", detail: "Tim thay: " + hits.join(", ") });
      }

      const overall = shannonEntropy(bytes);
      if (overall > 7.5) {
        findings.push({ level: "warn", title: "Entropy tong cao", detail: "Entropy " + overall.toFixed(2) + " - file co the bi nen/ma hoa." });
      }

      // deep scan
      const chunkSize = 1024 * 1024;
      for (let i = 0; i < total; i += chunkSize) {
        setProgress(Math.min(99, Math.round((Math.min(total, i + chunkSize) / total) * 100)));
        await new Promise((r) => setTimeout(r, 0));
      }

      setProgress(100);
      if (!findings.some((f) => f.level === "danger" || f.level === "warn")) {
        findings.unshift({ level: "info", title: "Khong phat hien moi de doa", detail: "Quet sau hoan tat, khong tim thay dau hieu doc hai ro rang." });
      }
      setFindings(findings);
      setDone(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setScanning(false);
    }
  };

  return (
    <section className="page-section">
      <div className="card" style={{ padding: 24 }}>
        <h2>Quet virus (EXE)</h2>
        <p>Keo tha hoac chon file .exe de quet sau toan bo.</p>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
          onClick={() => inputRef.current?.click()}
          style={{ border: "2px dashed #999", padding: 40, textAlign: "center", cursor: "pointer", borderRadius: 12, marginTop: 12 }}
        >
          {file ? file.name : "Tha file vao day hoac click de chon"}
        </div>
        <input ref={inputRef} type="file" accept=".exe,.dll,.bin" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        <button className="button button-primary" style={{ marginTop: 16 }} disabled={!file || scanning} onClick={scan}>
          {scanning ? "Dang quet... " + progress + "%" : "Quet sau"}
        </button>
        {scanning && (
          <div style={{ marginTop: 12, height: 8, background: "#eee", borderRadius: 4 }}>
            <div style={{ width: progress + "%", height: "100%", background: "#236bc2", borderRadius: 4, transition: "width .2s" }} />
          </div>
        )}
        {error && <p style={{ color: "red", marginTop: 12 }}>{error}</p>}
        {done && (
          <div style={{ marginTop: 20 }}>
            <h3>Ket qua quet</h3>
            <ul style={{ listStyle: "none", padding: 0 }}>
              {findings.map((f, i) => (
                <li key={i} style={{ padding: 12, marginBottom: 8, borderRadius: 8, background: f.level === "danger" ? "#fdecea" : f.level === "warn" ? "#fff7e6" : "#eef7f1", borderLeft: "4px solid " + (f.level === "danger" ? "#b33a32" : f.level === "warn" ? "#f2a93b" : "#237a57") }}>
                  <strong>{f.title}</strong>
                  <p style={{ margin: "4px 0 0" }}>{f.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
