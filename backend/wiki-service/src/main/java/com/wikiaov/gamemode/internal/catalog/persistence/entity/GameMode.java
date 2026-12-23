package com.wikiaov.gamemode.internal.catalog.persistence.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

@Entity
@Getter
@Setter
@Table(schema = "gamemode", name = "game_mode")
public class GameMode {
    @Id
    private UUID id;

    private String code;

    /** Its place in the group, from 1; null for a mode nobody has placed yet, which stands last. */
    private @Nullable Integer displayOrder;

    private Instant createdAt;

    private String createdByIssuer;

    private String createdBySubject;
}
