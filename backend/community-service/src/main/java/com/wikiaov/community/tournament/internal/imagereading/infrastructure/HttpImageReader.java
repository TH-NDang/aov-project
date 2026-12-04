package com.wikiaov.community.tournament.internal.imagereading.infrastructure;

import com.wikiaov.community.tournament.internal.imagereading.application.ImageReaderSettings;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Calls the image reader container over HTTP ({@code POST /read}, see {@code infra/image-reader/README.md}). */
@Component
class HttpImageReader implements ImageReader {
    private final @Nullable RestClient client;

    HttpImageReader(ImageReaderSettings settings) {
        if (settings.enabled()) {
            var factory = new JdkClientHttpRequestFactory(
                    HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
            factory.setReadTimeout(settings.timeout());
            // The reader reads a body by its Content-Length, and a streamed body goes out chunked without one.
            var buffered = new BufferingClientHttpRequestFactory(factory);
            client = RestClient.builder().baseUrl(settings.url()).requestFactory(buffered).build();
        } else {
            client = null;
        }
    }

    @Override
    public Reading read(byte[] image, List<Thing> things, boolean text) {
        if (client == null) {
            throw new Unavailable("No image reader is set.", null);
        }
        var body = new LinkedHashMap<String, Object>();
        body.put("image", Base64.getEncoder().encodeToString(image));
        body.put("things", things.stream().map(HttpImageReader::thing).toList());
        body.put("text", text);

        Map<?, ?> answer;
        try {
            answer = client.post().uri("/read").contentType(MediaType.APPLICATION_JSON).body(body).retrieve()
                    .body(Map.class);
        } catch (HttpClientErrorException failure) {
            if (failure.getStatusCode().isSameCodeAs(HttpStatus.BAD_REQUEST)) {
                throw new Refused("The image reader refused the picture.");
            }
            throw new Unavailable("The image reader answered " + failure.getStatusCode().value() + ".", failure);
        } catch (RestClientException failure) {
            throw new Unavailable("The image reader could not be reached.", failure);
        }
        if (answer == null) {
            throw new Unavailable("The image reader answered nothing.", null);
        }
        return reading(answer);
    }

    private static Map<String, Object> thing(Thing thing) {
        var row = new LinkedHashMap<String, Object>();
        row.put("kind", thing.kind());
        row.put("id", thing.id());
        row.put("name", thing.name());
        row.put("names", thing.names());
        row.put("icons", thing.icons());
        if (thing.portrait() != null) {
            row.put("portrait", thing.portrait());
        }
        return row;
    }

    static Reading reading(Map<?, ?> answer) {
        var found = list(answer.get("found")).stream().map(HttpImageReader::found).toList();
        return new Reading(integer(answer.get("width")), integer(answer.get("height")), found,
                integer(answer.get("missingIcons")));
    }

    private static Found found(Map<?, ?> row) {
        var box = row.get("box") instanceof List<?> values ? values : List.of();
        var alternatives = list(row.get("alternatives")).stream()
                .map(alternative -> new Alternative(text(alternative.get("kind")), text(alternative.get("id"))))
                .toList();
        return new Found(text(row.get("kind")), text(row.get("id")), number(box, 0), number(box, 1), number(box, 2),
                number(box, 3), decimal(row.get("score")), Boolean.TRUE.equals(row.get("sure")), alternatives,
                text(row.get("by")), row.get("text") instanceof String line ? line : null,
                row.get("count") instanceof Number count ? count.intValue() : null,
                Boolean.TRUE.equals(row.get("grey")), row.get("lane") instanceof String lane ? lane : null);
    }

    private static List<Map<?, ?>> list(@Nullable Object value) {
        return value instanceof List<?> rows
                ? rows.stream().filter(Map.class::isInstance).<Map<?, ?>>map(Map.class::cast).toList()
                : List.of();
    }

    private static String text(@Nullable Object value) {
        return value instanceof String string ? string : "";
    }

    private static int integer(@Nullable Object value) {
        return value instanceof Number number ? number.intValue() : 0;
    }

    private static double decimal(@Nullable Object value) {
        return value instanceof Number number ? number.doubleValue() : 0;
    }

    private static double number(List<?> values, int index) {
        return index < values.size() ? decimal(values.get(index)) : 0;
    }
}
