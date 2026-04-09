import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface MetadataTabProps {
  topic: string;
  title: string;
  keywords: string;
  description: string;
  tags: string;
  wordcountMin: number;
  wordcountMax: number;
  articleStructure: string;
  isSaving: boolean;
  onTitleChange: (value: string) => void;
  onTopicChange: (value: string) => void;
  onKeywordsChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onTagsChange: (value: string) => void;
  onWordcountMinChange: (value: number) => void;
  onWordcountMaxChange: (value: number) => void;
  onArticleStructureChange: (value: string) => void;
  onSave: () => void;
}

export function MetadataTab({
  topic,
  title,
  keywords,
  description,
  tags,
  wordcountMin,
  wordcountMax,
  articleStructure,
  isSaving,
  onTopicChange,
  onTitleChange,
  onKeywordsChange,
  onDescriptionChange,
  onTagsChange,
  onWordcountMinChange,
  onWordcountMaxChange,
  onArticleStructureChange,
  onSave,
}: MetadataTabProps) {
  return (
    <TabsContent value="metadata" className="w-full">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Metadata</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Configure the base parameters for your article generation.
              </p>
            </div>
            <Button onClick={onSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Spinner className="w-4 h-4 mr-2" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="topic">Topic / Seed Keyword</Label>
            <Input
              id="topic"
              value={topic}
              onChange={(e) => onTopicChange(e.target.value)}
              placeholder="Enter the topic to research"
            />
            <p className="text-xs text-muted-foreground">
              This seeds Step 0 keyword research and generates the editorial brief.
            </p>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="Enter workflow title"
            />
          </div>

          {/* Keywords */}
          <div className="space-y-2">
            <Label htmlFor="keywords">Keywords</Label>
            <Input
              id="keywords"
              value={keywords}
              onChange={(e) => onKeywordsChange(e.target.value)}
              placeholder="Enter keywords (comma separated)"
            />
            <p className="text-xs text-muted-foreground">
              Primary keywords that will guide the research and content
              generation.
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Enter a brief description"
              rows={3}
            />
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label htmlFor="tags">Tags (optional)</Label>
            <Input
              id="tags"
              value={tags}
              onChange={(e) => onTagsChange(e.target.value)}
              placeholder="Enter tags (comma separated)"
            />
          </div>

          {/* Word Count Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="wordcount-min">Word Count Min</Label>
              <Input
                id="wordcount-min"
                type="number"
                value={wordcountMin}
                onChange={(e) => onWordcountMinChange(Number(e.target.value))}
                min={100}
                max={10000}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wordcount-max">Word Count Max</Label>
              <Input
                id="wordcount-max"
                type="number"
                value={wordcountMax}
                onChange={(e) => onWordcountMaxChange(Number(e.target.value))}
                min={100}
                max={10000}
              />
            </div>
          </div>

          {/* Article Structure */}
          <div className="space-y-2">
            <Label htmlFor="article-structure">
              Article Structure (optional)
            </Label>
            <Textarea
              id="article-structure"
              value={articleStructure}
              onChange={(e) => onArticleStructureChange(e.target.value)}
              placeholder="Enter your pre-defined article outline/structure in markdown format..."
              rows={10}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              If provided, the Writing Planner step will use this structure
              instead of generating one via AI. Leave empty to auto-generate.
            </p>
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
