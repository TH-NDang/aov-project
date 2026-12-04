package com.wikiaov.community.tournament.internal.imagereading.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.sun.net.httpserver.HttpServer;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReaderSettings;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Alternative;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Found;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Thing;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class HttpImageReaderTest {
    private static final List<Thing> THINGS = List.of(new Thing("item", "a", "Kiếm", List.of("https://img/a.png")));

    private final AtomicReference<String> sent = new AtomicReference<>();
    private final AtomicReference<String> contentLength = new AtomicReference<>();
    private final AtomicReference<String> transferEncoding = new AtomicReference<>();
    private HttpServer server;
    private HttpImageReader reader;
    private int status = 200;
    private String answer = "{}";

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/read", exchange -> {
            contentLength.set(exchange.getRequestHeaders().getFirst("Content-Length"));
            transferEncoding.set(exchange.getRequestHeaders().getFirst("Transfer-Encoding"));
            sent.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            var bytes = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        reader = new HttpImageReader(new ImageReaderSettings("http://127.0.0.1:" + server.getAddress().getPort(),
                Duration.ofSeconds(5), 1000));
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void sendsThePictureAsBase64WithTheThingsAndReadsWhatWasFound() {
        answer = """
                {"found": [{"kind": "item", "id": "a", "box": [1.5, 2, 30, 31], "score": 0.88, "sure": true,
                            "alternatives": [{"kind": "item", "id": "b"}], "by": "icon"},
                           {"kind": "arcana", "id": "c", "box": [0, 0, 10, 5], "score": 0.97, "sure": true,
                            "alternatives": [], "by": "text", "text": "Hủy Diệt x10", "count": 10},
                           {"kind": "hero", "id": "d", "box": [0, 0, 10, 10], "score": 0.85, "sure": true,
                            "alternatives": [], "by": "icon", "grey": true},
                           {"kind": "player", "id": "e", "box": [0, 0, 40, 9], "score": 1.0, "sure": true,
                            "alternatives": [], "by": "text", "text": "FISH", "lane": "MID"}],
                 "width": 640, "height": 360, "missingIcons": 1, "timings": {"total": 0.4}}
                """;

        var reading = reader.read(new byte[] {1, 2, 3}, THINGS, true);

        assertThat(sent.get()).contains("\"image\":\"AQID\"", "\"text\":true", "\"kind\":\"item\"",
                "\"icons\":[\"https://img/a.png\"]", "\"names\":[]");
        assertThat(reading.width()).isEqualTo(640);
        assertThat(reading.missingIcons()).isEqualTo(1);
        assertThat(reading.found().getFirst()).satisfies(found -> {
            assertThat(found.x()).isEqualTo(1.5);
            assertThat(found.height()).isEqualTo(31);
            assertThat(found.alternatives()).containsExactly(new Alternative("item", "b"));
            assertThat(found.text()).isNull();
        });
        assertThat(reading.found().get(1).count()).isEqualTo(10);
        assertThat(reading.found()).extracting(Found::grey, Found::lane).containsExactly(tuple(false, null),
                tuple(false, null), tuple(true, null), tuple(false, "MID"));
    }

    @Test
    void sendsAHerosPortraitOnlyWhenItHasOne() {
        reader.read(new byte[] {1},
                List.of(new Thing("hero", "h", "Valhein", List.of(), List.of(), "https://img/p.png"),
                        new Thing("hero", "g", "Violet", List.of("https://img/g.png"))),
                false);

        assertThat(sent.get()).contains("\"id\":\"h\",\"name\":\"Valhein\",\"names\":[],\"icons\":[],"
                + "\"portrait\":\"https://img/p.png\"}");
        assertThat(sent.get()).contains("\"icons\":[\"https://img/g.png\"]}");
    }

    @Test
    void sendsTheBodyWithItsLengthBecauseTheReaderDoesNotReadAChunkedBody() {
        reader.read(new byte[] {1, 2, 3}, THINGS, false);

        assertThat(transferEncoding.get()).isNull();
        assertThat(contentLength.get()).isEqualTo(String.valueOf(sent.get().getBytes(StandardCharsets.UTF_8).length));
    }

    @Test
    void aPictureTheReaderRefusesIsToldApartFromAReaderThatFails() {
        status = 400;
        answer = "{\"error\": \"image is not a PNG, JPEG or WebP picture\"}";
        assertThatThrownBy(() -> reader.read(new byte[] {1}, THINGS, false)).isInstanceOf(ImageReader.Refused.class);

        status = 503;
        answer = "{\"error\": \"another reading is still running\"}";
        assertThatThrownBy(() -> reader.read(new byte[] {1}, THINGS, false))
                .isInstanceOf(ImageReader.Unavailable.class);
    }

    @Test
    void aReaderThatCannotBeReachedIsUnavailable() {
        server.stop(0);

        assertThatThrownBy(() -> reader.read(new byte[] {1}, THINGS, false))
                .isInstanceOf(ImageReader.Unavailable.class);
    }
}
