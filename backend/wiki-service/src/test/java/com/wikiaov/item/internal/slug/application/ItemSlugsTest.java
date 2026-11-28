package com.wikiaov.item.internal.slug.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.item.internal.application.ItemErrorCode;
import com.wikiaov.item.internal.catalog.persistence.ItemIdentityRepository;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemIdentity;
import com.wikiaov.item.internal.slug.persistence.ItemSlugRepository;
import com.wikiaov.item.internal.slug.persistence.entity.ItemSlug;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.terminology.CatalogNameOverlays;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * The fill and the change rules of the armory slugs, checked on the item copy; arcana, spells and enchantments follow
 * the same rules with their own tables.
 */
class ItemSlugsTest {
    private static final Instant NOW = Instant.parse("2026-11-28T12:00:00Z");

    private final ItemSlugRepository slugs = mock(ItemSlugRepository.class);
    private final ItemIdentityRepository identities = mock(ItemIdentityRepository.class);
    private final CatalogNameOverlays overlays = mock(CatalogNameOverlays.class);
    private final AuditLog audit = mock(AuditLog.class);
    private final ItemSlugs service = new ItemSlugs(slugs, identities, overlays, mock(CurrentActor.class), audit,
            Clock.fixed(NOW, ZoneOffset.UTC));

    private final List<ItemIdentity> items = new ArrayList<>();
    private final List<ItemSlug> stored = new ArrayList<>();
    private final List<ItemSlugRepository.Name> names = new ArrayList<>();
    private final Map<UUID, String> englishOverlay = new HashMap<>();
    private final Map<String, String> inserted = new HashMap<>();

    @BeforeEach
    void wire() {
        when(slugs.ownersWith(eq(RevisionState.PUBLISHED), anyCollection())).thenAnswer(call -> {
            Collection<UUID> wanted = call.getArgument(1);
            return items.stream().map(ItemIdentity::getId).filter(wanted::contains).toList();
        });
        when(slugs.ownersWith(RevisionState.PUBLISHED))
                .thenAnswer(call -> items.stream().map(ItemIdentity::getId).toList());
        when(slugs.findAll()).thenAnswer(call -> List.copyOf(stored));
        when(slugs.codes()).thenAnswer(call -> items.stream()
                .map(item -> (ItemSlugRepository.Identifier) new Code(item.getId(), item.getCode())).toList());
        when(slugs.names(eq(RevisionState.PUBLISHED), eq(CatalogLocales.WIKI_LOCALES), anyCollection()))
                .thenAnswer(call -> List.copyOf(names));
        when(identities.findAllById(any())).thenAnswer(call -> {
            Iterable<UUID> wanted = call.getArgument(0);
            var list = new ArrayList<UUID>();
            wanted.forEach(list::add);
            return items.stream().filter(item -> list.contains(item.getId())).toList();
        });
        when(overlays.names(PublicSlugs.ITEM, CatalogLocales.ENGLISH)).thenReturn(englishOverlay);
        when(slugs.insertIfFree(any(), any(), anyString(), anyString(), any(), anyString(), anyString()))
                .thenAnswer(call -> {
                    inserted.put(call.getArgument(1) + " " + call.getArgument(2), call.getArgument(3));
                    return 1;
                });
    }

    @Test
    void aPublishedItemGetsItsCodeInVietnameseAndItsFoldedEnglishNameAsTheSystemActor() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", "Aegis Shield");

        assertThat(service.ensureMissing(List.of(aegis))).isEqualTo(2);

