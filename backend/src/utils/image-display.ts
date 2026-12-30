export const imageAspectRatios = ["auto", "16:9", "4:3", "3:2", "16:10", "6:5", "1:1", "3:4", "4:1"] as const;
export const imageFits = ["cover", "contain"] as const;

export type ImageAspectRatio = typeof imageAspectRatios[number];
export type ImageFit = typeof imageFits[number];

export function isImageAspectRatio(value: unknown): value is ImageAspectRatio {
  return typeof value === "string" && (imageAspectRatios as readonly string[]).includes(value);
}

export function isImageFit(value: unknown): value is ImageFit {
  return typeof value === "string" && (imageFits as readonly string[]).includes(value);
}
