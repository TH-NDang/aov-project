package com.wikiaov.hero.internal.skins.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Table(schema = "hero", name = "hero_skin_translation")
@IdClass(SkinTranslationRow.Key.class)
public class SkinTranslationRow extends AssignedIdentifierEntity<SkinTranslationRow.Key> {
    @Id
    private UUID skinSetRevisionId;

    @Id
    private String skinKey;

    @Id
    private String locale;

    private String name;

    private String description;

    private String acquisitionNote;

    /** The game's name the Wiki translated this one from; null for a name the game gives itself. */
    private @Nullable String translatedFrom;

    @Override
    public Key getId() {
        return new Key(skinSetRevisionId, skinKey, locale);
    }

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        public UUID skinSetRevisionId;
        public String skinKey;
        public String locale;
    }
}
