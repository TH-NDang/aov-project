-- A member's post stands on its own; only a post that speaks for a page belongs to that page.
ALTER TABLE community.post ALTER COLUMN page_id DROP NOT NULL;
UPDATE community.post SET page_id = NULL, pinned_at = NULL WHERE NOT as_page;
ALTER TABLE community.post ADD CONSTRAINT post_voice CHECK ((page_id IS NULL) = (NOT as_page));
CREATE INDEX post_member_recent ON community.post(actor, created_at DESC) WHERE page_id IS NULL;

-- A report on a member's post names no page.
ALTER TABLE community.report ALTER COLUMN page_id DROP NOT NULL;
