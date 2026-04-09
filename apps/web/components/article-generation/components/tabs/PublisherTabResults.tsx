import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PublisherData {
  contentfulEntryId?: string;
  contentfulEditorUrl?: string;
  contentfulStatus: "draft" | "published" | "error" | "skipped";
  slug: string;
  title: string;
  summary: string;
  utmLink: string;
  readTime: number;
  author: string;
  topics: string[];
  keyTakeaways: string[];
  heroAssetId?: string;
  inlineAssetIds?: string[];
  assetManifest?: Record<string, unknown>;
  googleDocsUrl?: string;
  publishedAt?: string;
  error?: string;
}

interface PublisherTabResultsProps {
  data: PublisherData;
}

export function PublisherTabResults({ data }: PublisherTabResultsProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-3">
            <span>Contentful Draft</span>
            <Badge variant="secondary">{data.contentfulStatus}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <span className="font-medium">Title:</span> {data.title}
          </p>
          <p>
            <span className="font-medium">Slug:</span> {data.slug}
          </p>
          {data.contentfulEntryId && (
            <p>
              <span className="font-medium">Entry ID:</span> {data.contentfulEntryId}
            </p>
          )}
          {data.contentfulEditorUrl && (
            <p>
              <a
                href={data.contentfulEditorUrl}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-4"
              >
                Open in Contentful
              </a>
            </p>
          )}
          {data.googleDocsUrl && (
            <p>
              <a
                href={data.googleDocsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-4"
              >
                Open Google Doc
              </a>
            </p>
          )}
          {data.error && (
            <p className="text-red-600 dark:text-red-400">{data.error}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Asset Manifest</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <span className="font-medium">Hero asset:</span>{" "}
            {data.heroAssetId ?? "Not created"}
          </p>
          <p>
            <span className="font-medium">Inline assets:</span>{" "}
            {data.inlineAssetIds?.length ? data.inlineAssetIds.join(", ") : "None"}
          </p>
          {data.assetManifest && (
            <pre className="overflow-x-auto rounded-lg bg-muted/50 p-3 text-xs">
              {JSON.stringify(data.assetManifest, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
