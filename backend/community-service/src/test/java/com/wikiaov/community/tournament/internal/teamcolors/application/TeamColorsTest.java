package com.wikiaov.community.tournament.internal.teamcolors.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors.Logo;
import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors.Logos;
import com.wikiaov.community.tournament.internal.teamcolors.application.port.LogoImages;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class TeamColorsTest {
    private static final String LOGO = "https://img.athahub.com/assets/a/logo.png";

    @Test
    void aLogoOnTheImageHostIsReadOnceWhenBothFieldsNameIt() {
        var images = new FakeImages();
        var reading = new TeamColors(images).read(new Logos(LOGO, LOGO));

        assertThat(images.loaded).containsExactly(LOGO);
        assertThat(reading.suggestion()).isNotNull();
    }

    @Test
    void aLogoElsewhereIsRefused() {
        var colors = new TeamColors(new FakeImages());

        assertThatThrownBy(() -> colors.read(new Logos("https://example.com/logo.png", null)))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> colors.read(new Logos(null, " "))).isInstanceOf(ApiException.class);
    }

    @Test
    void aLogoThatCannotBeReadGivesNoColours() {
        var images = new FakeImages();
        images.missing = true;

        var reading = new TeamColors(images).read(new Logos(LOGO, null));

        assertThat(reading.swatches()).isEmpty();
        assertThat(reading.suggestion()).isNull();
    }

    @Test
    void aLogosPixelsComeBackForTheBrowserToRedraw() {
        var raster = new TeamColors(new FakeImages()).pixels(new Logo(LOGO));

        assertThat(raster.width()).isEqualTo(10);
        assertThat(raster.height()).isEqualTo(10);
        assertThat(raster.data()).startsWith((byte) 0, (byte) 0, (byte) 255, (byte) 255);
    }

    @Test
    void pixelsAreReadOnlyFromTheImageHostAndOnlyFromAPictureThatLoads() {
        var images = new FakeImages();
        var colors = new TeamColors(images);

        assertThatThrownBy(() -> colors.pixels(new Logo("https://example.com/logo.png")))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> colors.pixels(new Logo(" "))).isInstanceOf(ApiException.class);
        assertThat(images.loaded).isEmpty();
        images.missing = true;
        assertThatThrownBy(() -> colors.pixels(new Logo(LOGO))).isInstanceOf(ApiException.class);
    }

    private static final class FakeImages implements LogoImages {
        private final List<String> loaded = new ArrayList<>();
        private boolean missing;

        @Override
        public Optional<BufferedImage> load(String url) {
            loaded.add(url);
            if (missing) {
                return Optional.empty();
            }
            var image = new BufferedImage(10, 10, BufferedImage.TYPE_INT_ARGB);
            var graphics = image.createGraphics();
            graphics.setColor(Color.BLUE);
            graphics.fillRect(0, 0, 10, 10);
            graphics.dispose();
            return Optional.of(image);
        }

        @Override
        public boolean allowed(String url) {
            return url.startsWith("https://img.athahub.com/");
        }
    }
}
