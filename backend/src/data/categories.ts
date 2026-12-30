import { ObjectId, WithId } from "mongodb";
import { mongoClient } from "../config/database";

export interface CategoryDocument {
  name: string;
  slug: string;
  description: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function categoriesCollection() {
  return mongoClient.db().collection<CategoryDocument>("categories");
}

export async function initializeCategories(): Promise<void> {
  const collection = categoriesCollection();
  await collection.createIndex({ slug: 1 }, { unique: true });
  await collection.createIndex({ name: 1 }, { unique: true });

  const initialCategories = [
    ["Cricket", "cricket", "News, analysis and coverage from the cricket desk."],
    ["Football", "football", "Club football, national teams and the stories behind the game."],
    ["Rugby", "rugby", "Club rivalries, school rugby and international competition."],
    ["Athletics", "athletics", "Track, field and the athletes pushing their limits."],
    ["Other Sports", "other-sports", "Community sport and perspectives from across the sporting world."],
  ] as const;

  const now = new Date();
  for (const [name, slug, description] of initialCategories) {
    await collection.updateOne(
      { $or: [{ slug }, { name }] },
      {
        $setOnInsert: { name, slug, description, active: true, createdAt: now, updatedAt: now },
      },
      { upsert: true },
    );
  }
}

export function toPublicCategory(category: WithId<CategoryDocument>) {
  return {
    id: (category._id as ObjectId).toHexString(),
    name: category.name,
    slug: category.slug,
    description: category.description,
    active: category.active,
  };
}
