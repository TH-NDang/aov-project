package com.wikiaov.media.internal.copies.domain;

import com.luciad.imageio.webp.WebPWriteParam;
import java.awt.AlphaComposite;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import org.jspecify.annotations.Nullable;

/**
 * Makes the copies of a picture at the fixed widths the Wiki draws pictures at (ADR-055).
 *
 * <p>A copy keeps the picture's shape and is never wider than the picture: a width at or above the picture's own
 * stands for the picture at its own size, so small icons are only re-encoded, never enlarged. Copies are lossy WebP
 * with transparency kept. A copy at the picture's own size that would not be lighter than the stored picture, and
 * every copy of a picture that cannot be decoded here (a CMYK JPEG, an animated WebP), is the stored picture itself,
 * so every width always has a file.
 *
 * <p>The picture is decoded once, reading no more pixels than the widest copy needs, and each narrower copy is scaled
 * from the one before it.
 */
public final class SizedPictures {

    public static final String WEBP = "image/webp";

    private SizedPictures() {
    }

    /**
     * One copy of the picture.
     *
     * @param width       the fixed width it stands for, which names its file
     * @param bytes       the bytes to store
     * @param contentType their type: {@link #WEBP}, or the stored picture's type when the copy is the picture itself
     */
    public record Copy(
            int width,
            byte[] bytes,
            String contentType
    ) {
    }

    /**
     * Makes one copy per width of {@code widths} for the stored {@code picture} of type {@code mimeType}.
     *
     * @param quality WebP quality from 0 to 1
     */
    public static List<Copy> make(byte[] picture, String mimeType, Collection<Integer> widths, float quality) {
        List<Integer> descending = widths.stream().distinct().sorted(Comparator.reverseOrder()).toList();
        if (descending.isEmpty()) {
            return List.of();
        }

        Decoded decoded = decode(picture, mimeType, descending.getFirst());
        if (decoded == null) {
            return descending.reversed().stream().map(width -> new Copy(width, picture, mimeType)).toList();
        }

        Map<Integer, Copy> byTarget = new HashMap<>();
        List<Copy> copies = new ArrayList<>();
        BufferedImage current = decoded.image();
        for (int width : descending) {
            int target = Math.min(width, decoded.width());
            Copy made = byTarget.get(target);
            if (made == null) {
                if (target < current.getWidth()) {
                    int height = Math.max(1, Math.round((float) decoded.height() * target / decoded.width()));
                    current = scale(current, target, height);
                }
                made = target == decoded.width()
                        ? ownSize(current, picture, mimeType, quality)
                        : new Copy(target, webp(current, quality), WEBP);
                byTarget.put(target, made);
            }
            copies.add(new Copy(width, made.bytes(), made.contentType()));
        }
        return copies.reversed();
    }

    /** The picture at its own size: a stored WebP as it is, another type re-encoded when that makes it lighter. */
    private static Copy ownSize(BufferedImage image, byte[] picture, String mimeType, float quality) {
        if (WEBP.equals(mimeType)) {
            return new Copy(image.getWidth(), picture, mimeType);
        }
        byte[] encoded = webp(image, quality);
        return encoded.length < picture.length
                ? new Copy(image.getWidth(), encoded, WEBP)
                : new Copy(image.getWidth(), picture, mimeType);
    }

    /**
     * The decoded picture, read at a lower resolution when it is more than twice as wide as the widest copy, or
     * {@code null} when it cannot be decoded here.
     *
     * @param width  the picture's own width
     * @param height the picture's own height
     */
    private record Decoded(
            BufferedImage image,
            int width,
            int height
    ) {
    }

    private static @Nullable Decoded decode(byte[] picture, String mimeType, int widest) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(picture))) {
            Iterator<ImageReader> readers = input == null ? null : ImageIO.getImageReaders(input);
            if (readers == null || !readers.hasNext()) {
                return null;
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                ImageReadParam param = reader.getDefaultReadParam();
                // The WebP reader decodes whole pictures only; PNG and JPEG keep at least twice the widest copy.
                int step = WEBP.equals(mimeType) ? 1 : Math.max(1, width / (2 * Math.min(widest, width)));
                param.setSourceSubsampling(step, step, 0, 0);
                BufferedImage image = reader.read(0, param);
                return image == null ? null : new Decoded(normalized(image), width, height);
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException unreadable) {
            return null;
        }
    }

    /** Premultiplied alpha when the picture has transparency, so scaling leaves no dark fringe at its edges. */
    private static BufferedImage normalized(BufferedImage image) {
        int type = image.getColorModel().hasAlpha() ? BufferedImage.TYPE_INT_ARGB_PRE : BufferedImage.TYPE_INT_RGB;
        if (image.getType() == type) {
            return image;
        }
        return draw(image, image.getWidth(), image.getHeight(), type,
                RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR);
    }

    /** Halves the picture while it is at least twice the target, then draws the last step bicubic. */
    static BufferedImage scale(BufferedImage image, int width, int height) {
        BufferedImage current = image;
        while (current.getWidth() >= 2 * width && current.getHeight() >= 2 * height) {
            current = draw(current, current.getWidth() / 2, current.getHeight() / 2, current.getType(),
                    RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        }
        return draw(current, width, height, current.getType(), RenderingHints.VALUE_INTERPOLATION_BICUBIC);
    }

    private static BufferedImage draw(BufferedImage image, int width, int height, int type, Object interpolation) {
        BufferedImage target = new BufferedImage(width, height, type);
        Graphics2D graphics = target.createGraphics();
        try {
            graphics.setComposite(AlphaComposite.Src);
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, interpolation);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.drawImage(image, 0, 0, width, height, null);
        } finally {
            graphics.dispose();
        }
        return target;
    }

    private static byte[] webp(BufferedImage image, float quality) {
        BufferedImage straight = image.getType() == BufferedImage.TYPE_INT_ARGB_PRE
                ? draw(image, image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_ARGB,
                        RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR)
                : image;
        ImageWriter writer = webpWriter();
        try {
            WebPWriteParam param = new WebPWriteParam(writer.getLocale());
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionType(param.getCompressionTypes()[WebPWriteParam.LOSSY_COMPRESSION]);
            param.setCompressionQuality(quality);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (ImageOutputStream output = ImageIO.createImageOutputStream(out)) {
                writer.setOutput(output);
                writer.write(null, new IIOImage(straight, null, null), param);
            }
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("The WebP encoder failed on a decoded picture.", ex);
        } finally {
            writer.dispose();
        }
    }

    /** The WebP writer; plugins on the class path are looked for again once, for class loaders found late. */
    private static ImageWriter webpWriter() {
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByMIMEType(WEBP);
        if (!writers.hasNext()) {
            ImageIO.scanForPlugins();
            writers = ImageIO.getImageWritersByMIMEType(WEBP);
        }
        if (!writers.hasNext()) {
            throw new IllegalStateException("No WebP writer is available.");
        }
        return writers.next();
    }
}
