package com.wikiaov.community.community.internal.channels.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** An answer of YouTube as JSON (ADR-098). Rows are written by {@link KeptAnswerRepository#keep} alone. */
@Entity
@Table(schema = "community", name = "kept_youtube_answer")
public class KeptAnswerRecord {
    @Id
    private String name;
    private String answer;
    private Instant readAt;

    protected KeptAnswerRecord() {
    }

    public String getName() {
        return name;
    }

    public String getAnswer() {
        return answer;
    }

    public Instant getReadAt() {
        return readAt;
    }
}
