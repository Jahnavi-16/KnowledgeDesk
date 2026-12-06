export type StoredDocument = {
  id: string;
  title: string;
  type: "PDF" | "DOCX" | "MD" | "TXT";
  size: number;
  uploadedAt: string;
  preview: string;
  storagePath?: string;
};

export const uploadStorageKey = "knowledgedesk.uploads";

