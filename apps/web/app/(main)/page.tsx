import {
  ArrowRight01Icon,
  File02Icon,
  FileAddIcon,
  Image01Icon,
  PencilEdit02Icon,
  Search01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";

const tools = [
  {
    title: "Article Generation",
    description: "AI-powered end-to-end article creation workflows",
    href: "/article-generation",
    icon: FileAddIcon,
    color: "bg-primary/10 text-primary",
  },
  {
    title: "Article Review",
    description: "Review, lint, and manage drafted articles",
    href: "/article-review",
    icon: File02Icon,
    color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  },
  {
    title: "Stateless Review Editor",
    description: "Quick editor with linting, no save required",
    href: "/article-review-stateless",
    icon: PencilEdit02Icon,
    color: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  },
  {
    title: "Fact Checker",
    description: "Verify claims with source-grounded analysis",
    href: "/fact-checker",
    icon: Search01Icon,
    color: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  {
    title: "Image Generation",
    description: "Generate and manage AI-powered visuals",
    href: "/image-generation",
    icon: Image01Icon,
    color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-12 sm:px-8 sm:py-16">
      <div className="mb-10">
        <div className="flex items-center gap-2.5 mb-2">
          <HugeiconsIcon icon={SparklesIcon} className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-semibold tracking-tight">SEO Machine</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          AI-powered content studio
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {tools.map((tool) => (
          <Link key={tool.href} href={tool.href} className="group block">
            <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-card p-6 transition-all duration-200 group-hover:scale-[1.02] group-hover:shadow-md group-hover:border-border">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tool.color}`}
              >
                <HugeiconsIcon icon={tool.icon} className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-medium">{tool.title}</h2>
                <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
                  {tool.description}
                </p>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-muted-foreground"
              />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
