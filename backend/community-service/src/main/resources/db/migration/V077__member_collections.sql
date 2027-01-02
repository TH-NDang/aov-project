-- Collections a member gathers on their page (ADR-107): posts, linked videos and linked pictures, in the order the member
-- gives them. A post is held by its id and read as it stands now; a video or a picture is held by its link alone.
-- HIDDEN is moderation's: the owner still sees the collection but cannot show it again.
CREATE TABLE community.collection (
    id UUID PRIMARY KEY,
    version BIGINT NOT NULL,
    actor VARCHAR(1000) NOT NULL,
    title VARCHAR(80) NOT NULL,
    description VARCHAR(500),
    status VARCHAR(8) NOT NULL CHECK (status IN ('PUBLIC', 'PRIVATE', 'HIDDEN')),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX collection_owner ON community.collection(actor, updated_at DESC, id);

CREATE TABLE community.collection_item (
    id UUID PRIMARY KEY,
    collection_id UUID NOT NULL REFERENCES community.collection(id) ON DELETE CASCADE,
    kind VARCHAR(8) NOT NULL CHECK (kind IN ('POST', 'VIDEO', 'IMAGE')),
    post_id UUID REFERENCES community.post(id) ON DELETE CASCADE,
    url VARCHAR(2000),
    caption VARCHAR(200),
    position INTEGER NOT NULL,
    added_at TIMESTAMPTZ NOT NULL,
    CHECK ((kind = 'POST') = (post_id IS NOT NULL)),
    CHECK ((kind = 'POST') = (url IS NULL)),
    UNIQUE (collection_id, post_id)
);
-- The hash keeps the longest link within what an index entry may hold.
CREATE UNIQUE INDEX collection_item_link ON community.collection_item(collection_id, md5(url));
CREATE INDEX collection_item_order ON community.collection_item(collection_id, position);
CREATE INDEX collection_item_post ON community.collection_item(post_id);

-- A report on a collection names no page and no post; it goes with the collection when the member deletes it.
ALTER TABLE community.report ADD COLUMN collection_id UUID REFERENCES community.collection(id) ON DELETE CASCADE;
