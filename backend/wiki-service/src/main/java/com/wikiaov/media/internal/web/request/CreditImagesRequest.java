package com.wikiaov.media.internal.web.request;

import com.wikiaov.media.internal.provenance.application.CreditMediaAssets;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** One credit for many images, each named with the version the editor saw. */
public record CreditImagesRequest(
        @NotEmpty @Size(max = 200) List<@NotNull @Valid Image> images,
        @NotNull @Valid SourceRequest source
) {

    public record Image(
            @NotNull UUID assetId,
            @NotNull UUID versionId
    ) {
    }

    public List<CreditMediaAssets.Image> toImages() {
        return images.stream().map(image -> new CreditMediaAssets.Image(image.assetId(), image.versionId())).toList();
    }
}
