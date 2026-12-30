import { Router } from "express";
import { ObjectId } from "mongodb";
import {
  AdPlacement,
  AdvertisementDocument,
  advertisementsCollection,
  toPublicAdvertisement,
} from "../data/advertisements";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { isRecord } from "../utils/request";
import { isImageAspectRatio, isImageFit } from "../utils/image-display";

export const advertisementRouter = Router();

const placements: AdPlacement[] = [
  "homepage-sidebar",
  "homepage-banner",
  "category-sidebar",
  "article-banner",
];

function isHttpUrl(value: string): boolean {
  if (value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isImageUrl(value: string): boolean {
  return value.length <= 2048 && ((value.startsWith("/uploads/") && !value.includes("..")) || isHttpUrl(value));
}

function parseDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validCampaign(startDate: Date | null, endDate: Date | null): boolean {
  return !startDate || !endDate || endDate >= startDate;
}

function campaignStatus(advertisement: AdvertisementDocument, now: Date): "paused" | "upcoming" | "expired" | "running" {
  if (!advertisement.active) return "paused";
  if (advertisement.startDate && advertisement.startDate > now) return "upcoming";
  if (advertisement.endDate && advertisement.endDate < now) return "expired";
  return "running";
}

function currentCampaignFilter(now: Date): Record<string, unknown> {
  return {
    active: true,
    deletedAt: null,
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
    ],
  };
}

advertisementRouter.get("/active", async (req, res) => {
  const now = new Date();
  const placement = typeof req.query.placement === "string" ? req.query.placement : undefined;
  if (placement && !placements.includes(placement as AdPlacement)) {
    res.status(400).json({ error: "Invalid advertisement placement" });
    return;
  }
  const filter = currentCampaignFilter(now);
  if (placement) filter.placement = placement;
  const advertisements = await advertisementsCollection()
    .find(filter)
    .sort({ priority: -1, createdAt: -1 })
    .limit(20)
    .toArray();
  res.status(200).json({ data: advertisements.map(toPublicAdvertisement), total: advertisements.length });
});

advertisementRouter.get("/", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const page = Math.min(100_000, Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1));
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const now = new Date();
  const filter: Record<string, unknown> = { deletedAt: null };

  if (typeof req.query.placement === "string" && req.query.placement !== "all") {
    if (!placements.includes(req.query.placement as AdPlacement)) {
      res.status(400).json({ error: "Invalid advertisement placement filter" });
      return;
    }
    filter.placement = req.query.placement;
  }
  if (typeof req.query.status === "string" && req.query.status !== "all") {
    const status = req.query.status;
    if (status === "paused") filter.active = false;
    else if (status === "upcoming") {
      filter.active = true;
      filter.startDate = { $gt: now };
    } else if (status === "expired") {
      filter.active = true;
      filter.endDate = { $lt: now };
    } else if (status === "active") {
      Object.assign(filter, currentCampaignFilter(now));
    } else {
      res.status(400).json({ error: "Invalid advertisement status filter" });
      return;
    }
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = escapeRegex(req.query.search.trim().slice(0, 100));
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { advertiser: { $regex: search, $options: "i" } },
    ];
  }
  const [advertisements, total] = await Promise.all([
    advertisementsCollection().find(filter).sort({ priority: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    advertisementsCollection().countDocuments(filter),
  ]);
  res.status(200).json({
    data: advertisements.map((advertisement) => ({
      ...toPublicAdvertisement(advertisement),
      campaignStatus: campaignStatus(advertisement, now),
    })),
    total,
    page,
    limit,
  });
});

advertisementRouter.get("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  const advertisement = await advertisementsCollection().findOne({ _id: new ObjectId(id), deletedAt: null });
  if (!advertisement) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  res.status(200).json(toPublicAdvertisement(advertisement));
});