        assertThat(inserted).containsEntry(aegis + " vi-VN", "khien-aegis").containsEntry(aegis + " en-US",
                "aegis-shield");
        verify(slugs).insertIfFree(any(), eq(aegis), eq("vi-VN"), eq("khien-aegis"), eq(NOW),
                eq(PublicSlugs.FILL_ISSUER), eq(PublicSlugs.FILL_SUBJECT));
        var entry = ArgumentCaptor.forClass(AuditEntry.class);
        verify(audit).record(entry.capture());
        assertThat(entry.getValue().action()).isEqualTo("ITEM_SLUGS_FILLED");
        assertThat(entry.getValue().aggregateType()).isEqualTo(CatalogAggregates.PUBLIC_SLUG);
        assertThat(entry.getValue().metadata()).containsEntry("kind", "item").containsEntry("created", 2);
    }

    @Test
    void anEnglishNameCopiedFromTheVietnameseNameGivesNoEnglishSlug() {
        UUID skadi = item("bang-nhan-skadi", "Băng nhãn Skadi", "Băng nhãn Skadi");

        assertThat(service.ensureMissing(List.of(skadi))).isOne();

        assertThat(inserted).containsOnlyKeys(skadi + " vi-VN");
    }

    @Test
    void theOverlayNameOfTheReferenceSettingsStandsInForAMissingOrCopiedEnglishName() {
        UUID heal = item("cap-cuu", "Cấp cứu", "Cấp cứu");
        UUID flicker = item("toc-bien", "Tốc biến", null);
        englishOverlay.put(heal, "Heal");
        englishOverlay.put(flicker, "Flicker");

        service.ensureMissing(List.of(heal, flicker));

        assertThat(inserted).containsEntry(heal + " en-US", "heal").containsEntry(flicker + " en-US", "flicker");
    }

    @Test
    void anEnglishNameThatFoldsIntoAnotherItemsCodeOrSlugGetsTheNextFreeNumber() {
        item("aegis", "Khiên", "Shield");
        UUID other = item("khien-moi", "Khiên mới", "Aegis");
        UUID third = item("khien-cu", "Khiên cũ", "Aegis");

        service.ensureMissingForAll();

        assertThat(inserted).containsEntry(other + " en-US", "aegis-2").containsEntry(third + " en-US", "aegis-3");
    }

    @Test
    void aLocaleWithACurrentSlugIsLeftAloneAndNothingNewRecordsNoAudit() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);
        stored.add(ItemSlug.current(aegis, "vi-VN", "khien-aegis", "test", "editor", NOW));

        assertThat(service.ensureMissing(List.of(aegis))).isZero();

        verify(slugs, never()).insertIfFree(any(), any(), anyString(), anyString(), any(), anyString(), anyString());
        verifyNoInteractions(audit);
    }

    @Test
    void anUnpublishedItemGetsNoSlug() {
        UUID draft = UUID.randomUUID();

        assertThat(service.ensureMissing(List.of(draft))).isZero();

        assertThat(inserted).isEmpty();
    }

    @Test
    void aSlugOutsideTheRulesOrTheWikiLocalesIsRefusedBeforeTheItemIsLocked() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);

        assertThatThrownBy(() -> service.change(aegis, "th-TH", new SetSlugCommand("khien")))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_INVALID_CONTENT));
        assertThatThrownBy(() -> service.change(aegis, "vi-VN", new SetSlugCommand("Khien Aegis")))
                .isInstanceOfSatisfying(ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_SLUG_INVALID);
                    assertThat(error.getContext()).containsEntry("violation", "INVALID");
                });
        verify(identities, never()).lockById(any());
    }

    @Test
    void aSlugAnotherItemHoldsIsRefusedWithThatItemsCode() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);
        UUID other = item("aegis", "Khiên", null);
        when(identities.lockById(aegis)).thenReturn(Optional.of(items.getFirst()));
        when(identities.findById(other)).thenReturn(Optional.of(items.getLast()));

        assertThatThrownBy(() -> service.change(aegis, "en-US", new SetSlugCommand("aegis")))
                .isInstanceOfSatisfying(ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_SLUG_TAKEN);
                    assertThat(error.getContext()).containsEntry("takenBy", "aegis").containsEntry("locale", "en-US");
                });
    }

    @Test
    void anUnknownItemIsNotFound() {
        UUID unknown = UUID.randomUUID();
        when(identities.lockById(unknown)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.change(unknown, "vi-VN", new SetSlugCommand("khien")))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_NOT_FOUND));
    }

    /** A published item with these newest published names; a null name is a missing translation. */
    private UUID item(String code, String vietnamese, @Nullable String english) {
        var item = new ItemIdentity();
        item.setId(UUID.randomUUID());
        item.setCode(code);
        item.setCreatedAt(NOW.plusSeconds(items.size()));
        items.add(item);
        names.add(new Name(item.getId(), "vi-VN", vietnamese));
        if (english != null) {
            names.add(new Name(item.getId(), "en-US", english));
        }
        return item.getId();
    }

    private record Name(
            UUID getOwnerId,
            String getLocale,
            String getName
    ) implements ItemSlugRepository.Name {
    }

    private record Code(
            UUID getOwnerId,
            String getIdentifier
    ) implements ItemSlugRepository.Identifier {
    }
}
