-- Public member pages: one row per account that wrote a post or comment as itself.
CREATE TABLE community.member (
    id UUID PRIMARY KEY,
    actor VARCHAR(1000) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    hidden BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL
);

INSERT INTO community.member (id, actor, name, created_at)
SELECT gen_random_uuid(), written.actor,
       (array_agg(written.author_name ORDER BY written.created_at DESC))[1],
       min(written.created_at)
FROM (
    SELECT actor, author_name, created_at FROM community.post WHERE NOT as_page
    UNION ALL
    SELECT actor, author_name, created_at FROM community.comment WHERE NOT as_page
) written
GROUP BY written.actor;
