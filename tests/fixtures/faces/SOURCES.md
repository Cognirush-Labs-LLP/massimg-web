# Face detection fixtures

Every image is in the public domain, from Wikimedia Commons, and shows adults only. Each was
downscaled (and cropped where noted) and re-encoded as JPEG at quality 75.

| File             | Source                                                                                                                                                  | Author                 | Licence       | Changes                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------- | ----------------------------------------------- |
| `crew-group.jpg` | [Artemis 2 Crew Portrait](https://commons.wikimedia.org/wiki/File:Artemis_2_Crew_Portrait.jpg)                                                          | Josh Valcarcel / NASA  | Public domain | Scaled to 1024 px                               |
| `profile.jpg`    | [Henry W. Poor, portrait photograph in profile](https://commons.wikimedia.org/wiki/File:Henry_W._Poor,_portrait_photograph_in_profile,_facing_left.jpg) | George G. Rockwood     | Public domain | Scaled to 1024 px                               |
| `crowd.jpg`      | [Bidders and Spectators Fill the Stands](<https://commons.wikimedia.org/wiki/File:Bidders_and_Spectators_Fill_the_Stands_(6901934480).jpg>)             | USFWS Mountain Prairie | Public domain | Scaled to 1024 px, then cropped to adults only  |
| `close-up.jpg`   | [Jonny Kim official portrait](https://commons.wikimedia.org/wiki/File:Jonny_Kim_official_portrait.jpg)                                                  | Bill Stafford / NASA   | Public domain | Scaled to 1024 px, then cropped inside the face |
| `no-faces.jpg`   | [Group of people walking down the street](https://commons.wikimedia.org/wiki/File:Group_of_people_walking_down_the_street.jpg)                          | Luke                   | Public domain | Scaled to 640 px; shows bodies but no faces     |

`expected.json` lists, per image, the faces that must be found (boxes in pixels of the committed
file) and how many further detections are tolerated. The boxes were produced by the detector and
each was checked by eye; a detection counts as finding a face at an intersection over union of 0.3
or more, except `close-up.jpg`: its face overfills the frame, and its stricter `minIou` checks
that the box still covers the whole face rather than sliding off it.
