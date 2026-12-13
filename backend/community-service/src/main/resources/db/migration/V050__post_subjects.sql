-- What a post is about (ADR-057): heroes and game entries of the Wiki, circuits, organizations, competitions, teams,
-- players and people. A page's own posts are about the page without a row here. The ids of Wiki entries are kept as
-- given, since the Wiki keeps its own database; `origin` says whether the writer or Admin staff chose the subject.
CREATE TABLE community.post_subject (
    id uuid PRIMARY KEY,
    post_id uuid NOT NULL REFERENCES community.post(id) ON DELETE CASCADE,
    kind varchar(16) NOT NULL CHECK (kind IN ('HERO', 'ITEM', 'ENCHANTMENT', 'ARCANA', 'SPELL', 'MODE', 'CIRCUIT',
        'ORGANIZATION', 'COMPETITION', 'TEAM', 'PLAYER', 'PERSON')),
    entity_id uuid NOT NULL,
    origin varchar(8) NOT NULL CHECK (origin IN ('AUTHOR', 'STAFF')),
    position smallint NOT NULL,
    UNIQUE (post_id, kind, entity_id)
);
CREATE INDEX post_subject_lookup ON community.post_subject(kind, entity_id);
