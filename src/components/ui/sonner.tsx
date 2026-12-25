"use client";

import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-center"
      toastOptions={{
        classNames: {
          toast:
            "rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] shadow-lg font-sans",
          description: "text-[#475569]",
          actionButton: "bg-[#006398] text-white",
          cancelButton: "bg-[#F1F5F9] text-[#475569]",
        },
      }}
      {...props}
    />
  );
}
