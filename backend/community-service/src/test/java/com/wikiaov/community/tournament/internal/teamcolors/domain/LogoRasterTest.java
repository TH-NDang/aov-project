package com.wikiaov.community.tournament.internal.teamcolors.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.image.BufferedImage;
import org.junit.jupiter.api.Test;

class LogoRasterTest {
    @Test
    void aSmallLogoKeepsEveryPixelAsStraightRgba() {
        var image = new BufferedImage(3, 2, BufferedImage.TYPE_INT_ARGB);
        image.setRGB(0, 0, 0xFFE3101A);
        image.setRGB(2, 1, 0x80FFFFFF);

        var raster = LogoRaster.of(image);

        assertThat(raster.width()).isEqualTo(3);
        assertThat(raster.height()).isEqualTo(2);
        byte[] data = raster.data();
        assertThat(data).hasSize(3 * 2 * 4);
        assertThat(rgba(data, 0)).containsExactly(0xE3, 0x10, 0x1A, 0xFF);
        assertThat(rgba(data, 1)).containsExactly(0, 0, 0, 0);
        assertThat(rgba(data, 5)).containsExactly(0xFF, 0xFF, 0xFF, 0x80);
    }

    @Test
    void aLargeLogoShrinksByAreaWithoutDarkeningItsEdges() {
        var image = new BufferedImage(2048, 1024, BufferedImage.TYPE_INT_ARGB);
        var graphics = image.createGraphics();
        graphics.setColor(Color.WHITE);
        graphics.fillRect(0, 0, 1024, 1024);
        graphics.dispose();

        var raster = LogoRaster.of(image);

        assertThat(raster.width()).isEqualTo(LogoRaster.MAX_SIDE);
        assertThat(raster.height()).isEqualTo(LogoRaster.MAX_SIDE / 2);
        byte[] data = raster.data();
        assertThat(rgba(data, 0)).containsExactly(0xFF, 0xFF, 0xFF, 0xFF);
        assertThat(rgba(data, LogoRaster.MAX_SIDE - 1)).containsExactly(0, 0, 0, 0);
    }

    @Test
    void aPixelHalfCoveredKeepsItsColourAndHalvesItsAlpha() {
        var image = new BufferedImage(1024, 1024, BufferedImage.TYPE_INT_ARGB);
        var graphics = image.createGraphics();
        graphics.setColor(new Color(0x24, 0x88, 0xF0));
        graphics.fillRect(0, 0, 1024, 1024);
        graphics.dispose();
        for (int y = 0; y < 1024; y++) {
            image.setRGB(1, y, 0);
        }

        var raster = LogoRaster.of(image);

        assertThat(rgba(raster.data(), 0)).containsExactly(0x24, 0x88, 0xF0, 0x80);
    }

    private static int[] rgba(byte[] data, int pixel) {
        int at = pixel * 4;
        return new int[] {data[at] & 0xFF, data[at + 1] & 0xFF, data[at + 2] & 0xFF, data[at + 3] & 0xFF};
    }
}
