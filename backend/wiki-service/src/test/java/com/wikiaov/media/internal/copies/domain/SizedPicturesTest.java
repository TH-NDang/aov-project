package com.wikiaov.media.internal.copies.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.media.TestImages;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class SizedPicturesTest {

    private static final float QUALITY = 0.82f;

    @Test
    void aPictureWiderThanEveryWidthGetsOneSmallerWebpPerWidthInItsShape() throws IOException {
        byte[] picture = TestImages.jpeg(2000, 1000);

        List<SizedPictures.Copy> copies = SizedPictures.make(picture, "image/jpeg", List.of(768, 128, 1536), QUALITY);

        assertThat(copies).extracting(SizedPictures.Copy::width).containsExactly(128, 768, 1536);
        assertThat(copies).extracting(SizedPictures.Copy::contentType).containsOnly(SizedPictures.WEBP);
        assertThat(size(copies.get(0))).isEqualTo("128x64");
        assertThat(size(copies.get(1))).isEqualTo("768x384");
        assertThat(size(copies.get(2))).isEqualTo("1536x768");
    }

    @Test
    void everyWidthAboveThePictureIsThePictureAtItsOwnSizeNeverEnlarged() throws IOException {
        byte[] picture = TestImages.png(300, 200);

        List<SizedPictures.Copy> copies = SizedPictures.make(picture, "image/png", List.of(128, 384, 768), QUALITY);

        assertThat(size(copies.get(0))).isEqualTo("128x85");
        assertThat(size(copies.get(1))).isEqualTo("300x200");
        assertThat(copies.get(2).bytes()).isSameAs(copies.get(1).bytes());
    }

    @Test
    void transparentPartsStayTransparent() throws IOException {
        BufferedImage image = new BufferedImage(400, 200, BufferedImage.TYPE_INT_ARGB);
        for (int x = 200; x < 400; x++) {
            for (int y = 0; y < 200; y++) {
                image.setRGB(x, y, new Color(200, 40, 40).getRGB());
            }
        }

        SizedPictures.Copy copy = SizedPictures.make(encode(image, "png"), "image/png", List.of(128), QUALITY)
                .getFirst();

        BufferedImage result = decode(copy);
        assertThat(result.getRGB(10, 32) >>> 24).isZero();
        assertThat(result.getRGB(118, 32) >>> 24).isEqualTo(255);
    }

    @Test
    void aStoredWebpAtItsOwnSizeIsKeptByteForByte() throws IOException {
        byte[] webp = SizedPictures.make(TestImages.png(200, 100), "image/png", List.of(200), QUALITY).getFirst()
                .bytes();

        List<SizedPictures.Copy> copies = SizedPictures.make(webp, SizedPictures.WEBP, List.of(128, 256), QUALITY);

        assertThat(size(copies.get(0))).isEqualTo("128x64");
        assertThat(copies.get(1).bytes()).isSameAs(webp);
    }

    @Test
    void aPictureThatCannotBeDecodedHereIsStoredAsItIsAtEveryWidth() {
        byte[] picture = TestImages.webpLossless(64, 64);

        List<SizedPictures.Copy> copies = SizedPictures.make(picture, SizedPictures.WEBP, List.of(128, 256), QUALITY);

        assertThat(copies).extracting(SizedPictures.Copy::width).containsExactly(128, 256);
        assertThat(copies).allSatisfy(copy -> assertThat(copy.bytes()).isSameAs(picture));
    }

    private static String size(SizedPictures.Copy copy) throws IOException {
        BufferedImage image = decode(copy);
        return image.getWidth() + "x" + image.getHeight();
    }

    private static BufferedImage decode(SizedPictures.Copy copy) throws IOException {
        BufferedImage image = ImageIO.read(new ByteArrayInputStream(copy.bytes()));
        assertThat(image).as("a readable %s", copy.contentType()).isNotNull();
        return image;
    }

    private static byte[] encode(BufferedImage image, String format) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, format, out);
        return out.toByteArray();
    }
}
