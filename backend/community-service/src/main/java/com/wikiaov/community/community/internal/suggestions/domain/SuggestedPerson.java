package com.wikiaov.community.community.internal.suggestions.domain;

import com.wikiaov.community.community.internal.domain.PageContent.Kind;
import java.util.List;

/** What a person is whom a reader nominates for a page of their own. */
public enum SuggestedPerson {
    /** Makes videos or streams about the game. */
    CREATOR(Kind.PERSON, List.of("CREATOR")),
    /** Plays in tournaments. */
    PLAYER(Kind.PLAYER, List.of());

    private final Kind kind;
    private final List<String> roles;

    SuggestedPerson(Kind kind, List<String> roles) {
        this.kind = kind;
        this.roles = roles;
    }

    /** The kind of page made for them. */
    public Kind kind() {
        return kind;
    }

    /** The personnel roles that page gives them. */
    public List<String> roles() {
        return roles;
    }
}
