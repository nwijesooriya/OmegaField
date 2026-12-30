import { WithId } from "mongodb";
import { mongoClient } from "../config/database";

export type AdPlacement = "homepage-sidebar" | "homepage-banner" | "category-sidebar" | "article-banner";

export interface AdvertisementDocument {
  title: string;
  image?: string;
  targetUrl?: string;
  placement: AdPlacement;
  startDate: Date | null;
  endDate: Date | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function advertisementsCollection() {
  return mongoClient.db().collection<AdvertisementDocument>("advertisements");
}

export async function initializeAdvertisements(): Promise<void> {
  await advertisementsCollection().createIndex({ placement: 1, active: 1 });
  await advertisementsCollection().createIndex({ startDate: 1, endDate: 1 });
}

export function toPublicAdvertisement(advertisement: WithId<AdvertisementDocument>) {
  return {
    id: advertisement._id.toHexString(),
    title: advertisement.title,
    image: advertisement.image,
    targetUrl: advertisement.targetUrl,
    placement: advertisement.placement,
    startDate: advertisement.startDate,
    endDate: advertisement.endDate,
    active: advertisement.active,
  };
}
