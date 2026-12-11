package com.wikiaov.media.internal.web.request;

import com.wikiaov.media.internal.cut.application.CutMediaPicture;
import com.wikiaov.media.internal.cut.domain.PictureCut;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A frame of one picture to cut into a new version of another, or the same, picture. */
public record CutPictureRequest(
        @NotNull Long expectedVersion,
        @NotNull UUID fromAssetId,
        @NotNull UUID fromVersionId,
        @NotNull @Valid FrameRequest frame,
        @NotNull @Min(PictureCut.MIN_SIDE) @Max(PictureCut.MAX_SIDE) Integer width,
        @NotNull @Min(PictureCut.MIN_SIDE) @Max(PictureCut.MAX_SIDE) Integer height,
        PictureCut.@Nullable Finish finish,
        @Nullable @Valid SourceRequest source
) {

    /** The frame in pixels of the picture to cut from, from its top left. */
    public record FrameRequest(
            @NotNull @Min(0) Integer left,
            @NotNull @Min(0) Integer top,
            @NotNull @Min(PictureCut.MIN_SIDE) Integer width,
            @NotNull @Min(PictureCut.MIN_SIDE) Integer height
    ) {
    }

    public CutMediaPicture.Command toCommand(UUID assetId) {
        return new CutMediaPicture.Command(assetId, expectedVersion, fromAssetId, fromVersionId,
                new PictureCut.Frame(frame.left(), frame.top(), frame.width(), frame.height()), width, height,
                finish == null ? PictureCut.Finish.NONE : finish, SourceRequest.toInput(source));
    }
}
