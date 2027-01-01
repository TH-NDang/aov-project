package com.wikiaov.community.community.internal.channels.infrastructure;

import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.persistence.KeptAnswerRepository;
import java.time.Instant;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Keeps answers as JSON in the database. */
@Component
class StoredAnswers implements KeptAnswers {
    private static final Logger LOG = LoggerFactory.getLogger(StoredAnswers.class);

    private final KeptAnswerRepository rows;
    private final JsonMapper json;

    StoredAnswers(KeptAnswerRepository rows, JsonMapper json) {
        this.rows = rows;
        this.json = json;
    }

    @Override
    public void keep(String name, Object answer, Instant readAt) {
        try {
            rows.keep(name, json.writeValueAsString(answer), readAt);
        } catch (DataAccessException | TransactionException | JacksonException failure) {
            LOG.warn("The answer {} was not stored: {}", name, failure.getMessage());
        }
    }

    @Override
    public <T> Optional<Kept<T>> last(String name, Class<T> type) {
        try {
            return rows.findById(name).map(row -> new Kept<>(json.readValue(row.getAnswer(), type), row.getReadAt()));
        } catch (DataAccessException | TransactionException | JacksonException failure) {
            LOG.warn("The stored answer {} was not read: {}", name, failure.getMessage());
            return Optional.empty();
        }
    }
}
