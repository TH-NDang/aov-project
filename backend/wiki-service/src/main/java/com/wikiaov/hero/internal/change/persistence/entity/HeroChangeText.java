package com.wikiaov.hero.internal.change.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.io.Serializable;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * What one Vietnamese sentence of the recorded hero changes says in another language (ADR-094). The sentence itself is
 * the key, by its digest, so the same words need one translation and changed words have none.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@IdClass(HeroChangeText.Key.class)
@Table(schema = "hero", name = "hero_change_text")
public class HeroChangeText extends AssignedIdentifierEntity<HeroChangeText.Key> {
    @Id
    private String locale;
    @Id
    @JdbcTypeCode(SqlTypes.CHAR)
    private String digest;
    private String source;
    private String text;
    private Instant updatedAt;
    private String updatedByIssuer;
    private String updatedBySubject;

    public static HeroChangeText write(String locale, String source, String text, Instant at, String issuer,
            String subject) {
        var value = new HeroChangeText();
        value.locale = locale;
        value.digest = digest(source);
        value.source = source.strip();
        value.rewrite(text, at, issuer, subject);
        return value;
    }

    public void rewrite(String text, Instant at, String issuer, String subject) {
        this.text = text;
        this.updatedAt = at;
        this.updatedByIssuer = issuer;
        this.updatedBySubject = subject;
    }

    /** The key of a sentence: the SHA-256 of its words without the spaces around them, in hex. */
    public static String digest(String source) {
        try {
            byte[] words = source.strip().getBytes(StandardCharsets.UTF_8);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(words));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is part of every Java platform.", e);
        }
    }

    @Override
    @Transient
    public Key getId() {
        return new Key(locale, digest);
    }

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        public String locale;
        public String digest;
    }
}
