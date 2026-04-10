import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "h-[22px] gap-1 rounded-4xl border border-transparent px-2.5 py-0.5 text-xs font-medium transition-all has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:size-3! inline-flex items-center justify-center w-fit whitespace-nowrap shrink-0 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-colors overflow-hidden group/badge",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--studio-accent)] text-white [a]:hover:bg-[var(--studio-accent-hover)]",
        secondary:
          "bg-[var(--surface-2)] text-[var(--studio-text-2)] border border-[var(--studio-border)]",
        destructive:
          "bg-[var(--studio-error-bg)] text-[var(--studio-error)] focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        outline:
          "border-[var(--studio-border)] text-[var(--studio-text-1)] [a]:hover:bg-[var(--surface-2)] [a]:hover:text-[var(--studio-text-2)]",
        ghost: "hover:bg-[var(--surface-2)] hover:text-[var(--studio-text-2)]",
        link: "text-primary underline-offset-4 hover:underline",
        success: "bg-[var(--studio-success-bg)] text-[var(--studio-success)]",
        warning: "bg-[var(--studio-warning-bg)] text-[var(--studio-warning)]",
        info: "bg-[var(--studio-info-bg)] text-[var(--studio-info)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ className, variant })),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
