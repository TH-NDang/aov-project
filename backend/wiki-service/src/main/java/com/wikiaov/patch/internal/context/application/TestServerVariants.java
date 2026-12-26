package com.wikiaov.patch.internal.context.application;

import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.internal.authoring.persistence.GamePatchRepository;
import com.wikiaov.patch.internal.authoring.persistence.PatchVariantRepository;
import com.wikiaov.patch.internal.authoring.persistence.entity.GamePatch;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.domain.PatchStatus;
import com.wikiaov.patch.internal.ruleset.application.Regions;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Component;

/** Which patches a market can read on the game's test server before they come out (ADR-052). */
@Component
public class TestServerVariants {
    private final PatchVariantRepository variants;
    private final GamePatchRepository patches;
    private final Regions regions;

    public TestServerVariants(PatchVariantRepository variants, GamePatchRepository patches, Regions regions) {
        this.variants = variants;
        this.patches = patches;
        this.regions = regions;
    }

    /**
     * Patches of the market's ruleset that come after the one in force and have a test server day that has come in the
     * market's calendar, newest first. A build no open market has got comes after every patch that is out, so an
     * official patch recorded after it does not take it off the list (ADR-091); one the market already reached is in
     * force or older, so the order leaves it out.
     *
     * @param current the patch in force in the market at {@code now}
     */
    public List<TestServerVariant> ahead(GameplayContext current, Instant now) {
        var zone = ZoneId.of(regions.select(current.regionCode()).timeZone());
        LocalDate today = LocalDate.ofInstant(now, zone);

        return variants.findByTestOpenedOnIsNotNull().stream()
                .filter(variant -> variant.getRulesetId().equals(current.rulesetId())
                        && variant.readingOrdinal(now) > current.rulesetOrdinal()
                        && !variant.getTestOpenedOn().isAfter(today))
                .sorted(Comparator.<PatchVariant>comparingLong(variant -> variant.readingOrdinal(now)).reversed())
                .flatMap(variant -> patches.findById(variant.getPatchId())
                        .filter(patch -> patch.getStatus() != PatchStatus.ARCHIVED)
                        .map(patch -> new TestServerVariant(patch, variant)).stream())
                .toList();
    }

    /** A variant on the test server with the patch it belongs to. */
    public record TestServerVariant(
            GamePatch patch,
            PatchVariant variant
    ) {
    }
}
