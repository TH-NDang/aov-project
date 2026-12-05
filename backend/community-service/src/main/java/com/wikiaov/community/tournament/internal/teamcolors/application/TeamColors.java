package com.wikiaov.community.tournament.internal.teamcolors.application;

import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.teamcolors.application.port.LogoImages;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoPalette;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoPalette.Reading;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoRaster;
import java.awt.image.BufferedImage;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

/**
 * Suggests a team's colour from its logo, for Admin to offer beside the colour field. The logo host sends no CORS
 * headers, so a browser cannot read a logo's pixels; the service reads them instead (ADR-050).
 */
@Service
public class TeamColors {
    private final LogoImages images;

    public TeamColors(LogoImages images) {
        this.images = images;
    }

    /** The two versions of a team's logo, as its record names them. */
    public record Logos(
            @Nullable String logoUrl,
            @Nullable String logoDarkUrl
    ) {
    }

    /** One logo, by its address on the site's image host. */
    public record Logo(
            @Nullable String url
    ) {
    }

    /** The colours of the two versions of a logo; a logo that cannot be read gives no colours rather than an error. */
    @PreAuthorize("hasAuthority('tournament:write')")
    public Reading read(Logos logos) {
        String logoUrl = logos == null ? null : logos.logoUrl();
        String logoDarkUrl = logos == null ? null : logos.logoDarkUrl();
        if (blank(logoUrl) && blank(logoDarkUrl)) {
            throw TournamentErrors.invalid("logoUrl or logoDarkUrl is required.");
        }
        for (var url : new String[] {logoUrl, logoDarkUrl}) {
            if (!blank(url) && !images.allowed(url)) {
                throw TournamentErrors.invalid("Logos are read from the site's own image host only.");
            }
        }

        var light = load(logoUrl);
        var dark = logoDarkUrl != null && logoDarkUrl.equals(logoUrl) ? null : load(logoDarkUrl);
        return LogoPalette.read(light, dark);
    }

    /**
     * A logo's pixels, shrunk to at most {@link LogoRaster#MAX_SIDE} a side, for Admin to redraw the logo in one colour
     * in the browser; the browser cannot read them from the image host itself.
     */
    @PreAuthorize("hasAuthority('tournament:write')")
    public LogoRaster pixels(Logo logo) {
        String url = logo == null ? null : logo.url();
        if (blank(url)) {
            throw TournamentErrors.invalid("url is required.");
        }
        if (!images.allowed(url)) {
            throw TournamentErrors.invalid("Logos are read from the site's own image host only.");
        }
        return images.load(url).map(LogoRaster::of)
                .orElseThrow(() -> TournamentErrors.invalid("The logo could not be read; use a PNG or JPEG picture."));
    }

    private @Nullable BufferedImage load(@Nullable String url) {
        return blank(url) ? null : images.load(url).orElse(null);
    }

    private static boolean blank(@Nullable String value) {
        return value == null || value.isBlank();
    }
}
