"use client";

import {
  File02Icon,
  FileAddIcon,
  Image01Icon,
  PencilEdit02Icon,
  Search01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";

import { PageTransition } from "@/components/ui/page-transition";
import { StaggerItem, StaggerList } from "@/components/ui/stagger-list";

const tools = [
  {
    title: "Article Generation",
    description: "AI-powered end-to-end article creation workflows",
    href: "/article-generation",
    icon: FileAddIcon,
    iconBg: "bg-[var(--studio-accent-bg)]",
    iconColor: "text-[var(--studio-accent)]",
  },
  {
    title: "Article Review",
    description: "Review, lint, and manage drafted articles",
    href: "/article-review",
    icon: File02Icon,
    iconBg: "bg-[rgba(251,191,36,0.1)]",
    iconColor: "text-[var(--studio-warning)]",
  },
  {
    title: "Fact Checker",
    description: "Verify claims with source-grounded analysis",
    href: "/fact-checker",
    icon: Search01Icon,
    iconBg: "bg-[rgba(52,211,153,0.1)]",
    iconColor: "text-[var(--studio-success)]",
  },
  {
    title: "Image Generation",
    description: "Generate and manage AI-powered visuals",
    href: "/image-generation",
    icon: Image01Icon,
    iconBg: "bg-[rgba(248,113,113,0.1)]",
    iconColor: "text-[var(--studio-error)]",
  },
  {
    title: "Review Editor",
    description: "Quick editor with linting, no save required",
    href: "/article-review-stateless",
    icon: PencilEdit02Icon,
    iconBg: "bg-[rgba(96,165,250,0.1)]",
    iconColor: "text-[var(--studio-info)]",
  },
];

export default function HomePage() {
  return (
    <PageTransition>
      <div className="px-6 lg:px-10 py-8">
        <div className="max-w-5xl mx-auto">
          {/* Welcome header */}
          <div className="mb-10">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--studio-accent-bg)]">
                <HugeiconsIcon
                  icon={SparklesIcon}
                  className="h-4 w-4 text-[var(--studio-accent)]"
                />
              </div>
              <span className="text-overline">Content Studio</span>
            </div>
            <h1 className="text-title text-[var(--studio-text-1)] mb-2">
              SEO Machine
            </h1>
            <p className="text-body text-[var(--studio-text-2)] max-w-md">
              AI-powered workflows for research, writing, fact-checking, and
              publishing.
            </p>
          </div>

          {/* Tool cards grid */}
          <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tools.map((tool) => (
              <StaggerItem key={tool.href}>
                <Link href={tool.href} className="group block">
                  <div className="hover-card flex flex-col gap-4 rounded-xl border border-[var(--studio-border)] bg-[var(--surface-1)] p-5 h-full cursor-pointer">
                    {/* Icon */}
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tool.iconBg}`}
                    >
                      <HugeiconsIcon
                        icon={tool.icon}
                        className={`h-5 w-5 ${tool.iconColor}`}
                      />
                    </div>

                    {/* Text */}
                    <div className="flex-1">
                      <h2 className="font-medium text-[var(--studio-text-1)] text-sm mb-1.5">
                        {tool.title}
                      </h2>
                      <p className="text-body-sm text-[var(--studio-text-2)] leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerList>
        </div>
      </div>
    </PageTransition>
  );
}
