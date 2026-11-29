package com.wikiaov.item.internal.slug.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.item.internal.application.ItemErrorCode;
import com.wikiaov.item.internal.catalog.persistence.ItemIdentityRepository;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemIdentity;
import com.wikiaov.item.internal.slug.persistence.ItemSlugRepository;
import com.wikiaov.item.internal.slug.persistence.entity.ItemSlug;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogCause;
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
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionOperations;

/**
 * The fill and the change rules of the armory slugs, checked on the item copy; arcana, spells and enchantments follow
 * the same rules with their own tables.
 */
class ItemSlugsTest {
    private static final Instant NOW = Instant.parse("2026-11-28T12:00:00Z");
    private static final UUID RULESET = UUID.randomUUID();
    private static final UUID RELEASED = UUID.randomUUID();
    private static final UUID SCHEDULED = UUID.randomUUID();

    private final ItemSlugRepository slugs = mock(ItemSlugRepository.class);
    private final ItemIdentityRepository identities = mock(ItemIdentityRepository.class);
    private final CatalogNameOverlays overlays = mock(CatalogNameOverlays.class);
    private final AuditLog audit = mock(AuditLog.class);
    private final GameplayContexts contexts = mock(GameplayContexts.class);
    private final CurrentActor actors = mock(CurrentActor.class);
    private final ItemSlugs service = new ItemSlugs(slugs, identities, overlays, contexts, actors, audit,
            Clock.fixed(NOW, ZoneOffset.UTC), TransactionOperations.withoutTransaction());

    private final List<ItemIdentity> items = new ArrayList<>();
    private final List<ItemSlug> stored = new ArrayList<>();
    private final List<ItemSlugRepository.Name> names = new ArrayList<>();
    private final List<ItemSlugRepository.Observation> revisions = new ArrayList<>();
    private final Map<UUID, String> englishOverlay = new HashMap<>();
    private final Map<String, String> inserted = new HashMap<>();

    @BeforeEach
    void wire() {
        when(slugs.observations(eq(RevisionState.PUBLISHED), anyCollection())).thenAnswer(call -> {
            Collection<UUID> wanted = call.getArgument(1);
            return revisions.stream().filter(revision -> wanted.contains(revision.getOwnerId())).toList();
        });
        when(slugs.observations(RevisionState.PUBLISHED)).thenAnswer(call -> List.copyOf(revisions));
        when(slugs.ownersWith(eq(RevisionState.PUBLISHED), anyCollection())).thenAnswer(call -> {
            Collection<UUID> wanted = call.getArgument(1);
            return revisions.stream().map(ItemSlugRepository.Observation::getOwnerId).filter(wanted::contains)
                    .distinct().toList();
        });
        when(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(any())).thenAnswer(call -> stored.stream()
                .filter(row -> row.getOwnerId().equals(call.getArgument(0))).toList());
        when(actors.require()).thenReturn(new Actor("https://test.example/issuer", "editor", ActorType.HUMAN, null,
                Set.of()));
        when(slugs.findByOwnerIdIn(anyCollection())).thenAnswer(call -> {
            Collection<UUID> wanted = call.getArgument(0);
            return stored.stream().filter(row -> wanted.contains(row.getOwnerId())).toList();
        });
        when(contexts.variant(RELEASED)).thenReturn(new PatchVariantReference(RELEASED, UUID.randomUUID(), RULESET,
                null, 1, true));
        when(contexts.variant(SCHEDULED)).thenReturn(new PatchVariantReference(SCHEDULED, UUID.randomUUID(),
                RULESET, null, 2, true));
        openAt(RELEASED, 1);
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
                    stored.add(ItemSlug.current(call.getArgument(1), call.getArgument(2), call.getArgument(3),
                            call.getArgument(5), call.getArgument(6), call.getArgument(4)));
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
    void aSlugAnotherItemTookDuringTheChangeIsRefusedWithThatItemsCodeOnTheSecondAttempt() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);
        UUID other = item("khien-moi", "Khiên mới", null);
        when(identities.lockById(aegis)).thenReturn(Optional.of(items.getFirst()));
        when(identities.findById(other)).thenReturn(Optional.of(items.getLast()));
        when(slugs.save(any())).thenAnswer(call -> {
            stored.add(ItemSlug.current(other, "en-US", "aegis-shield", "test", "editor", NOW));
            throw new DataIntegrityViolationException("item_slug_locale_slug_key");
        });

