package com.wikiaov.terminology.internal.slug.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.terminology.internal.application.ReferenceErrorCode;
import com.wikiaov.terminology.internal.settings.persistence.ReferenceConfigurationRepository;
import com.wikiaov.terminology.internal.settings.persistence.entity.ReferenceConfiguration;
import com.wikiaov.terminology.internal.slug.persistence.TermSlugRepository;
import com.wikiaov.terminology.internal.slug.persistence.entity.TermSlug;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.support.TransactionOperations;

/** The fill and the change rules of the glossary term slugs, keyed by reference key. */
class TermSlugsTest {
    private static final Instant NOW = Instant.parse("2026-11-28T12:00:00Z");

    private final TermSlugRepository slugs = mock(TermSlugRepository.class);
    private final ReferenceConfigurationRepository configurations = mock(ReferenceConfigurationRepository.class);
    private final AuditLog audit = mock(AuditLog.class);
    private final TermSlugs service = new TermSlugs(slugs, configurations, mock(CurrentActor.class), audit,
            Clock.fixed(NOW, ZoneOffset.UTC), TransactionOperations.withoutTransaction());

    private final List<String> glossary = new ArrayList<>();
    private final List<String> keys = new ArrayList<>();
    private final List<TermSlugRepository.Name> names = new ArrayList<>();
    private final Map<String, String> inserted = new HashMap<>();

    @BeforeEach
    void wire() {
        when(slugs.glossaryKeys(TermSlugs.TERM_KIND)).thenAnswer(call -> List.copyOf(glossary));
        when(slugs.referenceKeys(TermSlugs.TERM_KIND)).thenAnswer(call -> List.copyOf(keys));
        when(slugs.names(eq(TermSlugs.TERM_KIND), anyCollection())).thenAnswer(call -> List.copyOf(names));
        when(slugs.findAll()).thenReturn(List.of());
        when(slugs.insertIfFree(any(), anyString(), anyString(), anyString(), any(), anyString(), anyString()))
                .thenAnswer(call -> {
                    inserted.put(call.getArgument(1) + " " + call.getArgument(2), call.getArgument(3));
                    return 1;
                });
        when(configurations.lockById(ReferenceConfiguration.ID)).thenReturn(Optional.of(new ReferenceConfiguration()));
    }

    @Test
    void aGlossaryTermTakesItsReferenceKeyInVietnameseAndItsFoldedEnglishName() {
        term("hoi-chieu", true, "Hồi chiêu", "Cooldown");

        assertThat(service.ensureMissing(List.of("hoi-chieu"))).isEqualTo(2);

        assertThat(inserted).containsEntry("hoi-chieu vi-VN", "hoi-chieu").containsEntry("hoi-chieu en-US",
                "cooldown");
        var entry = ArgumentCaptor.forClass(AuditEntry.class);
        verify(audit).record(entry.capture());
        assertThat(entry.getValue().action()).isEqualTo("REFERENCE_SLUGS_FILLED");
        assertThat(entry.getValue().aggregateType()).isEqualTo(CatalogAggregates.PUBLIC_SLUG);
    }

    @Test
    void aReferenceKeyThatBreaksTheSlugRulesGivesWayToTheFoldedVietnameseNameAndACopiedNameGivesNoEnglishSlug() {
        term("Mana_Regen", true, "Hồi năng lượng", "Hồi năng lượng");

        service.ensureMissingForAll();

        assertThat(inserted).containsExactlyEntriesOf(Map.of("Mana_Regen vi-VN", "hoi-nang-luong"));
    }

    @Test
    void aTermTheGlossaryLeavesOutGetsNoSlug() {
        term("caesar", false, "Caesar", "Dark Slayer");

        assertThat(service.ensureMissing(List.of("caesar"))).isZero();

        assertThat(inserted).isEmpty();
    }

