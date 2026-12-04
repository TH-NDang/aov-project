package com.wikiaov.community.community.internal.livechat.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * The Data API units the chat spent today. Google's quota restarts at midnight Pacific time; once the configured share
 * is spent, or Google refuses for the quota, the YouTube chat pauses until then while the site's own chat goes on.
 */
class ChatQuota {
    private static final ZoneId QUOTA_DAY = ZoneId.of("America/Los_Angeles");
    private final int dailyUnits;
    private final Clock clock;
    private LocalDate day;
    private int spent;

    ChatQuota(int dailyUnits, Clock clock) {
        this.dailyUnits = dailyUnits;
        this.clock = clock;
        this.day = today();
    }

    /** Takes the units when that many are left today. */
    synchronized boolean spend(int units) {
        roll();
        if (spent + units > dailyUnits) {
            return false;
        }
        spent += units;
        return true;
    }

    /** Google refused for the quota: nothing more is spent today. */
    synchronized void exhaust() {
        roll();
        spent = dailyUnits;
    }

    synchronized boolean spentToday() {
        roll();
        return spent >= dailyUnits;
    }

    private void roll() {
        var now = today();
        if (!now.equals(day)) {
            day = now;
            spent = 0;
        }
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(QUOTA_DAY));
    }
}
