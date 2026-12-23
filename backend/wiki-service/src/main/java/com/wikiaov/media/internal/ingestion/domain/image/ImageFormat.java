package com.wikiaov.media.internal.ingestion.domain.image;

import java.util.Locale;
import java.util.Optional;

/** File formats accepted for media versions: pictures, and MP4 for the types that may be a video. */
public enum ImageFormat {
    PNG("image/png", "png"),
    JPEG("image/jpeg", "jpg"),
    WEBP("image/webp", "webp"),
    MP4("video/mp4", "mp4");

    private final String mimeType;
    private final String extension;

    ImageFormat(String mimeType, String extension) {
        this.mimeType = mimeType;
        this.extension = extension;
    }

    public String mimeType() {
        return mimeType;
    }

    public boolean isVideo() {
        return this == MP4;
    }

    /** File extension used in object keys and public URLs, without the dot. */
    public String extension() {
        return extension;
    }

    public static Optional<ImageFormat> fromMimeType(String mimeType) {
        String normalized = mimeType.trim().toLowerCase(Locale.ROOT);
        for (ImageFormat format : values()) {
            if (format.mimeType.equals(normalized)) {
                return Optional.of(format);
            }
        }
        return Optional.empty();
    }
}
