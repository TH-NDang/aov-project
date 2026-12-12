package com.wikiaov.media.internal.copies.application.port;

/** Asks for the copies of newly stored versions (ADR-055) without waiting for them. */
public interface SizedCopyRequests {

    /** A version was stored: its copies are made soon, after this call has returned. Never fails. */
    void requestSoon();
}