    @Test
    void aNameThatFoldsIntoAnotherTermsReferenceKeyGetsTheNextFreeNumber() {
        term("lam-cham", false, "Làm chậm", "Slow");
        term("Slow2", true, "Làm chậm", "Slowed");

        service.ensureMissingForAll();

        assertThat(inserted).containsEntry("Slow2 vi-VN", "lam-cham-2").containsEntry("Slow2 en-US", "slowed");
    }

    @Test
    void aChangeOutsideTheWikiLocalesOrForAnUnknownOrUnlistedTermIsRefused() {
        term("caesar", false, "Caesar", "Dark Slayer");

        assertThat(code(() -> service.change("caesar", "th-TH", new SetSlugCommand("caesar"))))
                .isEqualTo(ReferenceErrorCode.REFERENCE_INVALID_LOCALE);
        assertThat(code(() -> service.change("caesar", "vi-VN", new SetSlugCommand("Caesar"))))
                .isEqualTo(ReferenceErrorCode.REFERENCE_SLUG_INVALID);
        assertThat(code(() -> service.change("unknown", "vi-VN", new SetSlugCommand("unknown"))))
                .isEqualTo(ReferenceErrorCode.REFERENCE_TERM_NOT_FOUND);
        assertThat(code(() -> service.change("caesar", "vi-VN", new SetSlugCommand("ta-than"))))
                .isEqualTo(ReferenceErrorCode.REFERENCE_INVALID_SETTINGS);
        verify(slugs, never()).save(any());
    }

    @Test
    void aSlugAnotherTermIsReachedByIsRefusedWithItsReferenceKey() {
        term("hoi-chieu", true, "Hồi chiêu", "Cooldown");
        term("noi-tai", true, "Nội tại", "Passive");

        assertThatThrownBy(() -> service.change("hoi-chieu", "en-US", new SetSlugCommand("noi-tai")))
                .isInstanceOfSatisfying(ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ReferenceErrorCode.REFERENCE_SLUG_TAKEN);
                    assertThat(error.getContext()).containsEntry("takenBy", "noi-tai");
                });
    }

    @Test
    void aNewKeyAnotherTermHoldsAsASlugIsRefusedButAnExistingTermAndATermWithItsOwnSlugPass() {
        term("noi-tai", true, "Nội tại", "Passive");
        term("lam-cham", false, "Làm chậm", "Slow");
        when(slugs.findBySlug("lam-cham"))
                .thenReturn(List.of(TermSlug.current("noi-tai", "en-US", "lam-cham", "test", "editor", NOW)));
        when(slugs.findBySlug("passive"))
                .thenReturn(List.of(TermSlug.current("noi-tai", "en-US", "passive", "test", "editor", NOW)));
        when(slugs.findBySlug("tam-xa"))
                .thenReturn(List.of(TermSlug.current("tam-xa", "vi-VN", "tam-xa", "test", "editor", NOW)));

        service.requireNewKeysFree(List.of("noi-tai", "lam-cham", "tam-xa", "hoi-chieu"));

        assertThatThrownBy(() -> service.requireNewKeysFree(List.of("passive")))
                .isInstanceOfSatisfying(ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ReferenceErrorCode.REFERENCE_INVALID_SETTINGS);
                    assertThat(error.getContext()).containsEntry("referenceKey", "passive").containsEntry("takenBy",
                            "noi-tai");
                });
    }

    private void term(String key, boolean listed, String vietnamese, @Nullable String english) {
        keys.add(key);
        if (listed) {
            glossary.add(key);
        }
        names.add(new Name(key, "vi-VN", vietnamese));
        if (english != null) {
            names.add(new Name(key, "en-US", english));
        }
    }

    private static Object code(Runnable call) {
        try {
            call.run();
        } catch (ApiException error) {
            return error.getErrorCode();
        }
        throw new AssertionError("The change was accepted.");
    }

    private record Name(
            String getReferenceKey,
            String getLocale,
            String getName
    ) implements TermSlugRepository.Name {
    }
}
