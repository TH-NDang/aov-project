package com.wikiaov.community.tournament.internal.registry.application;

import com.wikiaov.community.tournament.internal.registry.persistence.PlayerRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Where readers find a player: a profile merged into another is read under the id of the one that stays. */
@Service
public class PlayerAddresses {
    /** {@code playerId} is the asked id itself unless that profile was merged into another. */
    public record PlayerAddress(
            UUID playerId
    ) {
    }

    private final PlayerRepository players;

    public PlayerAddresses(PlayerRepository players) {
        this.players = players;
    }

    @Transactional(readOnly = true)
    public PlayerAddress of(UUID id) {
        return new PlayerAddress(players.findMergedInto(id).orElse(id));
    }
}
