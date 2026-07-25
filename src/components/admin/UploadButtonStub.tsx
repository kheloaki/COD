"use client";

import { Button } from "@/components/ui/button";

type UploadButtonProps = {
  endpoint: string;
  maxFiles?: number;
  className?: string;
  appearance?: Record<string, unknown>;
  content?: Record<string, unknown>;
  onClientUploadComplete?: (
    res: Array<{ url: string; name: string; type: string; size: number }>,
  ) => void;
  onUploadError?: (error: Error) => void;
  onUploadBegin?: (name: string) => void;
  onUploadProgress?: (progress: number) => void;
};

export function UploadButton(_props: UploadButtonProps) {
  return (
    <Button type="button" variant="outline" size="sm" disabled className="rounded-xl">
      Image upload unavailable
    </Button>
  );
}
