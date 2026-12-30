import { Router } from "express";
import { ObjectId } from "mongodb";
import { advertisementsCollection, AdPlacement, toPublicAdvertisement } from "../data/advertisements";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";

export const advertisementRouter = Router();

advertisementRouter.get("/active", async (req, res) => {
  const now = new Date();
  const placement = typeof req.query.placement === "string" ? req.query.placement : undefined;
  const filter: Record<string, unknown> = {
    active: true,
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
    ],
  };
  if (placement) filter.placement = placement;
  const advertisements = await advertisementsCollection().find(filter).sort({ createdAt: -1 }).toArray();
  res.status(200).json({ data: advertisements.map(toPublicAdvertisement), total: advertisements.length });
});

advertisementRouter.post("/", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const placements: AdPlacement[] = ["homepage-sidebar", "homepage-banner", "category-sidebar", "article-banner"];
  const { title, image, targetUrl, placement, startDate, endDate, active } = req.body;
  if (!title || !placements.includes(placement)) {
    res.status(400).json({ error: "Title and a valid placement are required" });
    return;
  }
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;
  if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime())) || (start && end && end < start)) {
    res.status(400).json({ error: "Invalid advertisement date range" });
    return;
  }
  const now = new Date();
  const result = await advertisementsCollection().insertOne({
    title: String(title).trim(),
    image: typeof image === "string" ? image.trim() : undefined,
    targetUrl: typeof targetUrl === "string" ? targetUrl.trim() : undefined,
    placement,
    startDate: start,
    endDate: end,
    active: active !== false,
    createdAt: now,
    updatedAt: now,
  });
  const advertisement = await advertisementsCollection().findOne({ _id: result.insertedId });
  res.status(201).json(advertisement ? toPublicAdvertisement(advertisement) : { id: result.insertedId.toHexString() });
});

advertisementRouter.put("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  const update: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of ["title", "image", "targetUrl", "placement", "active"]) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }
  if (req.body.startDate !== undefined) update.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
  if (req.body.endDate !== undefined) update.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
  const start = update.startDate instanceof Date ? update.startDate : null;
  const end = update.endDate instanceof Date ? update.endDate : null;
  if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime())) || (start && end && end < start)) {
    res.status(400).json({ error: "Invalid advertisement date range" });
    return;
  }
  const result = await advertisementsCollection().findOneAndUpdate({ _id: new ObjectId(id) }, { $set: update }, { returnDocument: "after" });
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
    { _id: new ObjectId(id) },
    { $set: { active: false, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Advertisement not found" });
    return;
  }
  res.status(200).json({ message: "Advertisement deactivated successfully" });
});
