-- One row per CMS item. (collection, slug) is the public URL: /<collection>/<slug>.
CREATE TABLE items (
  id TEXT PRIMARY KEY,
  collection TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  created_on TEXT NOT NULL,
  published_on TEXT,
  data TEXT NOT NULL CHECK (json_valid(data)),
  UNIQUE (collection, slug)
);
CREATE INDEX items_listing ON items (collection, status, created_on DESC);

CREATE TABLE form_submissions (
  id TEXT PRIMARY KEY,
  form TEXT NOT NULL,
  page TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  created_on TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX form_submissions_recent ON form_submissions (form, created_on DESC);

CREATE TABLE redirects (
  path TEXT PRIMARY KEY,
  target TEXT NOT NULL,
  status INTEGER NOT NULL DEFAULT 301 CHECK (status IN (301, 302))
);

-- Addresses from the site's earlier Wix version that Google still lists.
INSERT INTO redirects (path, target, status) VALUES
  ('/ministries', '/ministry', 301),
  ('/south-asian-fellowship', '/ministry/south-asian-fellowship', 301),
  ('/children-ministry', '/ministry/childrens-ministry', 301),
  ('/login', '/', 302),
  ('/post/update-as-of-july-5th', '/blog', 302),
  ('/post/update-as-of-may-31st', '/blog', 302),
  ('/post/project-update-as-of-may-21st', '/blog', 302),
  ('/post/conference-updates-and-pakistan-flooding', '/blog', 302),
  ('/post/alpha-ministries-conference-and-ministry-updates-august-2022', '/blog', 302);
