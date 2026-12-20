"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex-1 min-w-0 border-0 bg-transparent text-ink placeholder:text-faint font-body text-body-lg outline-none resize-none focus:ring-0",
        className,
      )}
      {...props}
    />
  );
}