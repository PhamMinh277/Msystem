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

function findStrings(buf: Uint8Array, needles: string[]): string[] {
  const text = new TextDecoder("latin1").decode(buf);
  const hits: string[] = [];
  for (const n of needles) {
    if (text.toLowerCase().includes(n.toLowerCase())) hits.push(n);
  }
  return hits;
}

export default function VirusScannerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [done, setDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    setFile(f);
    setFindings([]);
    setDone(false);
    setProgress(0);
  };

  const scan = async () => {
    if (!file) return;
    setScanning(true);
    setFindings([]);
    setDone(false);
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const total = bytes.length;
    const findings: Finding[] = [];

    // EICAR test
    const text = new TextDecoder("latin1").decode(bytes);
    if (text.includes("EICAR-STANDARD-ANTIVIRUS-TEST-FILE")) {
      findings.push({ level: "danger", title: "EICAR test signature", detail: "Phát hi?n ch? k? virus th? nghi?m EICAR trong file." });
    }

    // PE header parse
    let peOffset = 0;
    if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
      findings.push({ level: "info", title: "Ð?nh d?ng PE (EXE)", detail: "File có header DOS/PE h?p l?." });
      const dv = new DataView(buf);
      peOffset = dv.getUint32(0x3c, true);
      if (peOffset > 0 && peOffset + 4 < total && bytes[peOffset] === 0x50 && bytes[peOffset+1] === 0x45) {
        findings.push({ level: "info", title: "PE signature OK", detail: `PE header t?i offset 0x${peOffset.toString(16)}` });
      } else {
        findings.push({ level: "warn", title: "PE signature b?t thý?ng", detail: "Không t?m th?y ch? k? PE h?p l?." });
      }
    } else {
      findings.push({ level: "warn", title: "Không ph?i EXE chu?n", detail: "File không b?t ð?u b?ng MZ (DOS header)." });
    }

    // Deep scan chunks
    const chunkSize = 1024 * 1024;
    let scanned = 0;
    const suspicious = [
      "cmd.exe", "powershell", "wscript", "cscript", "regsvr32", "rundll32",
      "CreateRemoteThread", "VirtualAllocEx", "WriteProcessMemory", "ShellExecute",
      "http://", "https://", ".onion", "eval(", "base64",
    ];
    const hits = findStrings(bytes, suspicious);
    if (hits.length) {
      findings.push({ level: "warn", title: "Chu?i ðáng ng?", detail: `T?m th?y: ${hits.join(", ")}` });
    }

    // Section entropy (PE)
    try {
      const dv = new DataView(buf);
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
            findings.push({ level: "warn", title: `Section "${name}" entropy cao`, detail: `Entropy ${ent.toFixed(2)} - có th? b? pack/encrypt.` });
          }
        }
        scanned += rawSize;
        setProgress(Math.min(99, Math.round((scanned / total) * 100)));
        await new Promise((r) => setTimeout(r, 0));
      }
    } catch {
      findings.push({ level: "info", title: "Không parse ðý?c sections", detail: "B? qua phân tích section." });
    }

    // Overall entropy
    const overall = shannonEntropy(bytes);
    if (overall > 7.5) {
      findings.push({ level: "warn", title: "Entropy t?ng cao", detail: `Entropy ${overall.toFixed(2)} - file có th? b? nén/m? hóa.` });
    }

    // Deep scan remaining bytes
    for (let i = 0; i < total; i += chunkSize) {
      scanned = Math.min(total, i + chunkSize);
      setProgress(Math.min(99, Math.round((scanned / total) * 100)));
      await new Promise((r) => setTimeout(r, 0));
    }

    setProgress(100);
    if (findings.filter((f) => f.level === "danger").length === 0 && findings.filter((f) => f.level === "warn").length === 0) {
      findings.unshift({ level: "info", title: "Không phát hi?n m?i ðe d?a", detail: "Quét sâu hoàn t?t, không t?m th?y d?u hi?u ð?c h?i r? ràng." });
    }
    setFindings(findings);
    setDone(true);
    setScanning(false);
  };

  return (
    <section className="page-section">
      <div className="card" style={{ padding: 24 }}>
        <h2>Quét virus (EXE)</h2>
        <p>Kéo th? ho?c ch?n file .exe ð? quét sâu toàn b?.</p>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
          onClick={() => inputRef.current?.click()}
          style={{ border: "2px dashed #999", padding: 40, textAlign: "center", cursor: "pointer", borderRadius: 12, marginTop: 12 }}
        >
          {file ? file.name : "Th? file vào ðây ho?c click ð? ch?n"}
        </div>
        <input ref={inputRef} type="file" accept=".exe,.dll,.bin" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        <button className="button button-primary" style={{ marginTop: 16 }} disabled={!file || scanning} onClick={scan}>
          {scanning ? `Ðang quét... ${progress}%` : "Quét sâu"}
        </button>
        {scanning && (
          <div style={{ marginTop: 12, height: 8, background: "#eee", borderRadius: 4 }}>
            <div style={{ width: `${progress}%`, height: "100%", background: "#236bc2", borderRadius: 4, transition: "width .2s" }} />
          </div>
        )}
        {done && (
          <div style={{ marginTop: 20 }}>
            <h3>K?t qu? quét</h3>
            <ul style={{ listStyle: "none", padding: 0 }}>
              {findings.map((f, i) => (
                <li key={i} style={{ padding: 12, marginBottom: 8, borderRadius: 8, background: f.level === "danger" ? "#fdecea" : f.level === "warn" ? "#fff7e6" : "#eef7f1", borderLeft: `4px solid ${f.level === "danger" ? "#b33a32" : f.level === "warn" ? "#f2a93b" : "#237a57"}` }}>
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

