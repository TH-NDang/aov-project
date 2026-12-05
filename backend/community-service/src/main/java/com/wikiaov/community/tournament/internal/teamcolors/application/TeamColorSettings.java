package com.wikiaov.community.tournament.internal.teamcolors.application;

import java.util.List;
import java.util.Locale;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Reading a team's colours from its logo.
 *
 * @param imageHosts
 *            the only hosts a logo is downloaded from, the site's own image host; plain HTTP only for a local host
 * @param maxImageBytes
 *            the largest logo read
 */
@ConfigurationProperties("community.team-colors")
public record TeamColorSettings(
        List<String> imageHosts,
        int maxImageBytes
) {
    public TeamColorSettings {
        imageHosts = imageHosts == null
                ? List.of()
                : imageHosts.stream().map(String::strip).filter(host -> !host.isEmpty())
                        .map(host -> host.toLowerCase(Locale.ROOT)).toList();
    }
}
