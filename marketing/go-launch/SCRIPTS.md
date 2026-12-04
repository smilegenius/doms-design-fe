# Smile Genius Go + Bulk Actions: lab launch kit

Audience: **labs only**. White theme throughout. British English voiceover (ElevenLabs **Lauren: Gentle, Clear & Reassuring**, voice id `j98abMrE0ALhypC19Bnz`, model `eleven_multilingual_v2`) with burned-in captions and an upbeat "Golden Hour Drive" style track (ElevenLabs Music, 116 BPM). Scene changes land on every other beat and taps land on the beat.

## Deliverables
| File | What |
|---|---|
| `dist/go-lab-app-whatsapp.mp4` | **Paid labs.** Go lab app video, 9:16, about 50 s |
| `dist/go-lab-preview.gif` | Paid-lab email preview, cut from that video |
| `dist/smile-genius-go-whatsapp.mp4` | **Free labs.** Go tour, 9:16 (1080×1920), about 69 s |
| `dist/bulk-actions-whatsapp.mp4` | Bulk Actions video, 16:9 web window (1920×1080), about 46 s |
| `dist/go-preview.gif` | Email preview from the real app screenshots: cases list → case → 3D scan (zoom, turn) |
| `dist/bulk-preview.gif` | Email preview (landscape): tick cases → one-zip download |
| `../../email-templates/go-launch-paid-labs.html` | Paid-lab email + 2 WhatsApp messages |
| `../../email-templates/go-launch-announcement.html` | Free-lab email + 2 WhatsApp messages |

Voiceover lines live in `vo.json` (captions follow the same lines); clips, music and its beat grid are in `vo/`. Real app screenshots (from Drive) and cut-outs are in `screens/`.

## Video 1: Smile Genius Go (lab side, 9:16)
Recorded from the Go prototype (`src/app/go`, `/go/lite/lab`). The 3D scan scene uses the real app's Files & scans sheet (`screens/files-scans.jpg`).
1. Hook card
2. Install: Safari → Share → Add to Home Screen
3. Sign in + allow notifications
4. Home: new work / to ship / overdue
5. Notification: new case from a practice
6. **3D scan**: Files & scans → zoom in → turn it round
7. Accept in two taps
8. Ship: courier + tracking
9. Activity / Comments
10. CTA card: install URL + QR

## Video 1b: Go lab app (paid labs, 9:16)
Recorded from `video/lab-app.html`, the lab app rebuilt in the real app's style (made-up cases). Lines are `lab` in `vo.json`.
1. Hook card
2. Dashboard: new cases, due this week, overdue
3. Tap New cases → list
4. Order form from the list (work, material, shade highlighted)
5. 3D scan from the list (zoom, turn)
6. Accept in one tap → "the clinic has been notified"
7. Change status → In Production
8. CTA card: install URL + QR

## Video 2: Bulk Actions (Lab Portal, 16:9)
Recorded from `video/portal.html`, the All Cases page rebuilt from the live app's screenshots (tabs, score column, bulk bar). Patients, practices and case IDs are made up.
1. Hook: "Monday morning. A pile of new cases, waiting."
2. Tick 4 cases → bulk bar
3. **Download files**: no dialog. The bar shows "Preparing order forms 0/4" → "Zipping files 4/4", then one zip, `Case_files_4_cases_<date>.zip`, with a `CaseID_Patient` folder per case (order form, Rx, STL scans, photos)
4. **Print order forms**: dialog (Order form · Cases with no original · Order) → order by delivery date → Save these choices for my lab → print preview
5. **Accept (4)** → pills turn Accepted → "4 cases accepted · each practice has been notified"
6. CTA card

## Re-rendering
Needs the Go dev server on 5173 (`npm run dev`), Google Chrome, ffmpeg, and a folder with `playwright` + `qrcode` installed (`REC_DIR`). The Bulk video needs no server.
```bash
cd marketing/go-launch/video
export REC_DIR=… OUT_DIR=… VO_DIR="$PWD/../vo" MUSIC="$PWD/../vo/music.mp3"
node record-go.mjs && node build.mjs go ../dist/smile-genius-go-whatsapp.mp4
node record-lab.mjs && node build.mjs lab ../dist/go-lab-app-whatsapp.mp4
node record-clinic.mjs && node build.mjs clinic ../dist/go-clinic-whatsapp.mp4      # practices: dentists + reception
node record-groups.mjs && node build.mjs groups ../dist/go-groups-outcomes.mp4     # nurture groups: outcomes only
node record-bulk.mjs && SIZE=1920x1080 node build.mjs bulk ../dist/bulk-actions-whatsapp.mp4
PLAY="$PWD/../screens/play.png" node gif-go.mjs ../dist/go-preview.gif
```
Scene timing follows each voice clip's length, snapped to the music's beat grid (`vo/music-beats.json`, made with librosa). If you change the music, regenerate the beat grid.

## Release library
Emails, WhatsApp messages and Other Assets for each release live in `marketing/releases/<release>/<audience>/<feature>/`. The team page is built from `marketing/releases/manifest.json` with `node marketing/releases/build-page.mjs`, then published with `site/files.json` as its files. The clinic video's "Add files" sheet is drawn in the recorder (`record-clinic.mjs`), not in the app.
