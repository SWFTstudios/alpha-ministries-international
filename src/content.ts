import type { Data } from "./template.ts";

export interface Item extends Data {
  id: string;
  slug: string;
  name: string;
}

interface Row {
  id: string;
  slug: string;
  name: string;
  created_on: string;
  published_on: string | null;
  data: string;
}

const COLUMNS = "id, slug, name, created_on, published_on, data";
const toItem = (row: Row): Item => ({
  ...(JSON.parse(row.data) as Data),
  id: row.id,
  slug: row.slug,
  name: row.name,
  createdOn: row.created_on,
  publishedOn: row.published_on,
});

export type Collection =
  | "ministry" | "event" | "blog" | "authors" | "blog-categories" | "blog-tags"
  | "sponsor-a-student" | "alpha-school-sponsorship-initiative-students";

/** Statement for every published item in a small collection, newest first. */
export const listStatement = (db: D1Database, collection: Collection): D1PreparedStatement =>
  db.prepare(`SELECT ${COLUMNS} FROM items WHERE collection = ? AND status = 'published' ORDER BY created_on DESC`)
    .bind(collection);

export const itemStatement = (db: D1Database, collection: Collection, slug: string): D1PreparedStatement =>
  db.prepare(`SELECT ${COLUMNS} FROM items WHERE collection = ? AND slug = ? AND status = 'published'`)
    .bind(collection, slug);

/** Runs statements in one round trip and returns the items for each. */
export async function fetchAll(db: D1Database, statements: D1PreparedStatement[]): Promise<Item[][]> {
  const results = await db.batch<Row>(statements);
  return results.map((r) => r.results.map(toItem));
}

export const sortBy = (items: Item[], key: string, direction: 1 | -1): Item[] =>
  [...items].sort((a, b) => direction * String(a[key] ?? "").localeCompare(String(b[key] ?? "")));

/** Replaces a post's category id with the category itself. */
export const withCategories = (posts: Item[], categories: Item[]): Item[] =>
  posts.map((post) => ({ ...post, category: categories.find((c) => c.id === post.category) }));
