package com.wikiaov.community.community.internal.channels.application.port;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import tools.jackson.databind.json.JsonMapper;

/** Stored answers for tests: JSON as in the database, so a test that starts a service anew reads what was written. */
public final class RememberedAnswers implements KeptAnswers {
    private final JsonMapper json = JsonMapper.builder().build();
    private final Map<String, Kept<String>> rows = new ConcurrentHashMap<>();

    @Override
    public void keep(String name, Object answer, Instant readAt) {
        rows.put(name, new Kept<>(json.writeValueAsString(answer), readAt));
    }

    @Override
    public <T> Optional<Kept<T>> last(String name, Class<T> type) {
        return Optional.ofNullable(rows.get(name))
                .map(row -> new Kept<>(json.readValue(row.answer(), type), row.readAt()));
    }

    /** Makes everything stored older. */
    public void age(Duration by) {
        rows.replaceAll((name, row) -> new Kept<>(row.answer(), row.readAt().minus(by)));
    }
}
