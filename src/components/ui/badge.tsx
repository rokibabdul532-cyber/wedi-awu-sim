import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-[#E7F2FF] text-[#006398]",
        ocean: "bg-[#E7F2FF] text-[#006398]",
        teal: "bg-[#B3FFF3] text-[#006A61]",
        emerald: "bg-[#BEFFDB] text-[#006C49]",
        amber: "bg-[#FFEEDE] text-[#855300]",
        coral: "bg-[#FFEDEB] text-[#B91A24]",
        neutral: "bg-[#F1F5F9] text-[#475569]",
        outline: "border border-[#E2E8F0] bg-white text-[#475569]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
