package com.wikiaov.community.tournament.internal.teamcolors.domain;

import java.awt.image.BufferedImage;
import java.util.Arrays;

/**
 * A logo's own pixels, for Admin to redraw the logo in one colour in the browser (ADR-050): straight RGBA, row by row,
 * shrunk by area to at most {@link #MAX_SIDE} pixels a side. Colours are averaged by their alpha, so a transparent
 * background does not darken the edges of the shapes.
 */
public record LogoRaster(
        int width,
        int height,
        byte[] data
) {
    public static final int MAX_SIDE = 512;

    public LogoRaster {
        if (width < 1 || height < 1 || data.length != width * height * 4) {
            throw new IllegalArgumentException("A raster holds four bytes for each of its pixels.");
        }
        data = data.clone();
    }

    @Override
    public byte[] data() {
        return data.clone();
    }

    public static LogoRaster of(BufferedImage image) {
        int sourceWidth = image.getWidth();
        int sourceHeight = image.getHeight();
        double scale = Math.min(1, MAX_SIDE / (double) Math.max(sourceWidth, sourceHeight));
        int width = Math.max(1, (int) Math.round(sourceWidth * scale));
        int height = Math.max(1, (int) Math.round(sourceHeight * scale));

        int[] argb = image.getRGB(0, 0, sourceWidth, sourceHeight, null, 0, sourceWidth);
        byte[] data = new byte[width * height * 4];
        for (int y = 0; y < height; y++) {
            int top = y * sourceHeight / height;
            int bottom = Math.max(top + 1, (y + 1) * sourceHeight / height);
            for (int x = 0; x < width; x++) {
                int left = x * sourceWidth / width;
                int right = Math.max(left + 1, (x + 1) * sourceWidth / width);
                long alpha = 0;
                long red = 0;
                long green = 0;
                long blue = 0;
                for (int sy = top; sy < bottom; sy++) {
                    for (int sx = left; sx < right; sx++) {
                        int pixel = argb[sy * sourceWidth + sx];
                        int a = pixel >>> 24;
                        alpha += a;
                        red += (long) ((pixel >> 16) & 0xFF) * a;
                        green += (long) ((pixel >> 8) & 0xFF) * a;
                        blue += (long) (pixel & 0xFF) * a;
                    }
                }
                int count = (right - left) * (bottom - top);
                int at = (y * width + x) * 4;
                if (alpha > 0) {
                    data[at] = (byte) Math.round(red / (double) alpha);
                    data[at + 1] = (byte) Math.round(green / (double) alpha);
                    data[at + 2] = (byte) Math.round(blue / (double) alpha);
                }
                data[at + 3] = (byte) Math.round(alpha / (double) count);
            }
        }
        return new LogoRaster(width, height, data);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof LogoRaster raster && raster.width == width && raster.height == height
                && Arrays.equals(raster.data, data);
    }

    @Override
    public int hashCode() {
        return 31 * (31 * width + height) + Arrays.hashCode(data);
    }

    @Override
    public String toString() {
        return "LogoRaster[" + width + "x" + height + "]";
    }
}
