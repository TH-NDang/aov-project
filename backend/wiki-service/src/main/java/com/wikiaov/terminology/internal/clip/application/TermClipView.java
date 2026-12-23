package com.wikiaov.terminology.internal.clip.application;

import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.terminology.internal.clip.domain.ClipCaption;
import java.math.BigDecimal;
import java.util.List;

/**
 * The clip of one glossary term.
 *
 * @param referenceKey the term's reference key
 * @param still        the picture shown until the clip plays: a frame of it with the result in view
 * @param speed        how fast the clip runs against the game: 1 as played, 4 for four times faster
 */
public record TermClipView(
        String referenceKey,
        MediaAssetReference video,
        MediaAssetReference still,
        BigDecimal speed,
        List<ClipCaption> captions,
        long version
) {

    /** The clips of the glossary, in the order of their terms. */
    public record Glossary(
            List<TermClipView> items
    ) {
    }
}
