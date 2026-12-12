package com.wikiaov.media.internal.cut.domain;

import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaException;
import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaReason;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Iterator;
import javax.imageio.IIOException;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

/**
 * Cuts one framed part out of a picture and scales it to a fixed size, e.g. a skin portrait out of the skin's wide
 * cover. Only the framed part is decoded, and a frame far larger than the result is read at a lower resolution first,
 * so a big source never needs its full size in memory.
 */
public final class PictureCut {

    /** Largest side of a cut picture. */
    public static final int MAX_SIDE = 2048;
    /** Smallest side of a frame or a result, in pixels. */
    public static final int MIN_SIDE = 16;
    /** How far the frame's shape may differ from the result's before the result would look stretched. */
    static final double SHAPE_TOLERANCE = 0.02;

    private PictureCut() {
    }

    /** A rectangle of the source picture, in its own pixels from the top left. */
    public record Frame(
            int left,
            int top,
            int width,
            int height
    ) {

        public boolean fitsIn(int sourceWidth, int sourceHeight) {
            return left >= 0 && top >= 0 && width >= MIN_SIDE && height >= MIN_SIDE
                    && (long) left + width <= sourceWidth && (long) top + height <= sourceHeight;
        }

        /** Whether this frame has the shape of a {@code width} x {@code height} result, within rounding. */
        public boolean hasShapeOf(int resultWidth, int resultHeight) {
            double frame = (double) width / height;
            double result = (double) resultWidth / resultHeight;
            return Math.abs(frame - result) / result <= SHAPE_TOLERANCE;
        }
    }

    /** What is laid over the scaled picture. */
    public enum Finish {
        NONE,
        /**
         * The dark blue fade that ends the game's own skin portraits, so a cut portrait sits among them. Measured on
         * 400 official 278 x 436 portraits: it starts at 57% of the height and covers 97% by the last tenth.
         */
        PORTRAIT_FADE
    }

    /** The fade colour, red, green, blue. */
    static final int[] FADE_COLOUR = {44, 45, 89};
    /** Pairs of (fraction of the height, share of the fade colour), linear between them. */
    static final double[][] FADE_STOPS = {
            {0.569, 0}, {0.606, 0.06}, {0.642, 0.144}, {0.679, 0.247}, {0.716, 0.356}, {0.752, 0.468},
            {0.789, 0.579}, {0.826, 0.686}, {0.862, 0.786}, {0.899, 0.869}, {0.936, 0.937}, {0.972, 0.97},
            {1, 0.97}
    };

    /**
     * Cuts {@code frame} out of the picture in {@code source} and returns a {@code width} x {@code height} PNG.
     * The caller checks the frame against the stored size of the picture first. Does not close the stream.
     *
     * @throws InvalidMediaException {@code UNSUPPORTED_FORMAT} when the picture cannot be decoded here (WebP, CMYK
     *                               JPEG), {@code CORRUPT_IMAGE} when it is broken or smaller than the frame
     */
    public static byte[] cut(InputStream source, Frame frame, int width, int height, Finish finish) throws IOException {
        BufferedImage region = readRegion(source, frame, width, height);
        BufferedImage scaled = scale(region, width, height);
        if (finish == Finish.PORTRAIT_FADE) {
            fade(scaled);
        }
        return png(scaled);
    }

