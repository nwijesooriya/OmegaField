import type { ImageAspectRatio, ImageFit } from "@/types/news";

export const imageAspectRatioOptions: Array<{ value: ImageAspectRatio; label: string }> = [
  { value: "auto", label: "Automatic (layout default)" },
  { value: "16:9", label: "Widescreen (16:9)" },
  { value: "4:3", label: "Landscape (4:3)" },
  { value: "3:2", label: "Photo (3:2)" },
  { value: "16:10", label: "Wide (16:10)" },
  { value: "6:5", label: "Sidebar (6:5)" },
  { value: "1:1", label: "Square (1:1)" },
  { value: "3:4", label: "Portrait (3:4)" },
  { value: "4:1", label: "Banner (4:1)" },
];

export function imageAspectRatioStyle(
  aspectRatio: ImageAspectRatio | undefined,
  fallback: Exclude<ImageAspectRatio, "auto">,
): string {
  const selected = aspectRatio && aspectRatio !== "auto" ? aspectRatio : fallback;
  const [width, height] = selected.split(":");
  return `${width} / ${height}`;
}

export function imageFitClass(imageFit?: ImageFit): string {
  return imageFit === "contain" ? "object-contain" : "object-cover";
}
