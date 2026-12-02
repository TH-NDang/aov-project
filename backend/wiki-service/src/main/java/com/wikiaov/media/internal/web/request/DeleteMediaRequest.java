package com.wikiaov.media.internal.web.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/**
 * @param includeHistory {@code true} also deletes an image that only older published revisions still keep; those
 *                       revisions then show nothing in its place. Current and draft references always block.
 */
public record DeleteMediaRequest(
        @NotNull @PositiveOrZero Long expectedVersion,
        @NotBlank @Size(max = 2000) String reason,
        Boolean includeHistory
) {
    public boolean deletesHistory() {
        return Boolean.TRUE.equals(includeHistory);
    }
}
