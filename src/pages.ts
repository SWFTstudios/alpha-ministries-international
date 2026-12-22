import { compile, markCurrent, type Data } from "./template.ts";
import {
  fetchAll, itemStatement, listStatement, sortBy, withCategories, type Collection, type Item,
} from "./content.ts";
import head from "./templates/_head.html";
import nav from "./templates/_nav.html";
import footer from "./templates/_footer.html";
import home from "./templates/home.html";
import about from "./templates/about.html";
import contact from "./templates/contact.html";
import donate from "./templates/donate.html";
import event from "./templates/event.html";
import ministry from "./templates/ministry.html";
import team from "./templates/team.html";
import blog from "./templates/blog.html";
import award from "./templates/sophia-behimer-award.html";
import notFound from "./templates/404.html";
import license from "./templates/license.html";
import changeLog from "./templates/change-log.html";
import styleGuide from "./templates/style-guide.html";
import ministryItem from "./templates/ministry-item.html";
import eventItem from "./templates/event-item.html";
import blogItem from "./templates/blog-item.html";
import authorsItem from "./templates/authors-item.html";
import categoryItem from "./templates/blog-categories-item.html";
import tagItem from "./templates/blog-tags-item.html";
import sponsorItem from "./templates/sponsor-item.html";
import schoolItem from "./templates/school-item.html";

type Template = (data: Data) => string;
const page = (source: string): Template => compile(source, { head, nav, footer });

/** Puts the nth item of a list in its own single-item list (`name0`, `name1`, ...). */
const slots = (name: string, items: Item[], count: number): Data =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`${name}${i}`, items.slice(i, i + 1)]));

interface Page {
  template: Template;
  /** Extra collections to load; the ministries (for the menu) are always loaded. */
  needs?: Collection[];
  data?: (lists: Item[][], ministries: Item[], item: Item) => Data;
}

const STATIC: Record<string, Page> = {
  "/": {
    template: page(home),
    needs: ["event"],
    data: ([events], ministries) => ({
      ministries: sortBy(ministries, "menu-order", 1),
      ministriesNumbered: ministries,
      ...slots("eventSlot", sortBy(events!, "date", 1), 6),
    }),
  },
  "/about": { template: page(about) },
  "/contact": { template: page(contact) },
  "/donate": { template: page(donate) },
  "/event": { template: page(event), needs: ["event"], data: ([events]) => ({ events: sortBy(events!, "date", -1) }) },
  "/ministry": {
    template: page(ministry),
    data: (_, ministries) => ({ ministriesPage: sortBy(ministries, "publishedOn", -1) }),
  },
  "/team": { template: page(team) },
  "/blog": {
    template: page(blog),
    needs: ["blog", "blog-categories", "blog-tags"],
    data: ([posts, categories, tags]) => {
      const blogs = withCategories(posts!, categories!);
      return { blogs, categories, tags, ...slots("blogSlot", blogs, 4) };
    },
  },
  "/sophia-behimer-award": { template: page(award) },
  "/404": { template: page(notFound) },
  "/utility/license": { template: page(license) },
  "/utility/change-log": { template: page(changeLog) },
  "/utility/style-guide": { template: page(styleGuide) },
};

const postsWhere = (match: (post: Item, item: Item) => boolean): Pick<Page, "needs" | "data"> => ({
  needs: ["blog", "blog-categories"],
  data: ([posts, categories], _, item) => ({
    blogs: withCategories(posts!.filter((p) => match(p, item)), categories!),
  }),
});

const ITEMS: Record<Collection, Page> = {
  ministry: {
    template: page(ministryItem),
    data: (_, ministries, item) => ({ others: ministries.filter((m) => m.id !== item.id) }),
  },
  event: { template: page(eventItem) },
  blog: {
    template: page(blogItem),
    needs: ["blog", "blog-categories", "blog-tags"],
    data: ([posts, categories, tags], _, item) => ({
      others: withCategories(posts!.filter((p) => p.id !== item.id), categories!),
      category: categories!.find((c) => c.id === item.category),
      categories,
      tags,
    }),
  },
  authors: { template: page(authorsItem), ...postsWhere((post, item) => post.author === item.id) },
  "blog-categories": { template: page(categoryItem), ...postsWhere((post, item) => post.category === item.id) },
  "blog-tags": {
    template: page(tagItem),
    ...postsWhere((post, item) => Array.isArray(post.tags) && post.tags.includes(item.id)),
  },
  "sponsor-a-student": { template: page(sponsorItem) },
  "alpha-school-sponsorship-initiative-students": { template: page(schoolItem) },
};

export const STATIC_PATHS = Object.keys(STATIC);
const isCollection = (name: string): name is Collection => Object.hasOwn(ITEMS, name);

/** Renders the page at `path`, or returns null when there isn't one. */
export async function renderPath(db: D1Database, path: string): Promise<string | null> {
  if (Object.hasOwn(STATIC, path)) return render(db, path, STATIC[path]!);
  const [, collection, slug, ...rest] = path.split("/");
  if (!collection || !slug || rest.length > 0 || !isCollection(collection)) return null;
  return render(db, path, ITEMS[collection], itemStatement(db, collection, slug));
}

async function render(db: D1Database, path: string, def: Page, itemQuery?: D1PreparedStatement): Promise<string | null> {
  const needs = (def.needs ?? []).map((c) => listStatement(db, c));
  const [ministries, ...rest] = await fetchAll(db, [listStatement(db, "ministry"), ...needs, ...(itemQuery ? [itemQuery] : [])]);
  const lists = rest.slice(0, needs.length);
  const item = itemQuery ? rest[needs.length]![0] : ({} as Item);
  if (!item) return null;
  const data = { ...item, ...def.data?.(lists, ministries!, item), navMinistries: sortBy(ministries!, "menu-order", 1) };
  return markCurrent(def.template(data), path);
}
