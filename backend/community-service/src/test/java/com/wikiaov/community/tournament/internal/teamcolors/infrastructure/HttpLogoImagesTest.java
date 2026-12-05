package com.wikiaov.community.tournament.internal.teamcolors.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class HttpLogoImagesTest {
    private static final List<String> HOSTS = List.of("img.athahub.com", "localhost");

    @Test
    void onlyHttpsOnTheImageHostIsRead() {
        assertThat(HttpLogoImages.address("https://img.athahub.com/assets/a/b.png", HOSTS)).isNotNull();
        assertThat(HttpLogoImages.address("http://img.athahub.com/assets/a/b.png", HOSTS)).isNull();
        assertThat(HttpLogoImages.address("https://example.com/logo.png", HOSTS)).isNull();
        assertThat(HttpLogoImages.address("https://user:pass@img.athahub.com/a.png", HOSTS)).isNull();
        assertThat(HttpLogoImages.address("not a url", HOSTS)).isNull();
        assertThat(HttpLogoImages.address(null, HOSTS)).isNull();
    }

    @Test
    void aLocalHostMayServeOverPlainHttp() {
        assertThat(HttpLogoImages.address("http://localhost:9000/assets/a/b.png", HOSTS)).isNotNull();
    }

    @Test
    void aPngIsDecodedAndAnythingElseReadsAsNoImage() throws IOException {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(4, 4, BufferedImage.TYPE_INT_ARGB), "png", output);

        assertThat(HttpLogoImages.decode(output.toByteArray())).isPresent();
        assertThat(HttpLogoImages.decode("RIFF----WEBPVP8 ".getBytes())).isEmpty();
    }
}
