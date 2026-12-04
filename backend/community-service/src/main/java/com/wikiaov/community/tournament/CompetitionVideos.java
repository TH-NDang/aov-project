package com.wikiaov.community.tournament;

/** Whether published competitions show a video, so that other modules spend nothing on videos the site never shows. */
public interface CompetitionVideos {
    /** True when a published competition links the YouTube video with this id, as its own link or a match's video. */
    boolean namesYouTubeVideo(String videoId);
}
