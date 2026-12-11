package com.wikiaov.media.internal.cut.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.data.Offset.offset;

import com.wikiaov.media.TestImages;
import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaException;
import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaReason;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class PictureCutTest {

    private static final Color LEFT = new Color(200, 30, 30);
    private static final Color RIGHT = new Color(30, 200, 30);

    @Test
    void theResultShowsOnlyTheFramedPartAtTheAskedSize() throws IOException {
        byte[] source = twoHalves(400, 200, "png");

        BufferedImage result = read(PictureCut.cut(new ByteArrayInputStream(source),
                new PictureCut.Frame(220, 20, 100, 160), 50, 80, PictureCut.Finish.NONE));

        assertThat(result.getWidth()).isEqualTo(50);
        assertThat(result.getHeight()).isEqualTo(80);
        assertClose(new Color(result.getRGB(0, 0)), RIGHT, 2);
        assertClose(new Color(result.getRGB(49, 79)), RIGHT, 2);
    }

    @Test
    void aFrameFarLargerThanTheResultIsStillAveragedAcrossItsWidth() throws IOException {
        byte[] source = twoHalves(1600, 800, "jpg");

        BufferedImage result = read(PictureCut.cut(new ByteArrayInputStream(source),
                new PictureCut.Frame(0, 0, 1600, 800), 40, 20, PictureCut.Finish.NONE));

        assertClose(new Color(result.getRGB(5, 10)), LEFT, 12);
        assertClose(new Color(result.getRGB(34, 10)), RIGHT, 12);
    }

    @Test
    void thePortraitFadeDarkensOnlyTheLowerPart() throws IOException {
        byte[] source = solid(278, 436, Color.WHITE);

        BufferedImage result = read(PictureCut.cut(new ByteArrayInputStream(source),
                new PictureCut.Frame(0, 0, 278, 436), 278, 436, PictureCut.Finish.PORTRAIT_FADE));

        assertClose(new Color(result.getRGB(139, 200)), Color.WHITE, 1);
        Color bottom = new Color(result.getRGB(139, 430));
        assertClose(bottom, new Color(50, 51, 94), 3);
        assertThat(new Color(result.getRGB(139, 330)).getRed()).isBetween(120, 160);
    }

    @Test
    void theFadeGrowsSteadilyFromItsStartToItsEnd() {
        assertThat(PictureCut.fadeShare(0.5)).isZero();
        assertThat(PictureCut.fadeShare(0.7)).isBetween(0.25, 0.36);
        assertThat(PictureCut.fadeShare(0.99)).isEqualTo(0.97);
        for (double fraction = 0.55; fraction < 1; fraction += 0.01) {
            assertThat(PictureCut.fadeShare(fraction + 0.01)).isGreaterThanOrEqualTo(PictureCut.fadeShare(fraction));
        }
    }

    @Test
    void aFrameOfAnotherShapeThanTheResultIsRefused() {
        assertThat(new PictureCut.Frame(0, 0, 278, 436).hasShapeOf(278, 436)).isTrue();
        assertThat(new PictureCut.Frame(0, 0, 281, 436).hasShapeOf(278, 436)).isTrue();
        assertThat(new PictureCut.Frame(0, 0, 300, 436).hasShapeOf(278, 436)).isFalse();
    }

    @Test
    void aFrameMustLieInsideThePicture() {
        assertThat(new PictureCut.Frame(10, 10, 100, 100).fitsIn(110, 110)).isTrue();
        assertThat(new PictureCut.Frame(11, 10, 100, 100).fitsIn(110, 110)).isFalse();
        assertThat(new PictureCut.Frame(-1, 0, 100, 100).fitsIn(110, 110)).isFalse();
        assertThat(new PictureCut.Frame(0, 0, 8, 8).fitsIn(110, 110)).isFalse();
    }

    @Test
    void aWebpPictureCannotBeCutOnTheServer() {
        byte[] source = TestImages.webpLossless(64, 64);

        assertThatThrownBy(() -> PictureCut.cut(new ByteArrayInputStream(source), new PictureCut.Frame(0, 0, 32, 32),
                32, 32, PictureCut.Finish.NONE))
                .isInstanceOfSatisfying(InvalidMediaException.class,
                        ex -> assertThat(ex.reason()).isEqualTo(InvalidMediaReason.UNSUPPORTED_FORMAT));
    }

    private static byte[] twoHalves(int width, int height, String format) throws IOException {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(LEFT);
        graphics.fillRect(0, 0, width / 2, height);
        graphics.setColor(RIGHT);
        graphics.fillRect(width / 2, 0, width - width / 2, height);
        graphics.dispose();
        return write(image, format);
    }

    private static byte[] solid(int width, int height, Color colour) throws IOException {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(colour);
        graphics.fillRect(0, 0, width, height);
        graphics.dispose();
        return write(image, "png");
    }

    private static byte[] write(BufferedImage image, String format) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, format, out);
        return out.toByteArray();
    }

    private static BufferedImage read(byte[] png) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(png));
    }

    private static void assertClose(Color actual, Color expected, int tolerance) {
        assertThat(actual.getRed()).isCloseTo(expected.getRed(), offset(tolerance));
        assertThat(actual.getGreen()).isCloseTo(expected.getGreen(), offset(tolerance));
        assertThat(actual.getBlue()).isCloseTo(expected.getBlue(), offset(tolerance));
    }
}
