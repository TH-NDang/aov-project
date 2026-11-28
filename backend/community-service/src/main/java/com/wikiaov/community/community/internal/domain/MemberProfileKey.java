package com.wikiaov.community.community.internal.domain;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.UUID;

/**
 * The key of an account's profile card in wiki-service (ADR-039). An actor key is the token's issuer and subject on two
 * lines, which is what wiki-service hashes: SHA-256, its first 16 bytes made a version 8 UUID (RFC 9562). A member page
 * hands this key out, never the subject, and only while it is on show.
 */
public final class MemberProfileKey {
    private MemberProfileKey() {
    }

    public static UUID of(String actorKey) {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException missing) {
            throw new IllegalStateException("Every Java runtime provides SHA-256.", missing);
        }

        byte[] hash = digest.digest(actorKey.getBytes(StandardCharsets.UTF_8));
        hash[6] = (byte) ((hash[6] & 0x0f) | 0x80);
        hash[8] = (byte) ((hash[8] & 0x3f) | 0x80);

        var bytes = ByteBuffer.wrap(hash, 0, 16);
        return new UUID(bytes.getLong(), bytes.getLong());
    }
}
