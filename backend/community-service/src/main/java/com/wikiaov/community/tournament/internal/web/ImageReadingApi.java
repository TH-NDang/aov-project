package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.List;
import java.util.UUID;

/** The match recorder's reading of a captured picture (ADR-045). */
@Tag(name = "image reading")
public interface ImageReadingApi {
    @Operation(operationId = "imageReadingApi_read", summary = "Find the heroes, items, emblems, spells, arcana, teams and players of a game in a picture", description = "The body is the picture itself (PNG, JPEG or WebP). The catalogue is the one the game is "
            + "recorded in, read with the same parameters as the editor catalogue. teams (at most 4) are found by "
            + "their logos; text=true also reads arcana names, team names and the names of the given players "
            + "(at most 60), with the lane mark beside a player's name, from the picture's text.")
    ImageReadingView read(String region, String locale, UUID seasonId, UUID patchVariantId, boolean includeUnscoped,
            boolean text, List<UUID> teams, List<UUID> players, @Parameter(hidden = true) HttpServletRequest request)
            throws IOException;
}
