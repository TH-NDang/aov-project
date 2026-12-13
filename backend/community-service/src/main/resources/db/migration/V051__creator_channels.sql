-- Creators' channels in the video library (ADR-057). Such a channel lends its tips on heroes: an upload that reads as a
-- tip on one or two heroes waits for an editor as a draft (or goes on the Wiki at once when the channel publishes on its
-- own), everything else of it is kept hidden. Readers see creators' videos only where they ask for them, so the rows of
-- the official channels stay as they were.
ALTER TABLE community.video_channel
    ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'OFFICIAL' CHECK (kind IN ('OFFICIAL', 'CREATOR'));
