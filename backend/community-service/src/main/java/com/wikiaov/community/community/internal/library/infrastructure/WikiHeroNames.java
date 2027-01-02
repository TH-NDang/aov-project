package com.wikiaov.community.community.internal.library.infrastructure;

import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Reads the heroes of the public reference catalog of wiki-service with their other names, in the languages of the
 * channels the library reads and in English, and keeps them an hour. When the Wiki cannot be read, the last answer is used; before any, there is none.
 */
@Component
class WikiHeroNames implements HeroNames {
    private static final Logger LOG = LoggerFactory.getLogger(WikiHeroNames.class);
    private static final List<String> LOCALES = List.of("vi-VN", "en-US", "zh-TW", "th-TH");
    private static final Duration KEPT = Duration.ofHours(1);
    private static final Duration RETRY = Duration.ofMinutes(1);

    private final RestClient client;
    private final Clock clock = Clock.systemUTC();
    private @Nullable List<HeroName> heroes;
    private Instant readAgainAt = Instant.EPOCH;

    WikiHeroNames(@Value("${community.wiki-base-url}") String baseUrl) {
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(15));
        client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override
    public synchronized Optional<List<HeroName>> heroes() {
        var now = clock.instant();
        if (now.isBefore(readAgainAt)) {
            return Optional.ofNullable(heroes);
        }
        try {
            var names = new LinkedHashMap<UUID, List<String>>();
            for (var locale : LOCALES) {
                read(locale, names);
            }
            heroes = names.entrySet().stream().map(entry -> new HeroName(entry.getKey(), entry.getValue())).toList();
            readAgainAt = now.plus(KEPT);
        } catch (RestClientException | IllegalArgumentException failure) {
            LOG.warn("Could not read the heroes of wiki-service for the video library: {}",
                    failure.getClass().getSimpleName());
            readAgainAt = now.plus(RETRY);
        }
        return Optional.ofNullable(heroes);
    }

    private void read(String locale, Map<UUID, List<String>> names) {
        var body = client.get().uri(builder -> builder.path("/api/wiki/v1/reference-catalog")
                .queryParam("region", "VN").queryParam("locale", locale).build()).retrieve().body(Map.class);
        var settings = map(body == null ? null : body.get("settings"));
        for (var entity : maps(settings.get("entities"))) {
            if (!"hero".equals(entity.get("kind")) || !(entity.get("id") instanceof String id)) {
                continue;
            }
            UUID heroId;
            try {
                heroId = UUID.fromString(id);
            } catch (IllegalArgumentException notAnId) {
                continue;
            }
            var list = names.computeIfAbsent(heroId, ignored -> new ArrayList<>());
            for (var translation : maps(entity.get("translations"))) {
                if (translation.get("name") instanceof String name && !name.isBlank() && !list.contains(name)) {
                    list.add(name);
                }
                if (translation.get("aliases") instanceof List<?> aliases) {
                    aliases.stream().filter(String.class::isInstance).map(String.class::cast)
                            .filter(alias -> !alias.isBlank() && !list.contains(alias)).forEach(list::add);
                }
            }
        }
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(@Nullable Object value) {
        if (value instanceof Map<?, ?> found) {
            return (Map<String, Object>) found;
        }
        throw new IllegalArgumentException("Expected a JSON object.");
    }

    private static List<Map<String, Object>> maps(@Nullable Object value) {
        if (!(value instanceof List<?> values)) {
            return List.of();
        }
        return values.stream().filter(Map.class::isInstance).map(WikiHeroNames::map).toList();
    }
}
