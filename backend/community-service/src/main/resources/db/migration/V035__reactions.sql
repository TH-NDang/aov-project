-- Six reactions instead of a single like; existing likes become LIKE.
ALTER TABLE community.post_like ADD COLUMN reaction VARCHAR(16) NOT NULL DEFAULT 'LIKE'
    CONSTRAINT post_like_reaction CHECK (reaction IN ('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'));

ALTER TABLE community.comment_like ADD COLUMN reaction VARCHAR(16) NOT NULL DEFAULT 'LIKE'
    CONSTRAINT comment_like_reaction CHECK (reaction IN ('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'));
