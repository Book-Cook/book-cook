import { attachDatabasePool, waitUntil } from "@vercel/functions";
import type { MongoClientOptions } from "mongodb";
import { MongoClient } from "mongodb";

import { HOURLY_LIMITS } from "../server/hourlyLimits";

// Check for MongoDB URI in environment variables
if (
  !process.env.MONGODB_USER ||
  !process.env.MONGODB_PASSWORD ||
  !process.env.MONGODB_CLUSTER ||
  !process.env.MONGODB_DB
) {
  const missingVars = [
    !process.env.MONGODB_USER && "MONGODB_USER",
    !process.env.MONGODB_PASSWORD && "MONGODB_PASSWORD",
    !process.env.MONGODB_CLUSTER && "MONGODB_CLUSTER",
    !process.env.MONGODB_DB && "MONGODB_DB",
  ].filter(Boolean);

  throw new Error(
    `Missing MongoDB environment variables: ${missingVars.join(", ")}. Please add them to .env.local`,
  );
}

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

const username = process.env.MONGODB_USER;
const password = process.env.MONGODB_PASSWORD;
const cluster = process.env.MONGODB_CLUSTER;
const dbName = process.env.MONGODB_DB;

// Check if custom URI is provided (best for mobile hotspot compatibility)
const customUri = process.env.MONGODB_URI;

// Primary connection URI (SRV record)
const uri =
  customUri ??
  `mongodb+srv://${username}:${password}@${cluster}/${dbName}?retryWrites=true&w=majority`;

// Simplified fallback for mobile hotspots (may not work with Atlas clusters)
const fallbackUri = `mongodb://${username}:${password}@${cluster}:27017/${dbName}?ssl=true&authSource=admin&retryWrites=true&w=majority`;

// Base connection options
const baseOptions: MongoClientOptions = {
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  // Serverless runs many short-lived instances; a large pool per instance
  // multiplies into a connection storm against the cluster.
  maxPoolSize: 10,
  // Closed before the instance is paused (see `attachDatabasePool` below);
  // one left open is dead by the time the instance wakes.
  maxIdleTimeMS: 10000,
  // Without this the driver waits out its 30s default before surfacing a
  // transient cluster blip, which is the difference between a slow page and a
  // hung one.
  serverSelectionTimeoutMS: 5000,
  retryWrites: true,
  family: 4, // Force IPv4 for mobile hotspot compatibility
  ...(process.env.NODE_ENV === "development" && {
    heartbeatFrequencyMS: 2000,
  }),
};

// SRV-specific options
const srvOptions: MongoClientOptions = {
  ...baseOptions,
  directConnection: false,
  srvMaxHosts: 0,
};

// Direct connection options (no SRV-specific options)
const directOptions: MongoClientOptions = {
  ...baseOptions,
  directConnection: false,
};

