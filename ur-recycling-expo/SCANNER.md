# UR Recycling item scanner

## Run on Windows and iPhone

Use an iPhone running an Expo Go release that supports SDK 58. Connect the iPhone and laptop to the same trusted Wi-Fi network. Run `ipconfig` and note the IPv4 address under the active wireless adapter.

### PowerShell terminal 1 · FastAPI

```powershell
Set-Location -LiteralPath 'C:\Users\earvi\OneDrive\Documents\UR-Recycling'
& .\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000
```

Start the command in the PowerShell session where you loaded your Gemini key, or use the existing ignored backend `.env`. For a session-only key, follow the secure prompt in the [backend guide](../backend/README.md#configure-your-existing-gemini-key) before starting Uvicorn. The Expo app needs the server address only.

### PowerShell terminal 2 · Expo

```powershell
Set-Location -LiteralPath 'C:\Users\earvi\OneDrive\Documents\UR-Recycling\ur-recycling-expo'
$scannerLanIp = Read-Host 'Enter the Windows Wi-Fi IPv4 address shown by ipconfig'
$env:EXPO_PUBLIC_SCANNER_BACKEND_URL = "http://${scannerLanIp}:8000"
npx.cmd expo start --go --lan --clear
```

Run `npm.cmd ci` from the Expo directory first if dependencies are missing. For a persistent URL, set `EXPO_PUBLIC_SCANNER_BACKEND_URL=http://YOUR_WINDOWS_IP:8000` in the ignored Expo `.env.local` and restart Metro. Replace the placeholder with the laptop address. An inherited environment variable takes precedence. Expo makes the URL public in the app bundle.

### First scan

1. Open `http://YOUR_WINDOWS_IP:8000/health` in Safari on the iPhone. Confirm `status` is `ok` and `gemini_configured` is `true`.
2. Open the Expo QR code with the iPhone Camera and launch it in Expo Go. Grant Expo Go local-network and camera access when prompted.
3. Tap **Scan**, read the photo-sharing disclosure, and choose **Continue to scanner**. Place one item in the frame before the seven-second countdown ends. To control timing, tap the timer switch and use the shutter.
4. Check the result photo and material. Answer any follow-up questions. Confirm **See More** opens the matching material page when available, and **Ask Chatbot** opens an editable draft in the existing composer. Chat sends the draft only when you tap Send.
5. Choose **Scan Again**, then use the photo library button to try a different image. Try flashlight in low light and switch tabs during a scan to verify the old result does not open later.

### Connection troubleshooting

- If Safari cannot open health, confirm Uvicorn is bound to `0.0.0.0:8000` and that the Expo URL uses the laptop's Wi-Fi address. On the phone, localhost means the phone itself.
- Allow Expo Go local network access in iPhone Settings. Camera and photo access are separate privacy controls.
- Allow inbound TCP 8000 from the local subnet on the Windows **Private** firewall profile. If Expo cannot load its QR link, allow Node.js or Metro's port (usually 8081) on the same profile. Follow school or workplace firewall rules.
- Guest, campus, and corporate Wi-Fi can isolate clients even when both devices join the same network. Try a trusted network where the iPhone and Windows PC can reach one another. An Expo tunnel can serve Metro, but the scanner backend still needs its own reachable address.
- If health works and scan fails, check the friendly error and the backend response. Quota exhaustion pauses automatic capture. Wait before attempting another scan and check the Gemini project quota if it persists. If native cleartext HTTP is blocked, use a reachable HTTPS backend. Distributed builds should use authenticated HTTPS rather than exposing the development server.

## Architecture and policy

- Expo measures the camera preview and guide in the scanner's layout. `scanCrop.ts` reverses the preview's centered aspect-fill transform on the oriented image grid and rounds inward. `useItemScanner.ts` crops camera images before resizing the longest edge to at most 1280 pixels and saving a JPEG. Library photos use the entire selected image. The prepared image is what the result sheet displays and what the API receives. The raw camera file is deleted after preparation and the prepared cache file is cleared on rescan or leaving the scanner. The OS may keep its own picker copy.
- Expo processes camera image orientation and enables responsive capture on iOS inside the portrait app. Camera alignment assumes the native preview and still capture use compatible fields of view. Verify the crop on the demo phone, including both landscape holds with the portrait UI and upright capture. Lens behavior and device-specific rotation can affect alignment.
- Auto scan takes one photo seven seconds after the preview is ready. Toggle Auto off for manual testing. Cancelling or leaving the scan aborts the client request and discards late responses. An image already delivered to the server can still consume quota.
- FastAPI sends the photo to Gemini for recognition. The existing `catalog_material_id` and string `follow_up_questions` remain for older clients. Special matches use an optional `special_catalog_id`. The Expo app also recognizes special names from older servers. There is one photo upload per capture and no model request for clarification.
- `scannerGuidance.ts` maps recognizable item types to campus rules. The result sheet displays the disposal destination, preparation and contamination instructions first. The app uses typed yes/no, multiple-choice, free-text and retake prompts. A material answer resolves material only. The user can confirm the item is clean, or enter a short item description that matches a verified rule. Unmatched descriptions lead to a rescan or catalog lookup.
- The policy distinguishes Trash, Containers, Paper and Cardboard, Special Disposal, and Clarification Needed. Ordinary disposable napkins, paper towels, tissues, snack wrappers, foam foodware, and excluded single-use plastics go in Trash. An ordinary recyclable that cannot be cleaned also goes in Trash. Follow posted compost instructions where they explicitly accept the item. A single bonded package stays whole. Separate objects trigger a one-item rescan. Unknown items and items with signs of hazardous contents or dedicated collection do not get an ordinary-trash fallback. [UR What to Recycle](https://www.rochester.edu/sustainability/take-action/recycling/what/) and [Graduate Housing Living Guide](https://www.rochester.edu/reslife/assets/pdf/graduate-housing/graduate-housing-living-guide.pdf#page=6)
- The scanner sends accepted clean plastic forms, glass food and drink containers, metal items and eligible cups and cartons to Containers. Clean eligible paper and flattened cardboard go to Paper and Cardboard. The posted bin label takes precedence over the representative app photos. Contamination or an excluded shape can change the recommendation. The University gives separate instructions for rechargeable and lithium-ion batteries and for printer cartridges. For a non-rechargeable lithium battery or an unreadable chemistry label, confirm handling with Environmental Compliance at (585) 275-2056. [UR What to Recycle](https://www.rochester.edu/sustainability/take-action/recycling/what/) and [UR Where to Recycle](https://www.rochester.edu/sustainability/take-action/recycling/where/)
- **See More** opens the existing catalog detail using its material ID. **Browse Catalog** opens the index when the scanner has no material match. **Ask Chatbot** hands off an editable text draft. Photos stay in the scanner flow.
- Mai's existing chatbot has a separate OpenAI configuration. This checkout had no `EXPO_PUBLIC_OPENAI_API_KEY` in the Expo environment or local env files during validation. Failed sends restore the draft. Mai should verify the deployed OpenAI endpoint, credential, model and quota. Expo embeds public variables in the bundle, so any shared deployment should keep provider credentials on a server. The scanner's Gemini key cannot configure chat.

## Validation

From the repository root:

```powershell
$scannerTestTemp = Join-Path $PWD ('backend/.pytest_cache/scan-' + [guid]::NewGuid())
& .\backend\.venv\Scripts\python.exe -m pytest -q backend --basetemp $scannerTestTemp
Set-Location ur-recycling-expo
node --test scanner.test.mjs
npx.cmd tsc --noEmit
npx.cmd expo lint
npx.cmd expo-doctor
npx.cmd expo export --platform all --no-bytecode --output-dir "$env:TEMP/ur-recycling-scanner-js"
```

The JavaScript export checks iOS, Android and web bundles. The camera workflow targets native Expo Go. Browser uploads would need a web transport adapter and backend CORS configuration.

## Physical iPhone checklist

1. Disable Auto. Put a paper plate inside the guides and a distinct object immediately outside each edge. Compare the result photo against the preview. Repeat upright and with the phone held sideways. Enable Auto and verify the same crop after one countdown.
2. Import a photo with items at its edges. Confirm the library disclosure and that the analyzed photo includes the whole image.
3. Scan a clean bottle and a dirty container. Confirm the bin photo and preparation. Answer the residue question before and after cleaning. Scan an ambiguous cup or bottle, then check that a material choice leaves any contamination question open.
4. Scan a labeled lithium-ion battery, a battery with an unreadable label, and an ink or toner cartridge. Check drop-off instructions and both **See More** destinations. Use a blurry or multi-item photo to check the fallback actions.
5. Use a small display with large text and VoiceOver. Scroll through guidance and open the chatbot draft. Check that Send returns a reply in Mai's configured environment or shows an error and preserves the text.

### Measure the 80% identification requirement

Prepare a held-out set before scanning. Use at least 60 recognizable single-item photos with at least ten for each of plastic, aluminum, cardboard, glass, paper, and steel. Use different physical items and include clean and visibly contaminated versions, multiple lighting conditions, and different orientations. Keep a second set of at least 30 photos split among composites, multiple objects, unsupported items, and blurry or obscured items.

Assign each photo a test ID and record its expected item label or accepted synonyms, material, identification status, and visible residue before testing. Use the iPhone app and the live Gemini backend. Record app build, device, camera or picker, model ID, expected and returned fields, response time, whether a bin was shown, and any error. Test each held-out image once for the scored run. Keep retests in a separate column. Run in small batches within the server and Google quotas.

For the primary score use correct item **and** material on the first attempt divided by all recognizable single-item trials. Count wrong labels, avoidable abstentions, and requests without a result as misses. The threshold is at least 48 out of 60. Also report coverage and per-material scores. For the challenge set, record whether the scanner asked for clarification or abstained appropriately and count incorrect bin suggestions separately. Check that visible contamination never produces an unconditional bin recommendation. Publish counts and examples of failures alongside the percentage.

For interaction testing, also exercise denied and restored permissions, switching tabs during countdown and analysis, locking the phone, cancelling the picker, missing Wi-Fi, slow requests, and quota exhaustion. Confirm one request per capture using request IDs in backend logs. Repeat with VoiceOver and a large text size on a small iPhone display.
