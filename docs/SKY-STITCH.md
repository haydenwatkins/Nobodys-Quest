# Patchling’s Quest · The Sky Stitch

A fresh, self-contained opening at `sky/` with no save migration. Each session begins in a harbor at sunset. A gust carries away the spark in Pip’s wooden dragon. Follow the spark, pick up a wind feather and transform into Kitefox. Give this shape a whole journey to shine. Hold to spread the coat, ride flower updrafts up to floating meadows, then glide across. Keep the lower route safe and every miss recoverable. Three cloud lambs join the player on contact. Three optional brooches reward exploration and appear in the ending.

The enormous cloud ram Nimbus is a worried parent. Reunite the family by tickling Nimbus’s nose with the dandelion and riding the sneeze with the lambs. A restored spark wakes Thimble. Take a playable flight back to the harbor, collect optional lights and see the family reunited above a transformed home. Finish even if every flight light is missed. Offer a replay. Use a visual lead, short directions, no automatic quest list and no required timed reading. Keep sound optional.

Verify using the playable simulation, touch, keyboard and controller including the TV bridge, pause and restart, the public release and inspected layouts. Record the difference between browser checks and family play.

## Playing

Walk with the arrows or left stick. Hold Glide, Space or A as you pass through the wind flowers. To reach the brooch under the first island, step off the edge and let the coat fold. Look for another on a low island and one near a high updraft. Each colors a strand trailing behind Thimble on the flight home. The results show the brooches you found on this trip. Replay starts from the beginning.

At Nimbus, release Glide and hold Tickle through the sneeze. Once Thimble wakes, press again to fly. Hold to climb and release to glide. Pause with the pause button, Escape or Start to read the instructions again. The music button, M or Y toggles sound. The TV bridge is supported when present in a host.

## Verification

Run `node --test tools/test-sky-stitch.cjs`. Serve the repository root and run `node tools/check-sky-stitch.cjs http://127.0.0.1:8039/sky/ /tmp/sky-review` for the browser workflows. The optional final arguments select individual runs from `phone tv tablet keyboard pad`. The TV and gamepad states are simulated in Chromium. The game uses its normal animation clock. Check the shared artwork and flight with `node tools/check-thimble-flight.cjs http://127.0.0.1:8039/flight/ /tmp/flight-review`.

Review found that an early press could skip the spark. The flight prompt now waits for the whole reveal and needs a fresh press. The flight instructions remain available while paused. Controller sound has a visible Y hint. The two chapters share the dragon’s actual rendered position for the trail. Unknown browser test modes are rejected. These checks do not establish device performance, audible balance on a TV, or how children respond to the story.

Local checks on December 12, 2026 passed all eight journey cases and five complete Chromium routes through replay. The portrait tablet reached home with no lights. Phone, keyboard, TV bridge and standard controller runs collected lights. All three First Flight regression routes passed too. Inspected 79 chapter and 20 original flight views. The two standalone stories share art and flight motion. No original campaign runtime files changed.
