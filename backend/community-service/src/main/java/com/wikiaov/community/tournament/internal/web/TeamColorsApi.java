package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors.Logo;
import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors.Logos;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoPalette.Reading;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoRaster;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

/** A team's colour read from its logo, suggested to Admin beside the colour field (ADR-050). */
@Tag(name = "team colors")
public interface TeamColorsApi {
    @Operation(operationId = "teamColorsApi_read", summary = "Read the colours of a team's logo and suggest the plate it stands on", description = "The logos must be on the site's own image host. swatches are the logo's colours, the most "
            + "common first, with the share of the logo each covers; suggestion is the colour to stand the logo on and "
            + "how to draw it there (SOLID, CUTOUT or ORIGINAL). A logo that cannot be read (WebP, or not found) gives "
            + "no swatches and no suggestion.")
    Reading read(Logos body);

    @Operation(operationId = "teamColorsApi_pixels", summary = "Read a logo's pixels for Admin to redraw it in one colour", description = "The logo must be a PNG or JPEG on the site's own "
            + "image host. width and height are at most 512; data is the pixels as straight RGBA bytes, row by row, "
            + "in Base64. A logo that cannot be read is a bad request.")
    LogoRaster pixels(Logo body);
}
