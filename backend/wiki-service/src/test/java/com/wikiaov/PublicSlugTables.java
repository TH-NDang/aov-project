package com.wikiaov;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * What the public slug tests of every catalog read back: an owner's stored slugs, the slug audit entries and the
 * catalog cache epoch, and the parts of an admin slug view or problem they assert on.
 */
public final class PublicSlugTables {
    private final JdbcClient jdbc;

    public PublicSlugTables(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Locale, slug and whether it is current of one owner's stored slugs, by locale and then creation.
     *
     * @param table       the schema-qualified slug table, such as {@code hero.hero_slug}
     * @param ownerColumn {@code owner_id}, or {@code reference_key} for terms
     */
    public List<List<Object>> rows(String table, String ownerColumn, Object owner) {
        return jdbc.sql("SELECT locale, slug, retired_at IS NULL FROM " + table + " WHERE " + ownerColumn + "=? "
                + "ORDER BY locale, created_at, slug").param(owner)
                .query((row, number) -> List.<Object>of(row.getString(1), row.getString(2), row.getBoolean(3)))
                .list();
    }

    /** The issuer and subject of every stored slug of the table, as {@code "issuer subject"}. */
    public List<String> creators(String table) {
        return jdbc.sql("SELECT DISTINCT created_by_issuer || ' ' || created_by_subject FROM " + table)
                .query(String.class).list();
    }

    /** How many slug audit entries have this action. */
    public long audits(String action) {
        return jdbc.sql("SELECT count(*) FROM access.audit_event WHERE action=? AND aggregate_type='PUBLIC_SLUG'")
                .param(action).query(Long.class).single();
    }

    public long epoch() {
        return jdbc.sql("SELECT epoch FROM platform.catalog_cache_epoch WHERE id=1").query(Long.class).single();
    }

    /** The row of one locale in an admin slug view. */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> locale(Map<String, Object> view, String locale) {
        return ((List<Map<String, Object>>) view.get("entries")).stream()
                .filter(entry -> entry.get("locale").equals(locale)).findFirst()
                .orElseThrow(() -> new AssertionError("No row for " + locale));
    }

    /** The retired slugs of one locale in an admin slug view, oldest first. */
    @SuppressWarnings("unchecked")
    public static List<Object> retired(Map<String, Object> view, String locale) {
        return ((List<Map<String, Object>>) locale(view, locale).get("retired")).stream()
                .map(row -> row.get("slug")).toList();
    }

    /** The context of a problem, after checking its code. */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> context(Map<String, Object> problem, String code) {
        assertThat(problem).containsEntry("code", code);
        return (Map<String, Object>) problem.get("context");
    }
}
