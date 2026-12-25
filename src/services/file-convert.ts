import mammoth from "mammoth";
import * as XLSX from "xlsx";
import * as pdfjsLib from "pdfjs-dist";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import html2canvas from "html2canvas";

let pdfWorkerUrl: string | null = null;
async function getPdfWorkerUrl(): Promise<string> {
  if (pdfWorkerUrl) return pdfWorkerUrl;
  const res = await fetch("/pdf.worker.min.mjs");
  const text = await res.text();
  const blob = new Blob([text], { type: "application/javascript" });
  pdfWorkerUrl = URL.createObjectURL(blob);
  return pdfWorkerUrl;
}

export type ConvertFormat = "docx" | "pdf" | "xlsx" | "mp3" | "mp4";

export type ConversionStatus = "idle" | "converting" | "done" | "error";

export type ConversionJob = {
  id: string;
  file: File;
  fromFormat: string;
  toFormat: string;
  status: ConversionStatus;
  resultUrl: string | null;
  resultName: string | null;
  error: string | null;
  progress: number;
};

export function detectFormat(file: File): ConvertFormat | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".docx")) return "docx";
  if (name.endsWith(".pdf")) return "pdf";
  if (name.endsWith(".xlsx")) return "xlsx";
  if (name.endsWith(".mp3")) return "mp3";
  if (name.endsWith(".mp4")) return "mp4";
  return null;
}

const PAIRS: Array<[string, string]> = [
  ["docx", "pdf"],
  ["pdf", "docx"],
  ["xlsx", "docx"],
  ["docx", "xlsx"],
  ["xlsx", "pdf"],
  ["pdf", "xlsx"],
  ["mp4", "mp3"],
  ["mp3", "mp4"],
];

export function isConvertible(from: string, to: string): boolean {
  return PAIRS.some(([a, b]) => a === from && b === to);
}

export function targetFormats(from: string): ConvertFormat[] {
  return PAIRS.filter(([a]) => a === from).map(([, b]) => b as ConvertFormat);
}

export function formatLabel(fmt: string): string {
  const labels: Record<string, string> = {
    docx: "Word (.docx)",
    pdf: "PDF (.pdf)",
    xlsx: "Excel (.xlsx)",
    mp3: "MP3 (.mp3)",
    mp4: "MP4 (.mp4)",
  };
  return labels[fmt] ?? fmt;
}

export function slugName(name: string, ext: string): string {
  const base = name.replace(/\.[^/.]+$/, "");
  return `${base}_${Date.now()}${ext}`;
}

async function readArrayBuffer(file: File): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

function parseHtmlTables(html: string): Array<Array<string[]>> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const tables = Array.from(doc.querySelectorAll("table"));
  return tables.map((table) =>
    Array.from(table.querySelectorAll("tr")).map((row) =>
      Array.from(row.querySelectorAll("th, td")).map((cell) => cell.textContent ?? "")
    )
  );
}

/* ---------- DOCX -> PDF ---------- */
async function docxToPdf(file: File): Promise<Blob> {
  const ab = await readArrayBuffer(file);
  const { value: html } = await mammoth.extractToHtml({ arrayBuffer: ab });

  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "-9999px";
  wrapper.style.width = "800px";
  wrapper.style.fontFamily = "sans-serif";
  wrapper.style.fontSize = "12px";
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);

  try {
    const canvas = await html2canvas(wrapper, { scale: 1, logging: false });
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "px", format: "a4" });
    const img = canvas.toDataURL("image/png");
    const props = doc.getImageProperties(img);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const ratio = Math.min(pageWidth / props.width, pageHeight / props.height);
    const imgWidth = props.width * ratio;
    const imgHeight = props.height * ratio;
    doc.addImage(img, "PNG", 0, 0, imgWidth, imgHeight);
    const bytes = doc.output("arraybuffer");
    return new Blob([bytes], { type: "application/pdf" });
  } finally {
    document.body.removeChild(wrapper);
  }
}

