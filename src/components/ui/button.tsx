// shadcn/ui Button, adapted to the local theme
import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import { clsx } from "clsx";
const variants = cva(
  "inline-flex items-center justify-center gap-2 transition-colors disabled:pointer-events-none disabled:opacity-40 rounded-md font-semibold",
  {
    variants: {
      variant: {
        default: "bg-accent text-slate-950 hover:bg-orange-300",
        outline: "border border-line bg-surface hover:bg-slate-700",
        ghost: "text-muted hover:text-white hover:bg-white/5",
      },
      size: { default: "h-9 px-3", icon: "size-9", sm: "h-8 px-2.5 text-xs" },
    },
    defaultVariants: { variant: "outline", size: "default" },
  },
);
export function Button({
  asChild,
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Tag = asChild ? Slot : "button";
  return (
    <Tag
      data-slot="button"
      className={twMerge(clsx(variants({ variant, size }), className))}
      {...props}
    />
  );
}
