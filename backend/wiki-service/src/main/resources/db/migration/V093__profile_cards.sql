-- Profile cards on Stream member pages (ADR-039). public_key names a card without the account's subject: the SHA-256
-- of issuer, a line feed and subject, its first 16 bytes made a version 8 UUID, exactly as ProfileKey computes it.
-- cover_asset_id is a published skin art chosen as the card's cover.
ALTER TABLE user_profile.profile
    ADD COLUMN public_key UUID,
    ADD COLUMN cover_asset_id UUID;

UPDATE user_profile.profile
SET public_key = encode(
        set_byte(set_byte(substring(digest FROM 1 FOR 16), 6, (get_byte(digest, 6) & 15) | 128),
                 8, (get_byte(digest, 8) & 63) | 128),
        'hex')::uuid
FROM (SELECT id AS profile_id, sha256(convert_to(issuer || E'\n' || subject, 'UTF8')) AS digest
      FROM user_profile.profile) AS hashed
WHERE hashed.profile_id = profile.id;

ALTER TABLE user_profile.profile
    ALTER COLUMN public_key SET NOT NULL,
    ADD CONSTRAINT uq_user_profile_public_key UNIQUE (public_key);

CREATE INDEX ix_user_profile_cover ON user_profile.profile (cover_asset_id) WHERE cover_asset_id IS NOT NULL;
