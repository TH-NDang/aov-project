package com.wikiaov.media.internal.storage.application.port;

import java.io.InputStream;
import java.time.Duration;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * Port for storing media bytes. The only implementation talks to any S3-compatible service (ADR-006).
 *
 * <p>Object keys are immutable: a key that already holds a READY media version is never overwritten.
 * Calls may block on the network, so they must not run inside a long database transaction.
 * Failures are reported as {@link com.wikiaov.platform.ApiException} with a
 * {@link com.wikiaov.media.internal.application.MediaErrorCode}.
 */
public interface ObjectStorage {

    /** Uploads {@code contentLength} bytes from {@code content} to {@code key}. */
    default void put(String key, InputStream content, long contentLength, String contentType) {
        put(key, content, contentLength, contentType, null);
    }

    /** Uploads {@code contentLength} bytes to {@code key} with the given {@code cacheControl} (may be {@code null}). */
    void put(String key, InputStream content, long contentLength, String contentType, @Nullable String cacheControl);

    /** Returns object metadata, or empty if no object exists at {@code key}. */
    Optional<StoredObject> stat(String key);

    /**
     * Opens the object for reading. The caller must close the stream. Failures while reading the stream are
     * reported as {@link java.io.IOException}.
     *
     * @throws com.wikiaov.platform.ApiException with {@code MEDIA_OBJECT_NOT_FOUND} if the key does not exist
     */
    InputStream open(String key);

    /**
     * Copies an object inside the configured storage, e.g. from {@code incoming/} to {@code assets/}, replacing its metadata
     * with the verified {@code contentType} and the given {@code cacheControl} (may be {@code null}).
     */
    void copy(String sourceKey, String targetKey, String contentType, @Nullable String cacheControl);

    /** Deletes the object. Deleting a missing key is not an error. */
    void delete(String key);

    /** Creates a URL that lets a client upload one object directly, without going through the backend. */
    default PresignedRequest presignPut(String key, String contentType, Duration validity) {
        return presignPut(key, contentType, -1, validity);
    }

    /**
     * Creates a URL that lets a client upload one object of {@code contentLength} bytes directly. Where the storage
     * supports it, the length is part of the signature and a body of another size is refused; a negative length
     * leaves the size unsigned. The returned headers never include {@code Content-Length}: HTTP clients set it.
     */
    PresignedRequest presignPut(String key, String contentType, long contentLength, Duration validity);

    /** Creates a temporary download URL for a private object. */
    default PresignedRequest presignGet(String key, Duration validity) {
        return presignGet(key, validity, null);
    }

    /**
     * Creates a temporary download URL for a private object. A {@code downloadName} makes browsers save the object
     * under that file name instead of showing it.
     */
    PresignedRequest presignGet(String key, Duration validity, @Nullable String downloadName);
}
