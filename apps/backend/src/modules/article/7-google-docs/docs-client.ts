import { google } from "googleapis";
import { env } from "../../../env";
import { markdownToBatchRequests } from "./converter";

let _cachedAuth: InstanceType<typeof google.auth.GoogleAuth> | null = null;

function getAuth() {
  if (_cachedAuth) return _cachedAuth;

  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON not configured");
  }

  let credentials: Record<string, unknown>;
  try {
    credentials = JSON.parse(
      Buffer.from(env.GOOGLE_SERVICE_ACCOUNT_JSON, "base64").toString("utf-8"),
    );
  } catch {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_JSON contains invalid base64 or JSON",
    );
  }

  _cachedAuth = new google.auth.GoogleAuth({
    credentials,
    scopes: [
      "https://www.googleapis.com/auth/documents",
      "https://www.googleapis.com/auth/drive.file",
    ],
  });
  return _cachedAuth;
}

export function isConfigured(): boolean {
  return !!(env.GOOGLE_SERVICE_ACCOUNT_JSON && env.GOOGLE_DOCS_FOLDER_ID);
}

export async function createDocument(
  title: string,
): Promise<{ documentId: string; documentUrl: string }> {
  const auth = getAuth();
  const docs = google.docs({ version: "v1", auth });

  const doc = await docs.documents.create({
    requestBody: { title },
  });

  const documentId = doc.data.documentId;
  if (!documentId) {
    throw new Error("Google Docs API did not return a documentId");
  }

  // Move to shared folder
  if (env.GOOGLE_DOCS_FOLDER_ID) {
    const drive = google.drive({ version: "v3", auth });
    await drive.files.update({
      fileId: documentId,
      addParents: env.GOOGLE_DOCS_FOLDER_ID,
      fields: "id, parents",
    });
  }

  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

export async function insertContent(
  documentId: string,
  markdown: string,
): Promise<void> {
  const auth = getAuth();
  const docs = google.docs({ version: "v1", auth });

  // Convert markdown to Google Docs batchUpdate requests
  const requests = markdownToBatchRequests(markdown);

  if (requests.length > 0) {
    await docs.documents.batchUpdate({
      documentId,
      requestBody: { requests },
    });
  }
}

export const GoogleDocsClient = {
  isConfigured,
  createDocument,
  insertContent,
};
