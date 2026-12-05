package com.wikiaov.community.tournament.internal.teamcolors.infrastructure;

import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColorSettings;
import com.wikiaov.community.tournament.internal.teamcolors.application.port.LogoImages;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import javax.imageio.ImageIO;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Downloads logos from the site's own image host only, so a request cannot make the service fetch an address of its
 * choosing. Redirects are not followed, a logo is read up to the size limit, and PNG, JPEG and GIF are decoded; a
 * WebP logo reads as no image.
 */
@Component
class HttpLogoImages implements LogoImages {
    private static final Logger log = LoggerFactory.getLogger(HttpLogoImages.class);

    private final RestClient client;
    private final TeamColorSettings settings;

    HttpLogoImages(TeamColorSettings settings) {
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NEVER).connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(15));
        this.client = RestClient.builder().requestFactory(factory).build();
        this.settings = settings;
    }

    @Override
    public boolean allowed(String url) {
        return address(url, settings.imageHosts()) != null;
    }

    @Override
    public Optional<BufferedImage> load(String url) {
        var uri = address(url, settings.imageHosts());
        if (uri == null) {
            return Optional.empty();
        }
        try {
            byte[] data = client.get().uri(uri).exchange((request, response) -> {
                if (!response.getStatusCode().is2xxSuccessful()) {
                    return null;
                }
                try (InputStream body = response.getBody()) {
                    byte[] read = body.readNBytes(settings.maxImageBytes() + 1);
                    return read.length > settings.maxImageBytes() ? null : read;
                }
            });
            return data == null ? Optional.empty() : decode(data);
        } catch (RestClientException failure) {
            log.warn("Could not read a team logo from {}: {}", uri.getHost(), failure.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    static Optional<BufferedImage> decode(byte[] data) {
        try {
            return Optional.ofNullable(ImageIO.read(new ByteArrayInputStream(data)));
        } catch (IOException | RuntimeException unreadable) {
            return Optional.empty();
        }
    }

    /** The logo's address when it is HTTPS on an allowed host; plain HTTP only for a local host. */
    static @Nullable URI address(@Nullable String url, List<String> hosts) {
        if (url == null) {
            return null;
        }
        URI uri;
        try {
            uri = URI.create(url.strip());
        } catch (IllegalArgumentException malformed) {
            return null;
        }
        String host = uri.getHost() == null ? null : uri.getHost().toLowerCase(Locale.ROOT);
        if (host == null || uri.getUserInfo() != null || !hosts.contains(host)) {
            return null;
        }
        boolean local = host.equals("localhost") || host.equals("127.0.0.1");
        return "https".equals(uri.getScheme()) || (local && "http".equals(uri.getScheme())) ? uri : null;
    }
}