    private static BufferedImage readRegion(InputStream source, Frame frame, int width, int height) throws IOException {
        try (ImageInputStream input = ImageIO.createImageInputStream(source)) {
            Iterator<ImageReader> readers = input == null ? null : ImageIO.getImageReaders(input);
            if (readers == null || !readers.hasNext()) {
                throw new InvalidMediaException(InvalidMediaReason.UNSUPPORTED_FORMAT,
                        "Only PNG and JPEG pictures can be cut on the server.");
            }
            ImageReader reader = readers.next();
            try {
                // The WebP reader on the class path for the sized copies (ADR-055) decodes whole pictures only.
                if ("webp".equalsIgnoreCase(reader.getFormatName())) {
                    throw new InvalidMediaException(InvalidMediaReason.UNSUPPORTED_FORMAT,
                            "Only PNG and JPEG pictures can be cut on the server.");
                }
                reader.setInput(input, true, true);
                if (!frame.fitsIn(reader.getWidth(0), reader.getHeight(0))) {
                    throw new InvalidMediaException(InvalidMediaReason.CORRUPT_IMAGE,
                            "The stored picture is smaller than its recorded size.");
                }
                ImageReadParam param = reader.getDefaultReadParam();
                param.setSourceRegion(new Rectangle(frame.left(), frame.top(), frame.width(), frame.height()));
                // Keeps at least twice the result's pixels, so the averaging below still smooths the edges.
                int step = Math.max(1, Math.min(frame.width() / (2 * width), frame.height() / (2 * height)));
                param.setSourceSubsampling(step, step, 0, 0);
                return rgb(reader.read(0, param));
            } catch (IIOException ex) {
                throw new InvalidMediaException(InvalidMediaReason.UNSUPPORTED_FORMAT,
                        "This picture cannot be decoded on the server: " + ex.getMessage());
            } finally {
                reader.dispose();
            }
        }
    }

    /** Halves the picture while it is more than twice the result, then draws the last step bicubic. */
    static BufferedImage scale(BufferedImage picture, int width, int height) {
        BufferedImage current = picture;
        while (current.getWidth() >= 2 * width && current.getHeight() >= 2 * height) {
            current = draw(current, current.getWidth() / 2, current.getHeight() / 2,
                    RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        }
        return draw(current, width, height, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
    }

    private static BufferedImage draw(BufferedImage picture, int width, int height, Object interpolation) {
        BufferedImage target = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = target.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, interpolation);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.drawImage(picture, 0, 0, width, height, null);
        } finally {
            graphics.dispose();
        }
        return target;
    }

    private static BufferedImage rgb(BufferedImage picture) {
        if (picture.getType() == BufferedImage.TYPE_INT_RGB) {
            return picture;
        }
        // Transparent parts land on black, like the game's own pictures, which have no transparency.
        return draw(picture, picture.getWidth(), picture.getHeight(),
                RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR);
    }

    static double fadeShare(double fraction) {
        if (fraction <= FADE_STOPS[0][0]) {
            return 0;
        }
        for (int i = 1; i < FADE_STOPS.length; i++) {
            double[] to = FADE_STOPS[i];
            if (fraction <= to[0]) {
                double[] from = FADE_STOPS[i - 1];
                return from[1] + (to[1] - from[1]) * (fraction - from[0]) / (to[0] - from[0]);
            }
        }
        return FADE_STOPS[FADE_STOPS.length - 1][1];
    }

    private static void fade(BufferedImage picture) {
        int width = picture.getWidth();
        int height = picture.getHeight();
        int[] row = new int[width];
        for (int y = 0; y < height; y++) {
            double share = fadeShare((y + 0.5) / height);
            if (share <= 0) {
                continue;
            }
            picture.getRGB(0, y, width, 1, row, 0, width);
            for (int x = 0; x < width; x++) {
                int pixel = row[x];
                int red = mix((pixel >> 16) & 0xFF, FADE_COLOUR[0], share);
                int green = mix((pixel >> 8) & 0xFF, FADE_COLOUR[1], share);
                int blue = mix(pixel & 0xFF, FADE_COLOUR[2], share);
                row[x] = (red << 16) | (green << 8) | blue;
            }
            picture.setRGB(0, y, width, 1, row, 0, width);
        }
    }

    private static int mix(int value, int colour, double share) {
        return (int) Math.round(value * (1 - share) + colour * share);
    }

    private static byte[] png(BufferedImage picture) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            if (!ImageIO.write(picture, "png", out)) {
                throw new IllegalStateException("No PNG writer is available.");
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
        return out.toByteArray();
    }
}
