# Free 3D bodies, rigs and fight motion

Asked for on 2026-12-24: strong open or community 3D reference and models for rigging anthropomorphic and human characters, preferring fight scenes, martial combat and wrestling.

Everything here was read on the web only. Nothing was downloaded or opened. "Checked" means the licence was read on the project's own page, or on the page named. Read the licence file in each download before using it.

## Short answer

1. **Strikes, kicks, swords, hit reactions:** well covered, free, and fine in something you sell. Start with Quaternius and Ohio State's ACCAD.
2. **Bodies to rig:** Quaternius base characters and MPFB for people. For animal people, Big Buck Bunny's rabbit is the best open one I found.
3. **Wrestling and grappling:** nothing I found is free, two-person, and licensed for commercial use. It has to be made by hand from reference, or bought.

## Fight motion you can ship

| Source | What | Licence | Notes |
| --- | --- | --- | --- |
| [Quaternius Universal Animation Library 1](https://quaternius.itch.io/universal-animation-library) and [2](https://quaternius.itch.io/universal-animation-library-2) | Free tiers of about 45 and 42 clips: hooks, sword combos split into strike and recovery, knockback, dashes, slides, locomotion | CC0 (checked) | One humanoid skeleton for all of it, FBX and GLB. The .blend with the rig is $14.99 or more each |
| [ACCAD Open Motion Project](https://accad.osu.edu/research/motion-lab/system-data) | Real martial artist: 21 kicks, 15 punches, 15 stances, 22 walks and turns, and an extended set | CC BY 3.0, credit needed (checked) | C3D markers, which need solving to a skeleton. [KinemIQ](https://kinemiq.app/free-fighting-animations/) offers fight clips built from it as FBX, GLB and BVH |
| [CMU motion capture](https://mocap.cs.cmu.edu/resources.php) | Boxing (13_17, 13_18, 14_01 to 14_03, 15_13, 17_10), karate forms (135_01 to 135_11), punches and kicks (144) and [two-person takes](https://github.com/una-dinosauria/cmu-mocap/blob/master/cmu-mocap-index-text.txt) (18 to 23), which are pulling and playing, not fighting | Free in a product; the files themselves may not be resold ([per 4TU](https://data.4tu.nl/datasets/0448aab2-3332-449f-a8e2-d208cb58c7df)) | Old capture, needs cleaning |
| [Rokoko, 13 free fight animations](https://www.rokoko.com/resources/rokoko-mocap-13-free-fight-animations) | Suit capture with fingers | "Personal to commercial use" (checked), no named licence | FBX. Treat as not for passing on as files |
| [Motifect martial arts pack](https://motifect.itch.io/motifect-martial-arts-motion-pack) | 40 clips that name karate, kung fu, taekwondo, wrestling and grappling | "Free for personal and commercial use in your games" (checked), no named licence | Made by AI from text, one person each. Look closely at feet and contact before relying on it |
| [Mixamo](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775) | The widest set of fight moves | Fine inside a game; raw files may not be passed on | Never in a shared kit or a public repo |

## Wrestling and grappling

- **Reference to look at, not to ship:** [Harmony4D](https://jyuntins.github.io/harmony4d/) is the best match by far: grappling, MMA, karate and fencing filmed from many sides, with both bodies in 3D ([copy on Hugging Face](https://huggingface.co/datasets/Voxel51/Harmony4D), 54 GB). It states no licence for the data, so ask its authors before building anything on it.
- [InterHuman](https://tr3e.github.io/intergen-page/) has two-person boxing and fighting but is non-commercial. [DuoBox](https://github.com/zju3dv/ready_to_react) is two-person boxing, on request; its terms are not confirmed.
- [Kyokushin karate](https://pmc.ncbi.nlm.nih.gov/articles/7813879) has 3,229 kicks and punches, some with an attacker and a defender both captured. I could not confirm the licence of the data.
- **To buy:** [Paired Suplex Wrestling Animations](https://www.fab.com/listings/16dc7f2d-eac7-4c6e-9045-4ac0cdf19d70?lang=en) has 12 paired moves, sold for Unreal; [Grab and Throw Takedown](https://www.fab.com/listings/23c75ad8-7c73-4e5d-bb62-18d0e01e5585?lang=en) is another. Read the terms for use outside Unreal.
- **To make:** key both fighters in one Blender scene, with one shared root and hand grips that can be switched on and off. Export one clip per fighter on the same clock.

## Bodies and rigs

| Source | What | Licence | Notes |
| --- | --- | --- | --- |
| [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | Six people: heroic, regular and teen builds | CC0 (checked) | Same skeleton as the animations above, about 13k triangles. Part is free |
| [MPFB](https://extensions.blender.org/add-ons/mpfb/) (MakeHuman in Blender) | Any human build, with Rigify or game rigs | Add-on is GPL 3; what it makes is described as CC0, not confirmed on that page | Good for giving fighters different heights and weights |
| [Bunny from Big Buck Bunny, v2](https://studio.blender.org/characters/5d4046ba8bcf3aae3bb20ff7/v2/) | A heavy rabbit on two legs, film quality | CC BY (checked) | Rig made for Blender 3.4. [Rinky](https://studio.blender.org/characters/5d40627f3af7a2c809f7aab3/v2/) the squirrel is there too, licence not shown |
| [Rex](https://studio.blender.org/characters/rex/v1/), [Critter](https://studio.blender.org/characters/critter/), [Storm](https://studio.blender.org/characters/storm) | A dog, a creature and a boy, with modern face and body controls | CC BY (checked) | Critter and Storm need Blender 5.0 or later. Rex needs 3.3 to 3.6 |
| [Bipedal cat](https://sketchfab.com/3d-models/bipedal-cat-rigged-and-animated-0ca48b993335464d8ceeab27a75c4984) | Low poly cat on two legs, five clips | CC BY 4.0 (checked) | Fine as a stand-in |
| [Anthro wolf, fox, cat](https://blendswap.com/blend/19859) | Three rigged animal people | CC0 (checked) | The page says the bodies are anatomically explicit, so I left it out |

## Tools

- [Mesh2Motion](https://mesh2motion.org/): puts a skeleton and about 170 clips on your own mesh, in the browser. Human, fox, bird, dragon and more. MIT code, CC0 art (checked).
- [SkinTokens](https://github.com/VAST-AI-Research/SkinTokens), the follow-up to UniRig: guesses a skeleton for odd bodies with ears and tails. MIT (checked). Needs an NVIDIA card with 14 GB.
- [Kimodo](https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1): motion from text, up to 10 seconds, one person. NVIDIA says it is ready for commercial use.
- [GEM-X](https://huggingface.co/nvidia/GEM-X): motion from an ordinary video, one person at a time. NVIDIA says it is ready for commercial use. Two people holding each other is still a hard case for every tool I read about.

## Leave alone for anything commercial

AMASS and SMPL bodies, InterHuman and Inter-X: research or non-commercial terms. [BONES-SEED](https://bones.studio/info/seed-license) allows small companies, but forbids passing the files on or training motion generators, and has only 20 martial arts clips.

## How I would use it

1. Make the Quaternius skeleton the common one. Everything is retargeted to it once, and every project reads the same clips.
2. Give animal people the same skeleton plus three extra chains: tail, ears and jaw. Fight clips then work on them unchanged.
3. Fill the strike library from Quaternius and ACCAD. Mark each clip with the frame that lands, so hit-stop, sound and camera shake come for free.
4. Build five paired grapples by hand: lock-up, hip throw, suplex, takedown, pin.
5. For painted characters, pose the 3D body, render it as a plain clay guide, and paint over it. The 3D body never appears in the game.
