import { Editor } from "@/components/editor";

export default function StatelessEditorPage() {
  return (
    <div className="h-full w-full p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Stateless Article Review</h1>
      </div>
      <Editor
        placeholder="Start writing or paste your article content here to check for issues..."
        className="h-[calc(100vh-5rem)]" // Adjust height to fit within layout
      />
    </div>
  );
}
