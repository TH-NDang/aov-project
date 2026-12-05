package com.wikiaov.community.tournament.internal.teamcolors.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.BrandLogo;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.Predicate;
import org.jspecify.annotations.Nullable;

/**
 * The colours of a team's logo and the plate it suggests: the logo's main colour as the ground, and how the logo is
 * best drawn on it. Readers draw the logo in one ink, white or black by the colour's lightness, as {@link #inkIsBlack}
 * decides, so a logo of that colour does not sink into its own plate.
 */
public final class LogoPalette {
    /** Light neutral ground for a logo with no colour of its own that is mostly dark. */
    public static final String LIGHT_NEUTRAL = "#f2f0eb";
    /** Dark neutral ground for a logo with no colour of its own that is mostly light. */
    public static final String DARK_NEUTRAL = "#202330";
    /** Above this relative luminance a plate takes black ink; Stream and Admin use the same threshold. */
    public static final double BLACK_INK_ABOVE = 0.36;

    private static final int SAMPLE = 128;
    private static final double OPAQUE = 0.6;
    private static final int HUE_BINS = 24;
    private static final double MIN_CLUSTER = 0.04;
    private static final double MIN_COLOURED = 0.10;
    private static final int MAX_SWATCHES = 4;
    /** How much of its outline a logo fills to be a backdrop that can be cut out of the plate. */
    private static final double CUTOUT_FILL = 0.72;
    /** How much of its outline a logo fills to be a badge, whose silhouette in one ink says nothing. */
    private static final double BADGE_FILL = 0.6;

    private LogoPalette() {
    }

    /** A colour found in the logo, with the share of the logo's opaque pixels it covers. */
    public record Swatch(
            String color,
            double share
    ) {
    }

    public record Suggestion(
            String color,
            BrandLogo logo
    ) {
    }

    public record Reading(
            List<Swatch> swatches,
            @Nullable Suggestion suggestion
    ) {
        public Reading {
            swatches = List.copyOf(swatches);
        }

        public static Reading none() {
            return new Reading(List.of(), null);
        }
    }

    /**
     * Reads the logo drawn for a light background and the one drawn for a dark background; either may be missing. The
     * colours come from both, and the way of drawing from the version the plate's lightness shows.
     */
    public static Reading read(@Nullable BufferedImage light, @Nullable BufferedImage dark) {
        var lightPixels = light == null ? null : Pixels.of(light);
        var darkPixels = dark == null ? null : Pixels.of(dark);
        var all = new ArrayList<float[]>();
        if (lightPixels != null) {
            all.addAll(lightPixels.opaque());
        }
        if (darkPixels != null) {
            all.addAll(darkPixels.opaque());
        }
        if (all.isEmpty()) {
            return Reading.none();
        }

        var clusters = clusters(all);
        double coloured = all.stream().filter(LogoPalette::chromatic).count() / (double) all.size();
        var darkGreys = all.stream().filter(pixel -> !chromatic(pixel) && max(pixel) < 0.45).toList();
        var lightGreys = all.stream().filter(pixel -> !chromatic(pixel) && min(pixel) > 0.7).toList();

        var swatches = new ArrayList<Swatch>();
        clusters.stream().limit(MAX_SWATCHES)
                .forEach(cluster -> swatches.add(new Swatch(hex(vivid(cluster.color())), round(cluster.share()))));
        for (var greys : List.of(darkGreys, lightGreys)) {
            if (greys.size() / (double) all.size() >= MIN_COLOURED) {
                swatches.add(new Swatch(hex(median(greys)), round(greys.size() / (double) all.size())));
            }
        }

        if (coloured < MIN_COLOURED || clusters.isEmpty()) {
            var ground = darkGreys.size() >= lightGreys.size() ? LIGHT_NEUTRAL : DARK_NEUTRAL;
            // A logo without colour already stands apart from a neutral ground of the other lightness.
            return new Reading(swatches, new Suggestion(ground, BrandLogo.ORIGINAL));
        }
        var main = clusters.getFirst().color();
        var plate = vivid(main);
        var drawn = inkIsBlack(plate)
                ? (lightPixels != null ? lightPixels : darkPixels)
                : (darkPixels != null ? darkPixels : lightPixels);
        return new Reading(swatches, new Suggestion(hex(plate), style(drawn, main, plate)));
    }

