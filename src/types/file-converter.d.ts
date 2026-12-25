declare module "mammoth" {
  export function extractToHtml(options: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: any[] }>;
  export function extractRawText(options: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: any[] }>;
}

declare module "docx" {
  export class Document {
    constructor(options: { sections: Array<{ children: any[] }> });
  }
  export class Paragraph {
    constructor(children: any[]);
  }
  export class TextRun {
    constructor(text: string);
  }
  export const Packer: {
    toBlob: (doc: Document) => Promise<Blob>;
  };
}