        assertThatThrownBy(() -> service.change(aegis, "en-US", new SetSlugCommand("aegis-shield")))
                .isInstanceOfSatisfying(ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_SLUG_TAKEN);
                    assertThat(error.getContext()).containsEntry("takenBy", "khien-moi");
                });
        verify(slugs, times(1)).save(any());
        verifyNoInteractions(audit);
    }

    @Test
    void aSlugTheFillGaveTheItemDuringTheChangeIsRetiredByTheSecondAttempt() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);
        when(identities.lockById(aegis)).thenReturn(Optional.of(items.getFirst()));
        when(slugs.save(any())).thenAnswer(call -> {
            stored.add(ItemSlug.current(aegis, "en-US", "aegis-shield", PublicSlugs.FILL_ISSUER,
                    PublicSlugs.FILL_SUBJECT, NOW.minusSeconds(1)));
            throw new DataIntegrityViolationException("item_slug_owner_locale_current");
        }).thenAnswer(call -> {
            stored.add(call.getArgument(0));
            return call.getArgument(0);
        });

        var view = service.change(aegis, "en-US", new SetSlugCommand("aegis"));

        assertThat(view.entries()).filteredOn(entry -> entry.locale().equals("en-US")).singleElement()
                .satisfies(entry -> {
                    assertThat(entry.current()).isEqualTo("aegis");
                    assertThat(entry.retired()).extracting(PublicSlugs.RetiredSlug::slug)
                            .containsExactly("aegis-shield");
                });
        verify(audit).record(any());
    }

    @Test
    void aClashOnBothAttemptsIsRefusedAsTakenWithoutAHolder() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);
        when(identities.lockById(aegis)).thenReturn(Optional.of(items.getFirst()));
        when(slugs.save(any())).thenThrow(new DataIntegrityViolationException("item_slug_locale_slug_key"));

        assertThatThrownBy(() -> service.change(aegis, "en-US", new SetSlugCommand("aegis")))
                .isInstanceOfSatisfying(ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_SLUG_TAKEN);
                    assertThat(error.getContext()).containsEntry("slug", "aegis").doesNotContainKey("takenBy");
                });
        verify(slugs, times(2)).save(any());
    }

    @Test
    void anUnknownItemIsNotFound() {
        UUID unknown = UUID.randomUUID();
        when(identities.lockById(unknown)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.change(unknown, "vi-VN", new SetSlugCommand("khien")))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(ItemErrorCode.ITEM_NOT_FOUND));
    }

    @Test
    void anItemOnlyAScheduledPatchPublishesGetsItsSlugsButStaysOutOfTheIndexUntilTheReleaseComesDue() {
        UUID aegis = item("khien-aegis", SCHEDULED, "Khiên Aegis", "Aegis Shield");

        assertThat(service.ensureMissing(List.of(aegis))).isEqualTo(2);
        assertThat(service.publicSlugs()).isEmpty();

        openAt(SCHEDULED, 2);

        assertThat(service.publicSlugs()).singleElement().satisfies(entry -> {
            assertThat(entry.id()).isEqualTo(aegis);
            assertThat(entry.slugs()).containsEntry("vi-VN", "khien-aegis").containsEntry("en-US", "aegis-shield");
        });
    }

    @Test
    void aPublicItemTakesItsEnglishNameOnlyFromTheRevisionsReadersSee() {
        UUID aegis = item("khien-aegis", "Khiên Aegis", null);
        revision(aegis, SCHEDULED, "Khiên Aegis", "Aegis Shield");

        assertThat(service.ensureMissing(List.of(aegis))).isOne();

        assertThat(inserted).containsOnlyKeys(aegis + " vi-VN");
    }

    @Test
    void aRevisionWithoutAPatchIsPublicOnlyWhenItIsABaseline() {
        UUID baseline = identity("khien-aegis");
        revisions.add(new Observation(baseline, UUID.randomUUID(), RULESET, null, CatalogCause.DATA_BASELINE, null));
        UUID unscoped = identity("giap-gai");
        revisions.add(new Observation(unscoped, UUID.randomUUID(), RULESET, null, CatalogCause.GAME_PATCH, null));

        assertThat(service.publicSlugs()).extracting(PublicSlugs.Entry::id).containsExactly(baseline);
    }

    /** Opens one region of the ruleset at the patch variant with this ordinal. */
    private void openAt(UUID variant, long ordinal) {
        when(contexts.active(any())).thenReturn(List.of(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "standard", UUID.randomUUID(), "patch", variant, ordinal, NOW)));
    }

    /** A published item whose one revision belongs to the released patch; a null name is a missing translation. */
    private UUID item(String code, String vietnamese, @Nullable String english) {
        return item(code, RELEASED, vietnamese, english);
    }

    private UUID item(String code, UUID variant, String vietnamese, @Nullable String english) {
        UUID item = identity(code);
        revision(item, variant, vietnamese, english);
        return item;
    }

    /** An item without revisions yet. */
    private UUID identity(String code) {
        var item = new ItemIdentity();
        item.setId(UUID.randomUUID());
        item.setCode(code);
        item.setCreatedAt(NOW.plusSeconds(items.size()));
        items.add(item);
        return item.getId();
    }

    /** Another published revision of the item, newer than the ones before it. */
    private void revision(UUID item, UUID variant, String vietnamese, @Nullable String english) {
        UUID revision = UUID.randomUUID();
        revisions.add(new Observation(item, revision, RULESET, variant, CatalogCause.GAME_PATCH, null));
        names.addFirst(new Name(item, revision, "vi-VN", vietnamese));
        if (english != null) {
            names.addFirst(new Name(item, revision, "en-US", english));
        }
    }

    private record Name(
            UUID getOwnerId,
            UUID getRevisionId,
            String getLocale,
            String getName
    ) implements ItemSlugRepository.Name {
    }

    private record Observation(
            UUID getOwnerId,
            UUID getRevisionId,
            UUID getRulesetId,
            @Nullable UUID getPatchVariantId,
            @Nullable CatalogCause getCause,
            @Nullable UUID getSourceRevisionId
    ) implements ItemSlugRepository.Observation {
    }

    private record Code(
            UUID getOwnerId,
            String getIdentifier
    ) implements ItemSlugRepository.Identifier {
    }
}