/* ---------- PDF -> DOCX ---------- */
async function pdfToDocx(file: File): Promise<Blob> {
  const ab = await readArrayBuffer(file);
  pdfjsLib.GlobalWorkerOptions.workerSrc = await getPdfWorkerUrl();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(ab) }).promise;
  const texts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item: any) => (item as any).str ?? "").join(" ");
    texts.push(pageText);
  }
  const paragraphs = texts
    .flatMap((pageText) => pageText.split("\n").filter((line) => line.trim().length > 0))
    .map((line) => new Paragraph([new TextRun(line)]));
  const doc = new Document({ sections: [{ children: paragraphs }] });
  return Packer.toBlob(doc);
}

/* ---------- XLSX helpers ---------- */
function sheetToHtml(worksheet: XLSX.WorkSheet): string {
  const range = XLSX.utils.decode_range(worksheet["!ref"] ?? "A1");
  let html = "<table border='1' cellpadding='4' cellspacing='0'><thead><tr>";
  for (let C = range.s.c; C <= range.e.c; C++) {
    const cell = worksheet[XLSX.utils.encode_cell({ r: range.s.r, c: C })];
    html += `<th>${cell ? cell.v : ""}</th>`;
  }
  html += "</tr></thead><tbody>";
  for (let R = range.s.r + 1; R <= range.e.r; R++) {
    html += "<tr>";
    for (let C = range.s.c; C <= range.e.c; C++) {
      const cell = worksheet[XLSX.utils.encode_cell({ r: R, c: C })];
      html += `<td>${cell ? cell.v : ""}</td>`;
    }
    html += "</tr>";
  }
  html += "</tbody></table>";
  return html;
}

/* ---------- XLSX -> PDF ---------- */
async function xlsxToPdf(file: File): Promise<Blob> {
  const ab = await readArrayBuffer(file);
  const workbook = XLSX.read(ab, { type: "array" });
  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "-9999px";
  wrapper.style.width = "800px";
  wrapper.style.fontFamily = "sans-serif";
  wrapper.style.fontSize = "12px";
  for (const sheetName of workbook.SheetNames) {
    const h2 = document.createElement("h2");
    h2.textContent = sheetName;
    wrapper.appendChild(h2);
    const tmp = document.createElement("div");
    tmp.innerHTML = sheetToHtml(workbook.Sheets[sheetName]);
    wrapper.appendChild(tmp.firstElementChild!);
  }
  document.body.appendChild(wrapper);
  try {
    const canvas = await html2canvas(wrapper, { scale: 1, logging: false });
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "px", format: "a4" });
    const img = canvas.toDataURL("image/png");
    const props = doc.getImageProperties(img);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const ratio = Math.min(pageWidth / props.width, pageHeight / props.height);
    doc.addImage(img, "PNG", 0, 0, props.width * ratio, props.height * ratio);
    const bytes = doc.output("arraybuffer");
    return new Blob([bytes], { type: "application/pdf" });
  } finally {
    document.body.removeChild(wrapper);
  }
}

/* ---------- XLSX -> DOCX ---------- */
async function xlsxToDocx(file: File): Promise<Blob> {
  const ab = await readArrayBuffer(file);
  const workbook = XLSX.read(ab, { type: "array" });
  const children: any[] = [];
  for (const sheetName of workbook.SheetNames) {
    children.push(new Paragraph([new TextRun(sheetName)]));
    const sheet = workbook.Sheets[sheetName];
    const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1");
    for (let R = range.s.r; R <= range.e.r; R++) {
      const cells: string[] = [];
      for (let C = range.s.c; C <= range.e.c; C++) {
        const cell = sheet[XLSX.utils.encode_cell({ r: R, c: C })];
        cells.push(cell ? String(cell.v) : "");
      }
      children.push(new Paragraph([new TextRun(cells.join(" | "))]));
    }
  }
  const doc = new Document({ sections: [{ children }] });
  return Packer.toBlob(doc);
}

