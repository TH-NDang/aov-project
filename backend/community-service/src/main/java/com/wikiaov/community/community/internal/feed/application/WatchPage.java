package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideos;
import com.wikiaov.community.community.internal.library.application.VideoLibrary;

/**
 * A video by itself and what goes on from it. Unlike the feed's lists it may wait for YouTube, for a video those no
 * longer hold.
 */
public class WatchPage {
    private final CommunityFeed feed;
    private final OlderVideos older;

    WatchPage(CommunityFeed feed, OlderVideos older) {
        this.feed = feed;
        this.older = older;
    }

    /** One video by its YouTube id; {@code LIBRARY_VIDEO_NOT_FOUND} when no channel of the site published it. */
    public FeedVideo one(String youtubeId) {
        return feed.find(youtubeId).or(() -> older.find(youtubeId, feed::channels))
                .orElseThrow(VideoLibrary::missingVideo);
    }

    /** What to watch after a long video. */
    public FeedVideos next(String youtubeId, int size) {
        return feed.next(one(youtubeId), size);
    }
}