advertisementRouter.post("/", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const { title, advertiser, image, imageAspectRatio, imageFit, imageAltText, targetUrl, placement, active, priority } = body;
  const selectedAspectRatio = imageAspectRatio ?? "auto";
  const selectedImageFit = imageFit ?? "cover";
  if (
    typeof title !== "string" || !title.trim() || title.length > 160 ||
    typeof advertiser !== "string" || !advertiser.trim() || advertiser.length > 160 ||
    typeof image !== "string" || !isImageUrl(image.trim()) ||
    !isImageAspectRatio(selectedAspectRatio) ||
    !isImageFit(selectedImageFit) ||
    (typeof targetUrl !== "string" || !isHttpUrl(targetUrl.trim())) ||
    typeof imageAltText !== "string" || imageAltText.trim().length > 300 ||
    !placements.includes(placement as AdPlacement) ||
    (active !== undefined && typeof active !== "boolean") ||
    (priority !== undefined && (!Number.isInteger(priority) || Number(priority) < 0 || Number(priority) > 1000))
  ) {
    res.status(400).json({ error: "Advertisement fields are invalid" });
    return;
  }
  const startDate = parseDate(body.startDate === undefined ? null : body.startDate);
  const endDate = parseDate(body.endDate === undefined ? null : body.endDate);
  if (startDate === undefined || endDate === undefined || !validCampaign(startDate, endDate)) {
    res.status(400).json({ error: "Invalid advertisement date range" });
    return;
  }
  const now = new Date();
  const advertisement: AdvertisementDocument = {
    title: title.trim(),
    advertiser: advertiser.trim(),
    image: image.trim(),
    imageAspectRatio: selectedAspectRatio,
    imageFit: selectedImageFit,
    imageAltText: imageAltText.trim(),
    targetUrl: targetUrl.trim(),
    placement: placement as AdPlacement,
    startDate,
    endDate,
    active: active !== false,
    priority: priority === undefined ? 0 : Number(priority),
    createdAt: now,
    updatedAt: now,
  };
  const result = await advertisementsCollection().insertOne(advertisement);
  const created = await advertisementsCollection().findOne({ _id: result.insertedId });
  res.status(201).json(created ? toPublicAdvertisement(created) : { id: result.insertedId.toHexString() });
});

advertisementRouter.put("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  const current = await advertisementsCollection().findOne({ _id: new ObjectId(id), deletedAt: null });
  if (!current) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  if (!isRecord(req.body)) {
    res.status(400).json({ error: "Advertisement update must be a JSON object" });
    return;
  }
  const body = req.body;
  const update: Partial<AdvertisementDocument> = {};
  const requiredText: Array<keyof Pick<AdvertisementDocument, "title" | "advertiser" | "imageAltText">> = [
    "title", "advertiser", "imageAltText",
  ];
  for (const field of requiredText) {
    if (body[field] === undefined) continue;
    const value = body[field];
    if (typeof value !== "string" || !value.trim() || value.length > (field === "imageAltText" ? 300 : 160)) {
      res.status(400).json({ error: `Invalid advertisement ${field}` });
      return;
    }
    update[field] = value.trim();
  }
  if (body.image !== undefined) {
    if (typeof body.image !== "string" || !isImageUrl(body.image.trim())) {
      res.status(400).json({ error: "A valid advertisement image is required" });
      return;
    }
    update.image = body.image.trim();
  }
  if (body.imageAspectRatio !== undefined) {
    if (!isImageAspectRatio(body.imageAspectRatio)) {
      res.status(400).json({ error: "Invalid image aspect ratio" });
      return;
    }
    update.imageAspectRatio = body.imageAspectRatio;
  }
  if (body.imageFit !== undefined) {
    if (!isImageFit(body.imageFit)) {
      res.status(400).json({ error: "Invalid image fit" });
      return;
    }
    update.imageFit = body.imageFit;
  }
  if (body.targetUrl !== undefined) {
    if (typeof body.targetUrl !== "string" || !isHttpUrl(body.targetUrl.trim())) {
      res.status(400).json({ error: "A valid http or https destination URL is required" });
      return;
    }
    update.targetUrl = body.targetUrl.trim();
  }
  if (body.placement !== undefined) {
    if (!placements.includes(body.placement as AdPlacement)) {
      res.status(400).json({ error: "Invalid advertisement placement" });
      return;
    }
    update.placement = body.placement as AdPlacement;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") {
      res.status(400).json({ error: "Invalid advertisement status" });
      return;
    }
    update.active = body.active;
  }
  if (body.priority !== undefined) {
    if (!Number.isInteger(body.priority) || Number(body.priority) < 0 || Number(body.priority) > 1000) {
      res.status(400).json({ error: "Priority must be between 0 and 1000" });
      return;
    }
    update.priority = Number(body.priority);
  }

  const startDate = parseDate(body.startDate);
  const endDate = parseDate(body.endDate);
  if ((body.startDate !== undefined && startDate === undefined) || (body.endDate !== undefined && endDate === undefined)) {
    res.status(400).json({ error: "Invalid advertisement date range" });
    return;
  }
  const mergedStart = startDate === undefined ? current.startDate : startDate;
  const mergedEnd = endDate === undefined ? current.endDate : endDate;
  if (!validCampaign(mergedStart, mergedEnd)) {
    res.status(400).json({ error: "End date must be on or after the start date" });
    return;
  }
  if (startDate !== undefined) update.startDate = startDate;
  if (endDate !== undefined) update.endDate = endDate;
  update.updatedAt = new Date();

  const result = await advertisementsCollection().findOneAndUpdate(
    { _id: new ObjectId(id), deletedAt: null },
    { $set: update },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  res.status(200).json(toPublicAdvertisement(result));
});

advertisementRouter.delete("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  const result = await advertisementsCollection().findOneAndUpdate(
    { _id: new ObjectId(id), deletedAt: null },
    { $set: { active: false, deletedAt: new Date(), updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  res.status(200).json({ message: "Advertisement deleted successfully" });
});