    /**
     * Cut the plate's colour out when that colour is the logo's own filled backdrop, such as a square badge, and
     * something of the other lightness is drawn on it. A filled badge whose drawing is mostly in other colours, such as
     * a dark mascot inside a coloured rim, keeps its own colours: one ink would turn it into a blot. Otherwise the whole
     * logo is drawn in one ink.
     */
    static BrandLogo style(Pixels drawn, float[] main, float[] plate) {
        var opaque = drawn.opaque();
        if (opaque.isEmpty()) {
            return BrandLogo.SOLID;
        }
        var ink = inkIsBlack(plate) ? new float[] {0.07f, 0.07f, 0.07f} : new float[] {1, 1, 1};
        var toInk = minus(ink, plate);
        double length = dot(toInk, toInk);
        Predicate<float[]> towardInk = pixel -> dot(minus(pixel, plate), toInk) / length >= 0.5;
        Predicate<float[]> nearMain = pixel -> distance(pixel, main) < 0.25;
        long kept = opaque.stream().filter(towardInk).count();
        long near = opaque.stream().filter(nearMain).count();
        long other = opaque.stream().filter(towardInk.or(nearMain).negate()).count();
        double size = opaque.size();
        if (drawn.fill() >= CUTOUT_FILL && near / size >= 0.4 && kept / size >= 0.08) {
            return BrandLogo.CUTOUT;
        }
        return drawn.fill() >= BADGE_FILL && other / size >= 0.5 ? BrandLogo.ORIGINAL : BrandLogo.SOLID;
    }

    /** Whether a plate of this colour takes black ink rather than white. */
    public static boolean inkIsBlack(float[] rgb) {
        return luminance(rgb) > BLACK_INK_ABOVE;
    }

    record Cluster(
            double share,
            float[] color
    ) {
    }

    /** Colours by hue, the most common first; each is the median of its more saturated half. */
    static List<Cluster> clusters(List<float[]> pixels) {
        int[] counts = new int[HUE_BINS];
        int[] bins = new int[pixels.size()];
        for (int index = 0; index < pixels.size(); index++) {
            var pixel = pixels.get(index);
            bins[index] = chromatic(pixel) ? hueBin(pixel) : -1;
            if (bins[index] >= 0) {
                counts[bins[index]]++;
            }
        }

        var order = new ArrayList<Integer>();
        for (int bin = 0; bin < HUE_BINS; bin++) {
            order.add(bin);
        }
        order.sort((first, second) -> counts[second] - counts[first]);

        var clusters = new ArrayList<Cluster>();
        Set<Integer> used = new HashSet<>();
        for (int peak : order) {
            if (counts[peak] == 0 || used.contains(peak)) {
                continue;
            }
            var group = new HashSet<Integer>();
            for (int bin : new int[] {peak, (peak + HUE_BINS - 1) % HUE_BINS, (peak + 1) % HUE_BINS}) {
                if (used.add(bin)) {
                    group.add(bin);
                }
            }
            var members = new ArrayList<float[]>();
            for (int index = 0; index < pixels.size(); index++) {
                if (group.contains(bins[index])) {
                    members.add(pixels.get(index));
                }
            }
            double share = members.size() / (double) pixels.size();
            if (share >= MIN_CLUSTER) {
                clusters.add(new Cluster(share, median(saturatedHalf(members))));
            }
        }
        return clusters;
    }

    private static List<float[]> saturatedHalf(List<float[]> members) {
        float[] chromas = new float[members.size()];
        for (int index = 0; index < members.size(); index++) {
            chromas[index] = chroma(members.get(index));
        }
        float[] sorted = chromas.clone();
        Arrays.sort(sorted);
        float middle = medianOf(sorted);
        var half = new ArrayList<float[]>();
        for (int index = 0; index < members.size(); index++) {
            if (chromas[index] >= middle) {
                half.add(members.get(index));
            }
        }
        return half;
    }

    private static float[] median(List<float[]> members) {
        var result = new float[3];
        for (int channel = 0; channel < 3; channel++) {
            float[] values = new float[members.size()];
            for (int index = 0; index < members.size(); index++) {
                values[index] = members.get(index)[channel];
            }
            Arrays.sort(values);
            result[channel] = medianOf(values);
        }
        return result;
    }

    private static float medianOf(float[] sorted) {
        int middle = sorted.length / 2;
        return sorted.length % 2 == 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }

