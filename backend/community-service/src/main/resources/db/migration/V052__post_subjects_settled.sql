-- When Admin staff last settled what a post is about. A post about nothing in particular keeps no subject and leaves the
-- posts that wait for one, which otherwise only grow.
ALTER TABLE community.post ADD COLUMN subjects_settled_at timestamptz;
