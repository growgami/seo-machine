export interface GoogleDocsExportData {
  documentId?: string;
  documentUrl?: string;
  folderId?: string;
  status: "created" | "error" | "skipped";
  error?: string;
}
