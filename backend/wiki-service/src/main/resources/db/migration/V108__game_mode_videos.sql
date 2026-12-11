-- Videos of a game mode (ADR-019): a mode becomes a subject, so its page can show how the mode plays.
ALTER TABLE video.subject_video
    DROP CONSTRAINT subject_video_subject_kind_check;

ALTER TABLE video.subject_video
    ADD CONSTRAINT subject_video_subject_kind_check
        CHECK (subject_kind IN ('HERO', 'SKIN', 'ITEM', 'ENCHANTMENT', 'ARCANA', 'SPELL', 'PATCH', 'GAME_MODE'));