/* ---------- DOCX -> XLSX ---------- */
async function docxToXlsx(file: File): Promise<Blob> {
  const ab = await readArrayBuffer(file);
  const { value: html } = await mammoth.extractToHtml({ arrayBuffer: ab });
  const tables = parseHtmlTables(html);
  const workbook = XLSX.utils.book_new();
  let sheetIndex = 0;
  for (const data of tables) {
    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, ws, `Sheet${++sheetIndex}`);
  }
  if (sheetIndex === 0) {
    const ws = XLSX.utils.aoa_to_sheet([["Nội dung"], [html.slice(0, 30000)]]);
    XLSX.utils.book_append_sheet(workbook, ws, "Sheet1");
  }
  const out = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- PDF -> XLSX ---------- */
async function pdfToXlsx(file: File): Promise<Blob> {
  const ab = await readArrayBuffer(file);
  pdfjsLib.GlobalWorkerOptions.workerSrc = await getPdfWorkerUrl();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(ab) }).promise;
  const lines: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item: any) => (item as any).str ?? "").join(" ");
    lines.push(...pageText.split("\n").filter((l) => l.trim()));
  }
  const ws = XLSX.utils.aoa_to_sheet([["Nội dung"], ...lines.map((l) => [l])]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, ws, "Sheet1");
  const out = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- MP4 -> MP3 / MP3 -> MP4 ---------- */
let ffmpegInstance: FFmpeg | null = null;
async function getFFmpeg(): Promise<FFmpeg> {
  if (!ffmpegInstance) {
    ffmpegInstance = new FFmpeg();
    await ffmpegInstance.load();
  }
  return ffmpegInstance;
}

async function mp4ToMp3(file: File): Promise<Blob> {
  const ffmpeg = await getFFmpeg();
  const inName = "input.mp4";
  const outName = "output.mp3";
  const ab = await file.arrayBuffer();
  ffmpeg.writeFile(inName, new Uint8Array(ab));
  await ffmpeg.exec(["-i", inName, "-vn", "-acodec", "libmp3lame", "-ab", "128k", outName]);
  const data = await ffmpeg.readFile(outName);
  const bytes = data instanceof Uint8Array ? data : new Uint8Array();
  return new Blob([bytes.buffer], { type: "audio/mpeg" });
}

async function mp3ToMp4(file: File): Promise<Blob> {
  const ffmpeg = await getFFmpeg();
  const inName = "input.mp3";
  const outName = "output.mp4";
  const ab = await file.arrayBuffer();
  ffmpeg.writeFile(inName, new Uint8Array(ab));
  await ffmpeg.exec([
    "-i", inName,
    "-filter_complex", "color=c=black:s=640x480:d=100[r]",
    "-map", "[r]", "-map", "0:a",
    "-c:v", "libx264", "-c:a", "aac", "-shortest", outName
  ]);
  const data = await ffmpeg.readFile(outName);
  const bytes = data instanceof Uint8Array ? data : new Uint8Array();
  return new Blob([bytes.buffer], { type: "video/mp4" });
}

const CONVERTERS: Record<string, (file: File) => Promise<Blob>> = {
  "docx->pdf": docxToPdf,
  "pdf->docx": pdfToDocx,
  "xlsx->docx": xlsxToDocx,
  "docx->xlsx": docxToXlsx,
  "xlsx->pdf": xlsxToPdf,
  "pdf->xlsx": pdfToXlsx,
  "mp4->mp3": mp4ToMp3,
  "mp3->mp4": mp3ToMp4,
};

export async function convertFile(file: File, toFormat: ConvertFormat): Promise<Blob> {
  const from = detectFormat(file);
  if (!from) throw new Error("Không nhận dạng được định dạng file đầu vào.");
  if (!isConvertible(from, toFormat)) throw new Error(`Không hỗ trợ chuyển đổi từ ${from} sang ${toFormat}.`);
  const key = `${from}->${toFormat}`;
  const converter = CONVERTERS[key];
  if (!converter) throw new Error(`Chưa triển khai chuyển đổi ${key}.`);
  return converter(file);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
