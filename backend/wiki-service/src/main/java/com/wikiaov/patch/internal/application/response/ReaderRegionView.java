package com.wikiaov.patch.internal.application.response;

import org.jspecify.annotations.Nullable;

/** The region a reader's network address belongs to; no code when it is not one of those the service can tell. */
public record ReaderRegionView(
        @Nullable String code
) {
}
