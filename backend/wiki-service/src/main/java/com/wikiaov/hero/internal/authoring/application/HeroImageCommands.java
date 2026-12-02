package com.wikiaov.hero.internal.authoring.application;

import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.platform.CatalogCodes;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Requests that take collected image options off a draft; section updates always keep them. */
public final class HeroImageCommands {
    private HeroImageCommands() {
    }

    /** The options to take off; a main image stays until another image of its role replaces it. */
    public record RemoveImagesCommand(
            @NotNull @Positive Long expectedDraftVersion,
            @NotNull @Size(min = 1, max = 200) List<@NotNull @Valid ImageRemoval> images,
            @Size(max = 4000) String changeNote
    ) {
    }

    /** One option of a skin when {@code skinKey} is given, otherwise one of the hero itself. */
    public record ImageRemoval(
            @Pattern(regexp = CatalogCodes.PATTERN) @Size(max = 64) String skinKey,
            @NotNull MediaRole role,
            @NotNull UUID assetId
    ) {
    }
}
