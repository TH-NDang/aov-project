package com.wikiaov.community.tournament.internal.teamcolors.application.port;

import java.awt.image.BufferedImage;
import java.util.Optional;

/** Downloads a logo from the site's own image host and decodes it; anything else reads as no image. */
public interface LogoImages {
    Optional<BufferedImage> load(String url);

    /** Whether the address is one {@link #load} may read: HTTPS on the site's image host. */
    boolean allowed(String url);
}