    /** The same hue with its lightness kept between 36% and 62%, so a plate reads as a colour, not as black or white. */
    static float[] vivid(float[] rgb) {
        float max = max(rgb);
        float min = min(rgb);
        float lightness = (max + min) / 2;
        float clamped = Math.clamp(lightness, 0.36f, 0.62f);
        if (clamped == lightness || max == min) {
            return rgb;
        }
        float saturation = lightness > 0.5f ? (max - min) / (2 - max - min) : (max - min) / (max + min);
        float hue = hue(rgb);
        float chroma = (1 - Math.abs(2 * clamped - 1)) * saturation;
        float second = chroma * (1 - Math.abs((hue * 6) % 2 - 1));
        float offset = clamped - chroma / 2;
        float[] base = switch ((int) Math.floor(hue * 6) % 6) {
            case 0 -> new float[] {chroma, second, 0};
            case 1 -> new float[] {second, chroma, 0};
            case 2 -> new float[] {0, chroma, second};
            case 3 -> new float[] {0, second, chroma};
            case 4 -> new float[] {second, 0, chroma};
            default -> new float[] {chroma, 0, second};
        };
        return new float[] {base[0] + offset, base[1] + offset, base[2] + offset};
    }

    static boolean chromatic(float[] rgb) {
        return chroma(rgb) >= 0.22f && max(rgb) >= 0.25f;
    }

    private static int hueBin(float[] rgb) {
        return Math.min(HUE_BINS - 1, (int) (hue(rgb) * HUE_BINS));
    }

    /** Hue as a fraction of the colour wheel, 0 to 1. */
    private static float hue(float[] rgb) {
        float max = max(rgb);
        float delta = max - min(rgb);
        if (delta == 0) {
            return 0;
        }
        float hue;
        if (max == rgb[0]) {
            hue = ((rgb[1] - rgb[2]) / delta) % 6;
        } else if (max == rgb[1]) {
            hue = (rgb[2] - rgb[0]) / delta + 2;
        } else {
            hue = (rgb[0] - rgb[1]) / delta + 4;
        }
        hue /= 6;
        return hue < 0 ? hue + 1 : hue;
    }

    /** WCAG relative luminance of an sRGB colour. */
    static double luminance(float[] rgb) {
        return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
    }

    private static double linear(float channel) {
        return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    }

    private static float chroma(float[] rgb) {
        return max(rgb) - min(rgb);
    }

    private static float max(float[] rgb) {
        return Math.max(rgb[0], Math.max(rgb[1], rgb[2]));
    }

    private static float min(float[] rgb) {
        return Math.min(rgb[0], Math.min(rgb[1], rgb[2]));
    }

    private static float[] minus(float[] first, float[] second) {
        return new float[] {first[0] - second[0], first[1] - second[1], first[2] - second[2]};
    }

    private static double dot(float[] first, float[] second) {
        return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
    }

    private static double distance(float[] first, float[] second) {
        var difference = minus(first, second);
        return Math.sqrt(dot(difference, difference));
    }

    private static double round(double share) {
        return Math.round(share * 100) / 100.0;
    }

    public static String hex(float[] rgb) {
        return String.format(Locale.ROOT, "#%02x%02x%02x", channel(rgb[0]), channel(rgb[1]), channel(rgb[2]));
    }

    private static int channel(float value) {
        return Math.round(Math.clamp(value, 0, 1) * 255);
    }

    /** A logo scaled down to at most 128 pixels a side: its opaque colours, and how much of its outline they fill. */
    record Pixels(
            List<float[]> opaque,
            double fill
    ) {
        static Pixels of(BufferedImage image) {
            var small = scaled(image);
            var opaque = new ArrayList<float[]>();
            int left = small.getWidth();
            int top = small.getHeight();
            int right = -1;
            int bottom = -1;
            for (int y = 0; y < small.getHeight(); y++) {
                for (int x = 0; x < small.getWidth(); x++) {
                    int argb = small.getRGB(x, y);
                    if ((argb >>> 24) / 255.0 < OPAQUE) {
                        continue;
                    }
                    opaque.add(new float[] {((argb >> 16) & 0xFF) / 255f, ((argb >> 8) & 0xFF) / 255f,
                            (argb & 0xFF) / 255f});
                    left = Math.min(left, x);
                    right = Math.max(right, x);
                    top = Math.min(top, y);
                    bottom = Math.max(bottom, y);
                }
            }
            double box = right < 0 ? 0 : (right - left + 1.0) * (bottom - top + 1.0);
            return new Pixels(opaque, box == 0 ? 0 : opaque.size() / box);
        }

        private static BufferedImage scaled(BufferedImage image) {
            double scale = Math.min(1, SAMPLE / (double) Math.max(image.getWidth(), image.getHeight()));
            int width = Math.max(1, (int) Math.round(image.getWidth() * scale));
            int height = Math.max(1, (int) Math.round(image.getHeight() * scale));
            var small = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
            var graphics = small.createGraphics();
            try {
                graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                        RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
                graphics.drawImage(image, 0, 0, width, height, null);
            } finally {
                graphics.dispose();
            }
            return small;
        }
    }
}
