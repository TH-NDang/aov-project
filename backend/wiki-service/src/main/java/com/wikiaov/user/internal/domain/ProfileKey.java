package com.wikiaov.user.internal.domain;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.UUID;

/**
 * The public key of a profile card (ADR-039): the SHA-256 of the account's issuer, a line feed and its subject, whose
 * first 16 bytes become a version 8 UUID (RFC 9562). community-service derives the same key from its actor key, so a
 * member page can name a card without either service sharing the account's subject. Migration V093 computes the same
 * value for profiles saved before it.
 */
public final class ProfileKey {
    private ProfileKey() {
    }

    public static UUID of(String issuer, String subject) {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException missing) {
            throw new IllegalStateException("Every Java runtime provides SHA-256.", missing);
        }

        byte[] hash = digest.digest((issuer + "\n" + subject).getBytes(StandardCharsets.UTF_8));
        hash[6] = (byte) ((hash[6] & 0x0f) | 0x80);
        hash[8] = (byte) ((hash[8] & 0x3f) | 0x80);

        var bytes = ByteBuffer.wrap(hash, 0, 16);
        return new UUID(bytes.getLong(), bytes.getLong());
    }
}
