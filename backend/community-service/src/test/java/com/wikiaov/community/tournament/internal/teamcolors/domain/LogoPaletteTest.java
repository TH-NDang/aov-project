package com.wikiaov.community.tournament.internal.teamcolors.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.BrandLogo;
import java.awt.Color;
import java.awt.image.BufferedImage;
import org.junit.jupiter.api.Test;

class LogoPaletteTest {
    private static final Color RED = new Color(0xE3, 0x10, 0x1A);
    private static final Color YELLOW = new Color(0xF5, 0xC4, 0x00);

    @Test
    void aOneColourMarkStandsOnItsColourAsAWhiteSilhouette() {
        var logo = canvas(100, 60);
        paint(logo, 10, 10, 80, 40, RED);

        var reading = LogoPalette.read(logo, null);

        assertThat(reading.suggestion()).isNotNull();
        assertThat(reading.suggestion().color()).isEqualTo("#e3101a");
        assertThat(reading.suggestion().logo()).isEqualTo(BrandLogo.SOLID);
        assertThat(reading.swatches()).first().satisfies(swatch -> assertThat(swatch.share()).isEqualTo(1.0));
    }

    @Test
    void aLightColourTakesBlackInk() {
        assertThat(LogoPalette.inkIsBlack(rgb(YELLOW))).isTrue();
        assertThat(LogoPalette.inkIsBlack(rgb(RED))).isFalse();
    }

    @Test
    void aBadgeOfOneColourWithAWhiteDrawingIsCutOut() {
        var logo = canvas(100, 100);
        paint(logo, 0, 0, 100, 100, RED);
        paint(logo, 30, 30, 40, 40, Color.WHITE);

        var suggestion = LogoPalette.read(logo, null).suggestion();

        assertThat(suggestion).isNotNull();
        assertThat(suggestion.logo()).isEqualTo(BrandLogo.CUTOUT);
    }

    @Test
    void aBadgeDrawnMostlyInOtherColoursKeepsItsOwnColours() {
        var logo = canvas(100, 100);
        paint(logo, 0, 0, 100, 100, RED);
        paint(logo, 10, 10, 80, 80, new Color(0x3A, 0x3D, 0x45));
        paint(logo, 40, 40, 20, 20, Color.WHITE);

        var suggestion = LogoPalette.read(logo, null).suggestion();

        assertThat(suggestion).isNotNull();
        assertThat(suggestion.color()).isEqualTo("#e3101a");
        assertThat(suggestion.logo()).isEqualTo(BrandLogo.ORIGINAL);
    }

    @Test
    void theMostCommonColourOfTwoBecomesTheGroundAndBothAreOffered() {
        var logo = canvas(100, 40);
        paint(logo, 0, 0, 70, 40, YELLOW);
        paint(logo, 70, 0, 30, 40, new Color(0x20, 0x27, 0x82));

        var reading = LogoPalette.read(logo, null);

        assertThat(reading.suggestion().color()).isEqualTo("#f5c400");
        assertThat(reading.swatches()).extracting(LogoPalette.Swatch::color).hasSize(2).first().isEqualTo("#f5c400");
    }

    @Test
    void aLogoWithoutColourStandsAsItIsOnANeutralOfTheOtherLightness() {
        var black = canvas(80, 80);
        paint(black, 10, 10, 60, 60, Color.BLACK);
        var white = canvas(80, 80);
        paint(white, 10, 10, 60, 60, Color.WHITE);

        assertThat(LogoPalette.read(black, null).suggestion())
                .isEqualTo(new LogoPalette.Suggestion(LogoPalette.LIGHT_NEUTRAL, BrandLogo.ORIGINAL));
        assertThat(LogoPalette.read(null, white).suggestion())
                .isEqualTo(new LogoPalette.Suggestion(LogoPalette.DARK_NEUTRAL, BrandLogo.ORIGINAL));
    }

    @Test
    void aVeryDarkColourIsLightenedSoThePlateReadsAsAColour() {
        var logo = canvas(60, 60);
        paint(logo, 0, 0, 60, 60, new Color(0x4A, 0x08, 0x10));

        var color = LogoPalette.read(logo, null).suggestion().color();

        float[] hsb = Color.RGBtoHSB(Integer.parseInt(color.substring(1, 3), 16),
                Integer.parseInt(color.substring(3, 5), 16), Integer.parseInt(color.substring(5, 7), 16), null);
        assertThat(hsb[2]).isGreaterThan(0.6f);
    }

    @Test
    void anEmptyLogoSuggestsNothing() {
        assertThat(LogoPalette.read(canvas(20, 20), null)).isEqualTo(LogoPalette.Reading.none());
        assertThat(LogoPalette.read(null, null)).isEqualTo(LogoPalette.Reading.none());
    }

    private static BufferedImage canvas(int width, int height) {
        return new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
    }

    private static void paint(BufferedImage image, int x, int y, int width, int height, Color color) {
        var graphics = image.createGraphics();
        graphics.setColor(color);
        graphics.fillRect(x, y, width, height);
        graphics.dispose();
    }

    private static float[] rgb(Color color) {
        return new float[] {color.getRed() / 255f, color.getGreen() / 255f, color.getBlue() / 255f};
    }
}
