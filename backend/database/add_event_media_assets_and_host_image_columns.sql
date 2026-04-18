-- Ensure events can store one or more media image URLs.
ALTER TABLE cp.events
ADD COLUMN IF NOT EXISTS media_urls TEXT[];

ALTER TABLE cp.events
ADD COLUMN IF NOT EXISTS media_assets TEXT[];

ALTER TABLE cp.events
ALTER COLUMN media_urls SET DEFAULT '{}'::text[];

ALTER TABLE cp.events
ALTER COLUMN media_assets SET DEFAULT '{}'::text[];

UPDATE cp.events
SET media_urls = '{}'::text[]
WHERE media_urls IS NULL;

UPDATE cp.events
SET media_assets = '{}'::text[]
WHERE media_assets IS NULL;

-- Keep both columns in sync for compatibility.
UPDATE cp.events
SET media_urls = media_assets
WHERE (media_urls IS NULL OR cardinality(media_urls) = 0)
	AND media_assets IS NOT NULL
	AND cardinality(media_assets) > 0;

UPDATE cp.events
SET media_assets = media_urls
WHERE (media_assets IS NULL OR cardinality(media_assets) = 0)
	AND media_urls IS NOT NULL
	AND cardinality(media_urls) > 0;

-- Ensure event host profile image URL can be stored using existing naming convention.
ALTER TABLE cp.event_hosts
ADD COLUMN IF NOT EXISTS host_image TEXT;
