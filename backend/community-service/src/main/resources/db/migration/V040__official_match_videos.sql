-- The main video of a match or a game is the organizer's own broadcast (spec 04, main and other videos, 01/12/2026).
-- An audit of every tournament on 01/12/2026 found matches and games whose video was a re-stream by another channel,
-- often Vietnamese commentators over a Thai or Taiwanese broadcast, while an official channel had the broadcast of
-- that day: the video the other games of the match carry, the one the other matches of that day carry, or one found by
-- searching the channels the tournament links (the publisher's global channel for AIC 2019, which links none). Those
-- 82 rows (43 matches, 39 games) move to the official video, and the re-stream they had stays among their other videos
-- under its channel's name.
-- A row changes only while its video is still the one the audit saw, so a row an editor fixed since is left alone.
-- None of them had a second recorded on its video, so no time mark moves. A record that changes moves to a new
-- version; its published copies (the frozen game, the series kept with it and the series of the published plan)
-- change with it. Matches whose organizer's broadcast was not found are left for the editors, who see in Admin that
-- their main video is not from a channel of the tournament.

CREATE TEMP TABLE official_video (kind text, id uuid, old_url text, new_url text, label text) ON COMMIT DROP;
INSERT INTO official_video (kind, id, old_url, new_url, label) VALUES
  ('series', 'a28e5a1d-908f-4183-95e1-f98449b71078', 'https://www.youtube.com/watch?v=UhKWKEWq03c', 'https://www.youtube.com/watch?v=IHQBJayxnLM', '9th MYRA'),
  ('series', '112c6bbc-650f-4378-84e9-131da51cbb68', 'https://www.youtube.com/watch?v=xIlBzEow1b0', 'https://www.youtube.com/watch?v=vleSXxe6LEY', 'eArena'),
  ('series', 'cb4f03a7-da42-494b-a084-0dbe8c4e11ee', 'https://www.youtube.com/watch?v=G3oqrbUcAsc', 'https://www.youtube.com/watch?v=PQ0xhyhVcTM', 'eArena'),
  ('series', '3d239e9f-0b16-42b1-9ffe-1777625dfafe', 'https://www.youtube.com/watch?v=eykGiarNaIk', 'https://www.youtube.com/watch?v=4m02G3jbL4A', '空巴嗨嗨0322'),
  ('series', 'a2b6e8e2-51c1-4507-b4d9-e7d9d143fdd5', 'https://www.youtube.com/watch?v=erk5o8OVcJU', 'https://www.youtube.com/watch?v=zWdecsiAyjo', 'QQBearkeeper'),
  ('series', 'a5af4a35-f3cf-425e-80fe-86d51b304d0d', 'https://www.youtube.com/watch?v=L6y470fEozk', 'https://www.youtube.com/watch?v=x6SRQxUc0WQ', 'HẢI PHONG - HỎNG FILE'),
  ('series', 'c33f4dd2-3f3b-4598-96a6-a3ffd3a7b031', 'https://www.youtube.com/watch?v=pOLNYSGgxic', 'https://www.youtube.com/watch?v=EVju4se3pJE', 'BLV Thanh Tùng'),
  ('series', 'f10765b4-6c01-4584-af0d-0f2dfbe83518', 'https://www.youtube.com/watch?v=5axjucdILXs', 'https://www.youtube.com/watch?v=EVju4se3pJE', 'HẢI PHONG - HỎNG FILE'),
  ('series', '8e7b99ab-af3d-4a28-803e-1e59260e1ec2', 'https://www.youtube.com/watch?v=OEuzmJXUJns', 'https://www.youtube.com/watch?v=EVju4se3pJE', 'Aouuuu'),
  ('series', '7046cee1-8258-4031-af46-d6ee07248de5', 'https://www.youtube.com/watch?v=ufF8S3MZMeY', 'https://www.youtube.com/watch?v=Xq19Mkao8DA', 'HẢI PHONG - HỎNG FILE'),
  ('series', 'd89a0cc2-f084-497a-b3eb-bf7e519fb33d', 'https://www.youtube.com/watch?v=ufF8S3MZMeY', 'https://www.youtube.com/watch?v=Xq19Mkao8DA', 'HẢI PHONG - HỎNG FILE'),
  ('series', '517f7463-69e5-4ed2-8c4c-91193edca9c0', 'https://www.youtube.com/watch?v=f2_NGyDdpHg', 'https://www.youtube.com/watch?v=0nzT_EzFQ2c', 'HẢI PHONG - HỎNG FILE'),
  ('series', '20c10618-c12f-4798-9e45-b3d2ae41ee22', 'https://www.youtube.com/watch?v=f2_NGyDdpHg', 'https://www.youtube.com/watch?v=0nzT_EzFQ2c', 'HẢI PHONG - HỎNG FILE'),
  ('series', '5abeeaf4-a081-417a-a54a-90e21bae4c78', 'https://www.youtube.com/watch?v=XLJhq6LE9GU', 'https://www.youtube.com/watch?v=ZoRnuFhnVOg', 'eArena'),
  ('series', 'ddb0c454-9498-49b9-9280-a55ef0a0e47a', 'https://www.youtube.com/watch?v=C_D-Uic6H7Y', 'https://www.youtube.com/watch?v=zSbnD-naqS4', 'HẢI PHONG - HỎNG FILE'),
  ('series', '9f5fa09b-af4b-488a-bcfb-4e18e41d9ee1', 'https://www.youtube.com/watch?v=C_D-Uic6H7Y', 'https://www.youtube.com/watch?v=zSbnD-naqS4', 'HẢI PHONG - HỎNG FILE'),
  ('series', 'de4451e4-e127-4278-bd8a-448c05d9115e', 'https://www.youtube.com/watch?v=fxfTDsxD8is', 'https://www.youtube.com/watch?v=_RVxoTcvJcU', 'Kanashi001'),
  ('series', 'e71133e2-6a4c-4e03-98d9-ad69e311524d', 'https://www.youtube.com/watch?v=I9IPhc8aD90', 'https://www.youtube.com/watch?v=kFXvI_KHSpI', 'KSSA'),
  ('series', '3afe8599-b9bb-4b7a-b539-9447759bc588', 'https://www.youtube.com/watch?v=br4RLgvI9hA', 'https://www.youtube.com/watch?v=kFXvI_KHSpI', 'HẢI PHONG - HỎNG FILE'),
  ('series', 'e1036de2-6323-400d-9ee6-e8567bc809bb', 'https://www.youtube.com/watch?v=epkgygZA1_E', 'https://www.youtube.com/watch?v=I1F61d2te1s', 'HẢI PHONG - HỎNG FILE'),
  ('series', '0808c998-ce6b-4e5f-8472-cbaeca79749f', 'https://www.youtube.com/watch?v=X6yM6DPhVa0', 'https://www.youtube.com/watch?v=I1F61d2te1s', 'eArena'),
  ('series', 'd2830778-4527-4bb8-a4d3-ae33e718ea4a', 'https://www.youtube.com/watch?v=iq5xW3a4vYI', 'https://www.youtube.com/watch?v=gLSJ81W45Wk', 'HẢI PHONG - HỎNG FILE'),
  ('series', '7defea93-ed0d-4087-99e5-4c2b9ee8d681', 'https://www.youtube.com/watch?v=5ZDSrOyhEro', 'https://www.youtube.com/watch?v=6OU-s2p8F_0', 'HẢI PHONG - HỎNG FILE'),
  ('series', '563c6f12-4087-44bd-8f81-3438e5926f22', 'https://www.youtube.com/watch?v=skWZDLsYX54', 'https://www.youtube.com/watch?v=6OU-s2p8F_0', 'HẢI PHONG - HỎNG FILE'),
  ('series', '9ac96a97-0de8-41ec-9cf0-30316686cb03', 'https://www.youtube.com/watch?v=T8bIxHJVdUA', 'https://www.youtube.com/watch?v=gWH0lBHmufs', 'HẢI PHONG - HỎNG FILE'),
  ('series', 'cb8d8d32-d50c-4c86-ba61-d93a7f6827b9', 'https://www.youtube.com/watch?v=Abs5Jsm_d1k', 'https://www.youtube.com/watch?v=gWH0lBHmufs', 'eArena'),
  ('series', 'aa2cd39d-cbe8-47c6-8942-6c21819ea771', 'https://www.youtube.com/watch?v=zgv45OyBT_A', 'https://www.youtube.com/watch?v=2cUh6_rHQ3Q', 'BLV Thanh Tùng'),
  ('series', 'c5c6fd03-6444-4762-ac31-19c25f5ec02e', 'https://www.youtube.com/watch?v=scQM48UAwqM', 'https://www.youtube.com/watch?v=EX2YiXG79ZE', 'KR MUFFINz'),
  ('series', '1637b12d-6e1c-4ee3-b5e3-32f89d4201b4', 'https://www.youtube.com/watch?v=uho80w7m8ME', 'https://www.youtube.com/watch?v=6GApuRurh-Q', 'PORZANARUK'),
  ('series', 'e4cf7787-7009-45a9-9d17-373a7feb9b93', 'https://www.youtube.com/watch?v=s4Lbxcbj5YM', 'https://www.youtube.com/watch?v=fSNK3vpDkbg', 'SunWaltz Shoutcaster'),
  ('series', '8d12c93e-7587-4666-a971-cdbd3d3c8d1e', 'https://www.youtube.com/watch?v=5O8R7gPFDw4', 'https://www.youtube.com/watch?v=YgzzG2D7_EM', 'SunWaltz Shoutcaster'),
  ('series', 'e607e283-9f34-4e39-802a-ed31c6ca1de9', 'https://www.youtube.com/watch?v=JZ8GJO_t02U', 'https://www.youtube.com/watch?v=dVY7702oAUg', '隱獸Yinshou'),
  ('series', '51b9dda2-1bc0-4711-93fc-86474ad41805', 'https://www.youtube.com/watch?v=1O7V97HLgVk', 'https://www.youtube.com/watch?v=4RERniPvs3Y', 'Abao 阿寶'),
  ('series', 'f45514b6-c02b-452f-b00d-26d228bacd27', 'https://www.youtube.com/watch?v=bnGSSK9wpEg', 'https://www.youtube.com/watch?v=Y-0i606VOjs', 'MeMarkz Channel'),
  ('series', 'a2261164-3502-4571-9bf4-67776ea868db', 'https://www.youtube.com/watch?v=vbHM_TujaII', 'https://www.youtube.com/watch?v=TFrNx8szSxA', 'Aristo'),
  ('game', '1d09de39-5729-4dd8-b5c6-5c9b43106072', 'https://www.youtube.com/watch?v=NjG0LE-HUfo', 'https://www.youtube.com/watch?v=Xq19Mkao8DA', 'Fluffy Meows'),
  ('game', '8688fb6d-5d9f-4c93-a9e9-7361496a3aa1', 'https://www.youtube.com/watch?v=wOcGvCRbG8I', 'https://www.youtube.com/watch?v=Xq19Mkao8DA', 'Fluffy Meows'),
  ('game', 'de20140d-39fa-4dd6-9605-0c715640518f', 'https://www.youtube.com/watch?v=iLiJV6EkUk8', 'https://www.youtube.com/watch?v=Xq19Mkao8DA', 'Fluffy Meows'),
  ('game', '154a27d1-ad5c-421b-a321-9fb6d0fb915a', 'https://www.youtube.com/watch?v=lSZpWnDj4So', 'https://www.youtube.com/watch?v=Xq19Mkao8DA', 'Fluffy Meows'),
  ('game', '3607f8b2-16ef-44d5-81d5-867c722dc7f8', 'https://www.youtube.com/watch?v=c6U_7US7fns', 'https://www.youtube.com/watch?v=yUwuUvEBqcc', 'Ralph Christian Suratos'),
  ('game', 'a17716ca-9db8-4742-ae8a-de2e15d3063b', 'https://www.youtube.com/watch?v=h49FMyj3qcI', 'https://www.youtube.com/watch?v=RQA_UeaJges', 'ROV Esports'),
  ('game', '82539393-4a29-480a-af00-3224fbeb833a', 'https://www.youtube.com/watch?v=XWeXEBFm7tM', 'https://www.youtube.com/watch?v=RQA_UeaJges', 'ROV Esports'),
  ('game', '8314e26d-3ede-45d6-95b9-591b98a9c6a4', 'https://www.youtube.com/watch?v=eGQH7PHq5pU', 'https://www.youtube.com/watch?v=RQA_UeaJges', 'ROV Esports'),
  ('game', 'c6623f73-97fd-4a77-b541-a7067a8d6ef2', 'https://www.youtube.com/watch?v=njhupfRtO5U', 'https://www.youtube.com/watch?v=3H0OV1jULvQ', 'ROV Esports'),
  ('game', '901df494-b339-4704-886c-10e78d58f3eb', 'https://www.youtube.com/watch?v=-3veLS1YQlM', 'https://www.youtube.com/watch?v=3H0OV1jULvQ', 'ROV Esports'),
  ('game', '57edeed7-905d-4d41-a6f4-b2ddcf391719', 'https://www.youtube.com/watch?v=xgYNUH7SdKU', 'https://www.youtube.com/watch?v=3H0OV1jULvQ', 'ROV Esports'),
  ('game', '99c4470d-9f43-4467-9629-e5d78eb21dd6', 'https://www.youtube.com/watch?v=7uxmHSY4Zfc', 'https://www.youtube.com/watch?v=3H0OV1jULvQ', 'ROV Esports'),
  ('game', 'fd40a987-39c7-4506-a394-c7d06bc74d41', 'https://www.youtube.com/watch?v=5NEVcm2DbDE', 'https://www.youtube.com/watch?v=3H0OV1jULvQ', 'ROV Esports'),
  ('game', '544c8469-200e-4a0f-9374-54bf90da6e62', 'https://www.youtube.com/watch?v=-ZAkPD-ZYrw', 'https://www.youtube.com/watch?v=3H0OV1jULvQ', 'ROV Esports'),
  ('game', 'e0d7b815-adf1-4e97-91ea-eac76bc279c7', 'https://www.youtube.com/watch?v=ZxCU1JZ4htI', 'https://www.youtube.com/watch?v=1g31FMqMO6I', 'ROV Esports'),
  ('game', '7653dd7b-d1d2-4aa9-a095-2873aba74569', 'https://www.youtube.com/watch?v=Z4od-ty45gg', 'https://www.youtube.com/watch?v=1g31FMqMO6I', 'ROV Esports'),
  ('game', 'f0412e90-f49c-48d2-b1f2-268d87064181', 'https://www.youtube.com/watch?v=SYS-POzcOOI', 'https://www.youtube.com/watch?v=1g31FMqMO6I', 'ROV Esports'),
  ('game', 'a19c9e6b-2509-4c2c-9985-4093b3a7e049', 'https://www.youtube.com/watch?v=NpMTk5Feb2s', 'https://www.youtube.com/watch?v=1g31FMqMO6I', 'ROV Esports'),
  ('game', '24818052-70db-444e-af7b-0802e507ffa8', 'https://www.youtube.com/watch?v=zRIwYqFEWls', 'https://www.youtube.com/watch?v=1g31FMqMO6I', 'ROV Esports'),
  ('game', '56b14a2c-2485-45d3-96af-da272d446fde', 'https://www.youtube.com/watch?v=5DgnjUvAsrA', 'https://www.youtube.com/watch?v=ae75tCIrLys', 'Rockkkkk'),
  ('game', 'b04ae624-983a-4c9d-83ec-4f264bb696a6', 'https://www.youtube.com/watch?v=WLo128iG_ts', 'https://www.youtube.com/watch?v=k9ZDHGTwRMw', 'E-SPORTS7'),
  ('game', '30401d18-e083-409c-8f50-a26cf299b09d', 'https://www.youtube.com/watch?v=Mdx6n44GEFI', 'https://www.youtube.com/watch?v=k9ZDHGTwRMw', 'E-SPORTS7'),
  ('game', 'a04c014b-f6a1-4f8c-8f82-f86891c9b5c9', 'https://www.youtube.com/watch?v=GLd2f-DIqLg', 'https://www.youtube.com/watch?v=k9ZDHGTwRMw', 'E-SPORTS7'),
  ('game', '4dd0ca0a-5789-40a2-b780-b803ffa9e0d6', 'https://www.youtube.com/watch?v=sk8g66pHg6s', 'https://www.youtube.com/watch?v=k9ZDHGTwRMw', 'E-SPORTS7'),
  ('game', '0a56fe43-1e3e-40d6-9e88-92c2afa49964', 'https://www.youtube.com/watch?v=gXt67Akr6WU', 'https://www.youtube.com/watch?v=Wzx8xqi36uI', 'TOP Highlight Esport'),
-- Found on 01/12/2026 by searching the official channels for a broadcast of the same day.
  ('series', 'dac6779d-5f5a-49dd-bc52-992ca3f92e97', 'https://www.youtube.com/watch?v=8Lkc9RNvp9w', 'https://www.youtube.com/watch?v=rVsnBxybRAw', 'Donghua Series'),
  ('series', '1eaba0a3-e3cd-41f3-b23d-f8c86999f77f', 'https://www.youtube.com/watch?v=FMppD5hQWZo', 'https://www.youtube.com/watch?v=pY8hgVzYEjo', 'Chàng Bắp'),
  ('series', '05a4bb8c-139c-4d02-bee1-ac333dd724a0', 'https://www.youtube.com/watch?v=JZPD8kr1XPw', 'https://www.youtube.com/watch?v=pY8hgVzYEjo', 'Sugibrotv'),
  ('series', 'df0964e7-da99-46a9-8cc7-b39eb56f3a75', 'https://www.youtube.com/watch?v=uflX8tdoIqY', 'https://www.youtube.com/watch?v=pY8hgVzYEjo', 'Sugibrotv'),
  ('series', 'e2c01be2-23a2-4953-8d11-06269b0e9b58', 'https://www.youtube.com/watch?v=b9fNvhcoZpU', 'https://www.youtube.com/watch?v=iYCzsfNDpHM', 'live games'),
  ('series', 'dedfb661-a65f-45f2-994e-c00aee888237', 'https://www.youtube.com/watch?v=AwQ8ACG9U9s', 'https://www.youtube.com/watch?v=CEaoGpZ8F4w', 'Dinoz'),
  ('series', '00a35a3d-2744-4628-80a0-0744623b1568', 'https://www.youtube.com/watch?v=VNhMBvsyfv0', 'https://www.youtube.com/watch?v=Jtg9B8KBivA', 'Dinoz'),
  ('series', 'f76e2eed-e78d-4cf3-a535-eb3afeb950a8', 'https://www.youtube.com/watch?v=DyOvB6SUacY', 'https://www.youtube.com/watch?v=AHJIp7A6p9s', 'Dinoz'),
  ('game', '999783ac-39d8-4f31-aced-eae211091143', 'https://www.youtube.com/watch?v=un0_MI07isk', 'https://www.youtube.com/watch?v=ZGEctfp66Q0', 'Tuấn Thành TV'),
  ('game', 'e605c00d-e8da-4541-bec6-fb5d909ccfab', 'https://www.youtube.com/watch?v=wQK_y7bNbaw', 'https://www.youtube.com/watch?v=ZGEctfp66Q0', 'Tuấn Thành TV'),
  ('game', '20d2cf9c-8346-40e8-becd-53f02c3beaf4', 'https://www.youtube.com/watch?v=6GS6ENr8fWQ', 'https://www.youtube.com/watch?v=ZGEctfp66Q0', 'Tuấn Thành TV'),
  ('game', '1843cbf9-803f-4fdd-a5c4-4940a70f7c0c', 'https://www.youtube.com/watch?v=agUjQrEr9ow', 'https://www.youtube.com/watch?v=ZGEctfp66Q0', 'Tuấn Thành TV'),
  ('game', '3f8edd8a-1094-4b28-ac43-394bacbde123', 'https://www.youtube.com/watch?v=gO7QT7xTz0k', 'https://www.youtube.com/watch?v=ZGEctfp66Q0', 'Tuấn Thành TV'),
  ('game', '8751d6b5-82e1-4cea-bc80-5801f6da9f13', 'https://www.youtube.com/watch?v=PHPX4vf1pKI', 'https://www.youtube.com/watch?v=ub2vnVTXlDI', 'Agent Xenophon'),
  ('game', '97b4f259-38ff-4d2f-b6dd-59d26c26fbc4', 'https://www.youtube.com/watch?v=zlrcNhtGCB0', 'https://www.youtube.com/watch?v=ZZFobr57EME', 'BANG JAN'),
  ('game', '9f9e63ca-4fcd-4d65-b4cb-2eb511e45a63', 'https://www.youtube.com/watch?v=cddnw0wjqlo', 'https://www.youtube.com/watch?v=CEaoGpZ8F4w', 'Beken Mania'),
  ('game', '75450c10-d7eb-4396-a02f-2254ee240b1a', 'https://www.youtube.com/watch?v=Sb0vR01X0ms', 'https://www.youtube.com/watch?v=QkfS7U5XnIM', 'Beken Mania'),
  ('game', '59cfd7fc-63e5-463f-88b3-5ec5c7cc15cd', 'https://www.youtube.com/watch?v=r-QAibPRw2w', 'https://www.youtube.com/watch?v=Fg0HlHnmJ_g', 'Beken Mania'),
  ('game', '0bd96420-ee1b-4cd3-81e8-91334c502c91', 'https://www.youtube.com/watch?v=XYavMnrsHjc', 'https://www.youtube.com/watch?v=Jtg9B8KBivA', 'Vrusty Ch'),
  ('game', 'adf18723-77ee-417c-bba0-ce29bd1ce294', 'https://www.youtube.com/watch?v=ko1izV4KIh8', 'https://www.youtube.com/watch?v=1E_EQ8jNH8s', 'Liên Quân Replay AIC2019'),
  ('game', '8c9dc3e1-2250-4a9e-9164-6c012417406c', 'https://www.youtube.com/watch?v=raTidY_uTUM', 'https://www.youtube.com/watch?v=1E_EQ8jNH8s', 'TL Vlog'),
  ('game', '3035d02d-1e6a-4a5f-a871-e45bff265042', 'https://www.youtube.com/watch?v=azW44IyWi7Y', 'https://www.youtube.com/watch?v=1E_EQ8jNH8s', 'Bắp Đạt');

-- A match or a game with the official video as its main one and the re-stream first among its other videos. Content
-- whose video is no longer the old one is returned as it is.
CREATE FUNCTION pg_temp.official(content jsonb, old_url text, new_url text, label text) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $function$
    SELECT CASE WHEN content IS NULL OR content ->> 'sourceUrl' IS DISTINCT FROM old_url THEN content
                ELSE content || jsonb_build_object(
                    'sourceUrl', new_url,
                    'otherVideos', jsonb_build_array(jsonb_build_object('url', old_url, 'label', label))
                        || coalesce((SELECT jsonb_agg(link)
                                       FROM jsonb_array_elements(CASE WHEN jsonb_typeof(content -> 'otherVideos') = 'array'
                                                                      THEN content -> 'otherVideos' ELSE '[]'::jsonb END)
                                            AS other(link)
                                      WHERE link ->> 'url' NOT IN (old_url, new_url)), '[]'::jsonb))
           END;
$function$;

-- Only rows whose video is still the one the audit saw: what changes is decided once, before anything is written.
CREATE TEMP TABLE official_change ON COMMIT DROP AS
SELECT video.* FROM official_video video
  JOIN tournament.series row ON video.kind = 'series' AND row.id = video.id
 WHERE row.content ->> 'sourceUrl' = video.old_url
UNION ALL
SELECT video.* FROM official_video video
  JOIN tournament.game row ON video.kind = 'game' AND row.id = video.id
 WHERE row.content ->> 'sourceUrl' = video.old_url;

UPDATE tournament.series row
   SET content = pg_temp.official(row.content, change.old_url, change.new_url, change.label),
       version = row.version + 1
  FROM official_change change
 WHERE change.kind = 'series' AND row.id = change.id;

UPDATE tournament.game row
   SET content = pg_temp.official(row.content, change.old_url, change.new_url, change.label),
       version = row.version + 1
  FROM official_change change
 WHERE change.kind = 'game' AND row.id = change.id;

-- The frozen copy of a published game.
UPDATE tournament.game row
   SET published_snapshot = jsonb_set(row.published_snapshot, '{content}',
           pg_temp.official(row.published_snapshot -> 'content', change.old_url, change.new_url, change.label))
  FROM official_change change
 WHERE change.kind = 'game' AND row.id = change.id
   AND row.published_snapshot -> 'content' ->> 'sourceUrl' = change.old_url;

-- The series each published game keeps with it.
UPDATE tournament.game row
   SET published_snapshot = jsonb_set(row.published_snapshot, '{series}',
           pg_temp.official(row.published_snapshot -> 'series', change.old_url, change.new_url, change.label))
  FROM official_change change
 WHERE change.kind = 'series' AND row.series_id = change.id
   AND row.published_snapshot -> 'series' ->> 'sourceUrl' = change.old_url;

-- The series of a published plan, kept by id. A plan holds many of them, so each is written on its own: one UPDATE
-- joined to all of them would write only one series of each plan.
DO $block$
DECLARE
    change record;
BEGIN
    FOR change IN SELECT * FROM official_change WHERE kind = 'series' LOOP
        UPDATE tournament.competition_plan plan
           SET published_snapshot = jsonb_set(plan.published_snapshot, ARRAY['series', change.id::text],
                   pg_temp.official(plan.published_snapshot -> 'series' -> change.id::text, change.old_url,
                                    change.new_url, change.label))
         WHERE plan.published_snapshot -> 'series' -> change.id::text ->> 'sourceUrl' = change.old_url;
    END LOOP;
END
$block$;