// Enhanced connection logic with automatic fallback
async function createMongoConnection(): Promise<MongoClient> {
  let client: MongoClient;

  // If custom URI is provided, use it directly (best for mobile hotspots)
  if (customUri) {
    // Choose appropriate options based on URI type
    const options = customUri.includes("mongodb+srv://")
      ? srvOptions
      : directOptions;

    try {
      client = new MongoClient(customUri, options);
      await client.connect();
      return client;
    } catch (error) {
      console.error("Custom MongoDB URI failed:", error);
      throw new Error(
        `Custom MongoDB connection failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  try {
    // First try the primary SRV connection
    client = new MongoClient(uri, srvOptions);
    await client.connect();
    return client;
  } catch (error) {
    // The direct fallback targets `cluster:27017`, which an Atlas SRV cluster
    // does not serve. In production it can only burn another timeout, so keep
    // it to development where it exists for mobile-hotspot DNS issues.
    if (process.env.NODE_ENV !== "development") {
      throw error;
    }

    console.warn(
      "Primary MongoDB SRV connection failed, trying direct connection...",
      error,
    );

    try {
      // Fallback to direct connection (no SRV) - may not work with Atlas
      client = new MongoClient(fallbackUri, directOptions);
      await client.connect();
      return client;
    } catch (fallbackError) {
      console.error("Both MongoDB connections failed:", {
        primary: error,
        fallback: fallbackError,
      });
      throw new Error(
        `MongoDB connection failed. For mobile hotspots, try setting MONGODB_URI in .env with your Atlas connection string: ${fallbackError instanceof Error ? fallbackError.message : "Unknown error"}`,
      );
    }
  }
}

/**
 * Creates the indexes the app's queries rely on, once per release: asking for
 * them all on every cold start would hold up the request that started it.
 */
async function ensureIndexes(client: MongoClient): Promise<void> {
  const db = client.db(dbName);
  const release = process.env.VERCEL_GIT_COMMIT_SHA;
  const setup = db.collection<{ _id: string; release?: string }>("setup");
  if (release && (await setup.findOne({ _id: "indexes", release }))) {
    return;
  }
  await Promise.all([
    db.collection("recipes").createIndex({ owner: 1 }),
    // What keeps Community quick at any size: it lists straight from these.
    db.collection("recipes").createIndex({ isPublic: 1, "shelf.v": 1 }),
    ...[
      ["shelf.tags", "trend"],
      ["shelf.tags", "rating"],
      ["shelf.tags", "shelf.at"],
      ["shelf.words", "adds"],
      ["shelf.words", "rating"],
      ["shelf.words", "shelf.at"],
      ["owner", "shelf.at"],
    ].map(([by, order]) =>
      db
        .collection("recipes")
        .createIndex(
          { [by]: 1, [order]: -1, _id: -1 },
          { partialFilterExpression: { "shelf.at": { $exists: true } } },
        ),
    ),
    db
      .collection("recipes")
      .createIndex(
        { featuredAt: -1, _id: -1 },
        { partialFilterExpression: { featuredAt: { $exists: true } } },
      ),
    db
      .collection("community_tags")
      .createIndex(
        { trend: -1 },
        { partialFilterExpression: { isOpen: true } },
      ),
    db
      .collection("community_tags")
      .createIndex(
        { recipes: -1 },
        { partialFilterExpression: { isOpen: true } },
      ),
    db
      .collection("community_tags")
      .createIndex(
        { starts: 1, recipes: -1 },
        { partialFilterExpression: { isOpen: true } },
      ),
    db.collection("community_tags").createIndex(
      { key: 1 },
      {
        unique: true,
        partialFilterExpression: { key: { $exists: true } },
      },
    ),
    db
      .collection("follows")
      .createIndex({ userId: 1, cook: 1 }, { unique: true }),
    db.collection("follows").createIndex({ cook: 1 }),
    db
      .collection("recipe_ratings")
      .createIndex({ recipeId: 1, userId: 1 }, { unique: true }),
    db.collection("recipe_ratings").createIndex({ userId: 1 }),
    db.collection("recipe_ratings").createIndex({ recipeId: 1, stars: 1 }),
    db
      .collection("recipe_ratings")
      .createIndex(
        { recipeId: 1, at: -1, _id: -1 },
        { partialFilterExpression: { text: { $exists: true } } },
      ),
    db
      .collection("recipe_cooks")
      .createIndex({ userId: 1, recipeId: 1, day: 1 }, { unique: true }),
    db
      .collection("recipe_cooks")
      .createIndex({ at: 1 }, { expireAfterSeconds: 120 * 24 * 60 * 60 }),
    db
      .collection("recipe_views")
      .createIndex({ recipeId: 1, userId: 1 }, { unique: true }),
    db.collection("recipe_views").createIndex({ userId: 1, at: -1 }),
    // Opening a recipe again counts again after a month.
    db
      .collection("recipe_views")
      .createIndex({ at: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }),
    db.collection("recipe_reports").createIndex({ userId: 1 }),
    db.collection("stored_photos").createIndex({ userId: 1, createdAt: 1 }),
    // Adding a shared recipe twice at once must not make two copies, unless
    // it is duplicated on purpose.
    db.collection("recipes").createIndex(
      { owner: 1, "copiedFrom.id": 1, "copiedFrom.duplicate": 1 },
      {
        unique: true,
        partialFilterExpression: { "copiedFrom.id": { $exists: true } },
      },
    ),
    // What it was before, which allowed no duplicates.
    db
      .collection("recipes")
      .dropIndex("owner_1_copiedFrom.id_1")
      .catch(() => undefined),
    db
      .collection("recipe_reports")
      .createIndex({ recipeId: 1, userId: 1 }, { unique: true }),
    db.collection("users").createIndex({ sharedWithUsers: 1 }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    ...Object.keys(HOURLY_LIMITS).flatMap((action) => {
      const attempts = db.collection(`${action}_attempts`);
      return [
        attempts.createIndex({ userId: 1, createdAt: 1 }),
        attempts.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 }),
      ];
    }),
    db
      .collection("mealPlans")
      .createIndex({ userId: 1, date: 1 }, { unique: true }),
  ]);
  if (release) {
    await setup.updateOne(
      { _id: "indexes" },
      { $set: { release } },
      { upsert: true },
    );
  }
}

function connect(): Promise<MongoClient> {
  // A rejected promise stays cached for the life of the instance, so a single
  // transient failure would break every later request. Evict it instead.
  const pending = createMongoConnection().catch((error) => {
    if (global._mongoClientPromise === pending) {
      global._mongoClientPromise = undefined;
    }
    throw error;
  });
  waitUntil(
    pending
      .then((client) => {
        attachDatabasePool(client);
        return ensureIndexes(client);
      })
      .catch((error) => console.error("Failed to set up MongoDB:", error)),
  );
  return pending;
}

/**
 * Always read the client through this. It re-reads the cache, so a connection
 * evicted after a failure is retried instead of returning the rejected promise
 * forever.
 */
export function getMongoClient(): Promise<MongoClient> {
  // Cached on `global` in every environment: it survives dev hot-reloads, and in
  // production it stops a second module instance from opening a second pool.
  global._mongoClientPromise ??= connect();
  return global._mongoClientPromise;
}
