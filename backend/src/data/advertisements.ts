import { WithId } from "mongodb";
import { mongoClient } from "../config/database";
import type { ImageAspectRatio, ImageFit } from "../utils/image-display";

export type AdPlacement = "homepage-sidebar" | "homepage-banner" | "category-sidebar" | "article-banner";

export interface AdvertisementDocument {
  title: string;
  advertiser?: string;
  image?: string;
  imageAspectRatio?: ImageAspectRatio;
  imageFit?: ImageFit;
  imageAltText?: string;
  targetUrl?: string;
  placement: AdPlacement;
  startDate: Date | null;
  endDate: Date | null;
  active: boolean;
  priority?: number;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function advertisementsCollection() {
  return mongoClient.db().collection<AdvertisementDocument>("advertisements");
}

export async function initializeAdvertisements(): Promise<void> {
  await advertisementsCollection().createIndex({ placement: 1, active: 1 });
  await advertisementsCollection().createIndex({ startDate: 1, endDate: 1 });
  await advertisementsCollection().createIndex({ deletedAt: 1 });
}

export function toPublicAdvertisement(advertisement: WithId<AdvertisementDocument>) {
  const safeTargetUrl = (() => {
    if (!advertisement.targetUrl) return undefined;
    try {
      const url = new URL(advertisement.targetUrl);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
    } catch {
      return undefined;
    }
  })();
  return {
    id: advertisement._id.toHexString(),
    title: advertisement.title,
    advertiser: advertisement.advertiser ?? "",
    image: advertisement.image,
    imageAspectRatio: advertisement.imageAspectRatio ?? "auto",
    imageFit: advertisement.imageFit ?? "cover",
    imageAltText: advertisement.imageAltText ?? advertisement.title,
    targetUrl: safeTargetUrl,
    placement: advertisement.placement,
    startDate: advertisement.startDate,
    endDate: advertisement.endDate,
    active: advertisement.active,
    priority: advertisement.priority ?? 0,
    createdAt: advertisement.createdAt,
    updatedAt: advertisement.updatedAt,
  };
}
