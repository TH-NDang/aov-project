/**
 * The pictures of the settings page, by the name a setting gives them (`SettingPicture.art`): the address of each
 * picture uploaded to Media. Pictures are game screenshots, so they live in Media like every other public image, never
 * in the repository. Every picture a setting names has its address here, which a test holds, so a new picture goes
 * to Media before a setting names it.
 */
const ASSETS = "https://img.athahub.com/assets"

export const SETTING_ART: Readonly<Record<string, string>> = {
  "aim-anchor-finger": `${ASSETS}/2138d6df-11f6-4209-a53a-42a71f0c980a/70131b77-175b-4ca6-8661-90f67830db0f.jpg`,
  "aim-anchor-manual": `${ASSETS}/3e6b21a2-fdbf-4a4b-b8b6-7b2cc88d9d07/6bea138d-c13a-43ae-8f15-424e1ed34b5b.jpg`,
  "attack-mode-auto": `${ASSETS}/fe1666a9-f510-4a1a-aa91-ea693da40105/1daa3448-85a7-42b4-9dd2-bc35b5ba5a9a.jpg`,
  "attack-mode-minion-tower": `${ASSETS}/9a9ef39c-dce8-43e8-ba50-e3ebd895b101/7ec13d6f-a226-4db6-89d0-3b0d7a0abfe4.jpg`,
  "attack-mode-pick": `${ASSETS}/1839c631-b321-407b-9694-047448141f3c/501d87f1-1936-4282-8aea-b2a270f97c44.jpg`,
  "brightness-bright": `${ASSETS}/2368f7f0-65d6-4472-9f12-516bdd6d49cf/c3355884-6907-4f3e-82a2-f0ca263f7e7f.jpg`,
  "brightness-dark": `${ASSETS}/a87ed10c-b806-45d7-99aa-fe2ce698fc3a/998caec1-7268-4bc6-90a4-08a0b186f235.jpg`,
  "button-layout": `${ASSETS}/af5925a4-9766-4836-9e50-a8b080bb7a4d/b1cc4671-f16a-4426-a9da-e30e8bc11246.jpg`,
  "camera-far": `${ASSETS}/9918a082-ebed-480b-8a66-a2c2bcd7ec79/f0da0add-49ea-451c-9a92-c587b3ec55ce.jpg`,
  "camera-follow-aim-off": `${ASSETS}/bd3a61fb-7ea6-4770-ac92-be2888c85a19/04920c77-d943-449a-a16a-35fecb300870.jpg`,
  "camera-follow-aim-on": `${ASSETS}/2babd093-de50-4052-bc5f-feee18695032/efb60726-d97b-48a9-9e7e-87198aec26dd.jpg`,
  "camera-frame": `${ASSETS}/b1ff5e94-150a-4aeb-9b51-254686f7002b/2e3790e8-465b-41cd-b253-45bf46e42e8e.jpg`,
  "camera-frame-off": `${ASSETS}/fa6a6ef7-2d5c-40ae-a358-4b767a26a2a0/251ddf0b-8d3f-44e5-9ae4-8ba44600f5a5.jpg`,
  "camera-near": `${ASSETS}/b17a465e-4d30-4a12-bcc1-c697992ab373/9a5bc24a-4268-4b68-9957-1c94fc982fc7.jpg`,
  "cancel-area": `${ASSETS}/8069c22f-fe2f-48af-9fe8-51000f2ec71b/e9b78c01-0441-4abb-b05b-4c6aae80170d.jpg`,
  "cancel-distance": `${ASSETS}/4ee98139-6aee-458a-ac38-7c1807f1b430/36a5aa1d-c056-465d-991a-942e51cca2f0.jpg`,
  "collision-1": `${ASSETS}/afc48ab0-6378-4bd1-a5fc-c9660bb6c3e3/36f82614-9a98-4fb2-bc66-57b2c451ed30.jpg`,
  "collision-2": `${ASSETS}/742871e5-f8ab-4741-9155-f4c0f2000e15/021f8d4e-2eed-456b-88f4-3813d8903931.jpg`,
  "enemy-edge-off": `${ASSETS}/118db573-17e3-4946-aa75-286966328323/6ed3f8d5-2747-41d6-85ce-934d2c0cab9f.jpg`,
  "enemy-edge-on": `${ASSETS}/498b6a9a-418c-4eb6-8b25-ca42f7c38cc2/a1849173-5055-4c3d-9d02-73b21eb9461a.jpg`,
  "graphics-battle-high": `${ASSETS}/34bdc934-8857-4570-a66a-4f5eb26422f4/4f8f24d4-b357-435b-b9a1-47dd36f196b9.jpg`,
  "graphics-battle-smooth": `${ASSETS}/0018911d-d8ec-4bbe-9735-644917b04edc/2ac6a673-cc2d-4a0a-9c75-35c82c3fe152.jpg`,
  "graphics-quality": `${ASSETS}/7c76b324-fb61-4b46-a9e7-30e779f83e88/e4091559-5a7b-462c-8cad-80b5f8ea7507.jpg`,
  "graphics-quality-scene": `${ASSETS}/5055a6f6-e3bb-48a1-8258-71012ddff285/aae9eaa3-c4b3-4046-be2d-19c114e6051a.jpg`,
  "graphics-smooth": `${ASSETS}/00c13843-3490-4798-af5a-8160091d2344/483ac016-212b-41eb-aa50-bd15648fe6ed.jpg`,
  "graphics-smooth-scene": `${ASSETS}/1f45b0b0-dcca-4499-bb55-ca9b7458fb03/2098ebbb-4020-4d9b-956f-d2e52819b225.jpg`,
  "item-panel-left": `${ASSETS}/b0840ebb-8b1e-4177-8e20-9657308e091a/774af8e2-dfbc-43ee-a4b2-6cbbad71a84d.jpg`,
  "item-panel-right": `${ASSETS}/21aac156-18b8-45d6-8380-b04807a43b82/048fa9e5-dd47-4cd8-b849-2f4a7097f7ae.jpg`,
  "joystick-fixed": `${ASSETS}/4352ce05-4c99-4c65-b211-82a1488119be/0f2f9163-de36-4722-a338-364d496a07fc.jpg`,
  "joystick-follow": `${ASSETS}/cb9f7245-25c9-4cf6-b133-529edc7c1b28/46d7eb01-46d8-4fe9-bd6b-51a93491c281.jpg`,
  "minimap-zoom-left": `${ASSETS}/270b9984-b8b2-4454-859c-b2a70fabe8e4/2c0b7d20-cc54-442c-9c89-7c109111942d.jpg`,
  "minimap-zoom-right": `${ASSETS}/e6c69485-b452-4910-a34b-5802d0af8a08/5fc806cb-b82c-4a70-bd3f-f5154463467f.jpg`,
  "outline-off": `${ASSETS}/3d87fd0d-470e-4701-bb44-ea462e78ddb3/4d150450-73bd-4995-9d41-660a0ae3fd73.jpg`,
  "outline-on": `${ASSETS}/27b4db95-c9ea-4fdd-8f5f-b7c44fad3e05/366e4ebc-def4-4c29-8dd9-8ba863428a50.jpg`,
  "ping-wheel": `${ASSETS}/33664b62-d839-403d-9fad-9206e452834c/f58183b4-de43-4e61-a233-ef6ed3eb48fa.jpg`,
  "precise-attack": `${ASSETS}/1a632857-8ab1-4d84-89ce-f5f52574e7d6/0a5c0b7b-4f43-43e9-95ef-f0ebc0db34b5.jpg`,
  "quick-chat-wheel": `${ASSETS}/f8b82005-a91a-4bb0-b5af-f7b363c9293f/4d1a720d-5db2-4f4c-b16f-a680219ae3b3.jpg`,
  "quick-emote-wheel": `${ASSETS}/a885b057-1cca-422b-80f4-fcf2c904787d/88bda5b1-fcc8-4e61-bac2-aa86c5bd6a20.jpg`,
  "shop-left": `${ASSETS}/db3bff78-9634-4668-9156-4043d193d560/a7673369-4ec0-4262-9d92-33722e521925.jpg`,
  "shop-right": `${ASSETS}/0e473331-fc74-46b0-a107-30308617a937/6d19dab4-306b-4814-8263-9342121c85e6.jpg`,
  "skill-portraits": `${ASSETS}/623e1ba7-9d94-4702-9f84-b1473e426d8d/0ee26342-48b6-4a31-82ee-b94698394a0c.jpg`,
  "skill-portraits-off": `${ASSETS}/f1fe9602-1b26-43ce-86b5-2f5618ec7cb0/004a6052-3165-4564-83bb-4ea45e710b81.jpg`,
  "target-default": `${ASSETS}/34bbdcdf-cb72-4964-853b-f402a436355a/288e0544-2273-468f-830e-0a2decf12bfe.jpg`,
  "target-lock-ring": `${ASSETS}/4390ddb4-191d-4a52-96b6-cb1c7db7b4b5/bf15f5ff-8d17-4795-901d-18d5b921c29a.jpg`,
  "target-marker-hide": `${ASSETS}/1dd3d022-ca90-4381-b990-e1624150b347/85239f94-5808-4917-8cb8-cb31537b82eb.jpg`,
  "target-marker-show": `${ASSETS}/94e49775-4bb8-48d8-9074-ceaedb9e6a28/1bbf212e-2f53-4bab-98e6-81ff41718e51.jpg`,
  "target-stats": `${ASSETS}/780e42a9-c4ee-4949-a415-05fc8830fef4/8338b40a-3df0-4b56-980b-d8f1f9a32911.jpg`,
  "target-stats-off": `${ASSETS}/cbde7a78-c532-4a67-bee3-85de2747549f/4fed550f-679b-47a4-8ca2-60272360943b.jpg`,
  "target-tap-hero": `${ASSETS}/5e0f5f9b-059e-4b55-99c7-a162485dcdd3/150bf48c-9f85-4877-bc46-e1170568254c.jpg`,
  "wifi-4g": `${ASSETS}/97991c6a-5d81-41d7-bdaf-1bd91e442862/1eb50753-7d8f-4e67-80e7-e73e1f71a1a3.jpg`,
}

export const settingArt = (art: string): string | undefined => SETTING_ART[art]
