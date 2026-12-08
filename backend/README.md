# UR Recycling scanner backend

The FastAPI service accepts one photo and uses Gemini to report the likely object, materials, visible residue, and uncertainty. Apply verified recycling rules in a separate policy layer. A catalog match is a lookup hint. The API makes no bin assignment.

## Run on Windows

Open PowerShell and use the existing Python 3.14 virtual environment.

```powershell
Set-Location -LiteralPath 'C:\Users\earvi\OneDrive\Documents\UR-Recycling'
& .\backend\.venv\Scripts\python.exe --version
& .\backend\.venv\Scripts\python.exe -m pytest -q backend
```

If dependencies are missing, run `& .\backend\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt`.

### Configure your existing Gemini key

The default is `gemini-3.5-flash-lite`, which supports image input and structured text output. Google lists standard image input and text output on the free tier. Check the project linked to your key for its tier and quota before sending photos. Set `GEMINI_MODEL` to override the default with another model that supports both image input and structured output. [Google model documentation](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) · [Pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Project rate limits](https://aistudio.google.com/rate-limit)

For a local session, enter the key at the hidden prompt. This keeps it out of PowerShell history and off disk. The server inherits it from this PowerShell session.

```powershell
$scannerKey = Read-Host 'Paste your Gemini API key' -AsSecureString
$scannerKeyPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($scannerKey)
try {
    $env:GEMINI_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($scannerKeyPtr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($scannerKeyPtr)
    $scannerKey.Dispose()
}
```

For persistent local setup, you can instead copy `backend/.env.example` to `backend/.env` and fill in `GEMINI_API_KEY` using an editor. Skip the copy if the file already exists. This repository is under OneDrive, so prefer the session-only method if the key should stay off synced storage. The service reads its own `backend/.env` at startup. The presence of `GEMINI_API_KEY` in the Uvicorn process takes precedence over `backend/.env`, including an empty value. To use the file, clear the session variable with `Remove-Item Env:GEMINI_API_KEY -ErrorAction SilentlyContinue` before starting Uvicorn. This REST service reads `GEMINI_API_KEY` and sends it to Google in the `x-goog-api-key` header. Keep the key out of Swift, Expo, and shared logs. Verify the ignore rules with `git check-ignore -v backend/.env backend/.venv/Scripts/python.exe`.

Start the server in the same PowerShell window.

```powershell
& .\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

After stopping the server with Ctrl+C, remove the session key with `Remove-Item Env:GEMINI_API_KEY -ErrorAction SilentlyContinue`. Restart the server after changing the model or key.

If `/health` succeeds while `/scan` returns `upstream_unavailable`, the health check only confirms local configuration. During a Gemini 3.1 Flash-Lite capacity incident, `gemini-3.5-flash-lite` worked with the same recognition request and API key. To use it, set `GEMINI_MODEL=gemini-3.5-flash-lite` in `backend/.env`, clear any older PowerShell model override with `Remove-Item Env:GEMINI_MODEL -ErrorAction SilentlyContinue`, and restart Uvicorn. Confirm the model in `/health` and upload a test image to `/scan`. [Gemini pricing and free-tier availability](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)

### Test with a real image

Open a second PowerShell window. Use the repository’s bottle photo or replace `$photo` with a path to your own JPG, PNG, or WebP. The scan sends the prepared image to Google. Use photos suitable for sharing under the Gemini free-tier terms. [Gemini terms](https://ai.google.dev/gemini-api/terms)

```powershell
Set-Location -LiteralPath 'C:\Users\earvi\OneDrive\Documents\UR-Recycling'
curl.exe --fail-with-body 'http://127.0.0.1:8000/health'
$photo = 'UR Recycling\Assets.xcassets\glass-bottles.imageset\glass-bottles.jpg'
curl.exe --max-time 50 --fail-with-body -H 'X-Request-ID: local-test-0001' -F "image=@$photo" 'http://127.0.0.1:8000/scan'
```

`/health` should return `status: ok`, `gemini_configured: true`, and your model ID. It checks local configuration only. If you prefer Swagger, open `http://127.0.0.1:8000/docs`, expand **POST /scan**, click **Try it out**, select the image, and click **Execute**. Swagger needs the image only. A successful `/scan` should return HTTP 200, `source: gemini`, and `request_id: local-test-0001`. Inspect the observations and uncertainty as well as the item name. Try a single item, a photo with visible food residue, a composite carton, a blurry image, and a recognizable out-of-catalog item such as a ceramic mug.

## HTTP contract

- `GET /health` returns process status, the configured model, whether a key is present, and the image retention mode.
- `POST /scan` accepts `multipart/form-data` with one file in `image`. The server accepts still JPEG, PNG, and WebP up to 6,000,000 bytes and 24 megapixels. Convert HEIC to JPEG in the client. The server applies EXIF orientation, strips metadata, and sends a JPEG with a longest edge of up to 1280 pixels. The backend keeps no photo record. Multipart handling may use a temporary file during the request.
- An optional `X-Request-ID` containing 8–64 letters, digits, or hyphens is echoed as `request_id`. The server generates an ID when the header is absent or invalid.
- A successful response contains `item_name`, `primary_material`, `additional_materials`, `catalog_material_id`, `identification_status`, `contamination_status`, `contamination_note`, `visible_observations`, `requires_clarification`, `follow_up_questions`, `uncertainty_reason`, `policy_note`, `request_id`, and `source`.
- `identification_status` is `identified`, `needs_clarification`, `unknown`, `multiple_objects`, or `unsupported`. A substantial mixed item uses `primary_material: mixed`, `needs_clarification`, and a null `catalog_material_id`. The catalog lists plastic, aluminum, cardboard, glass, paper, and steel. `unsupported` means outside this catalog.
- `contamination_status` is `visible`, `none_visible`, `unknown`, or `not_applicable`. `none_visible` describes what the photo shows. Hidden residue can still be present.
- Error bodies use `detail.error`, `detail.code`, and `detail.request_id`. Handle `400` or `422` as unreadable images or invalid submissions, `408` as an upload timeout, `413` as size or pixel-limit rejection, `429` as quota or local throttling, and `504` as a Gemini deadline. For `502` and `503`, check `detail.code` for causes such as `missing_api_key`, `invalid_api_key`, `unknown_model`, or `upstream_unavailable`. A `503 invalid_api_key_header` means the local value contains characters that cannot travel safely in the header. A `502 invalid_api_key` means Google rejected the credentials or their permissions.

The upload deadline is 15 seconds. The Gemini deadline is 25 seconds including retry time. This service has a local, process-wide limit of 15 scan requests per minute sent to the analyzer. Your Gemini project can impose a lower limit. The generated API schema is available at `/docs` while the server runs.

## Connect a mobile client

For local access from a phone or emulator, start the same Uvicorn command with `--host 0.0.0.0`. Use `ipconfig` to find the Windows Wi-Fi IPv4 address and set the mobile base URL to `http://<windows-ip>:8000`. Use the same trusted network and allow TCP 8000 on the Windows private firewall profile if prompted. The standard Android Emulator can also reach the Windows host at `http://10.0.2.2:8000`. A simulator on a separate Mac should use the Windows LAN address. Use HTTPS for distributed builds and put authentication and shared rate limits in front of a public deployment.

### SwiftUI

Use the existing `ImagePrep.jpeg(from:)`, `LiveScanAPIClient`, and `ScanAnalysis` in the existing scanner files. Set `SCANNER_BACKEND_URL` in the Xcode run scheme or save the URL under `scannerBackendURL` in `UserDefaults` via the app’s configuration. A saved URL takes precedence. If the local iOS build blocks HTTP or asks for local network access, configure a development-only App Transport Security exception as needed and grant local network access. Use the same client with an HTTPS backend for release builds.

```swift
guard let data = ImagePrep.jpeg(from: photo) else { return }
let result = try await LiveScanAPIClient().scan(jpegData: data, requestID: UUID())
```

### React Native with Expo

In the Expo project, run `npx expo install expo-file-system`. Set `EXPO_PUBLIC_SCANNER_BACKEND_URL` to the backend URL in the Expo project's local environment. Values with the `EXPO_PUBLIC_` prefix are bundled into the app. Use it for the server URL and keep `GEMINI_API_KEY` on the backend. Pass a local JPEG, PNG, or WebP URI from the camera or picker to the function below. Let `fetch` add the multipart boundary. [Expo file uploads](https://docs.expo.dev/versions/latest/sdk/filesystem/#uploading-files-using-expofetch) · [Expo environment variables](https://docs.expo.dev/guides/environment-variables/)

```ts
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';

export async function scanPhoto(uri: string) {
  const base = process.env.EXPO_PUBLIC_SCANNER_BACKEND_URL;
  if (!base) throw new Error('Set EXPO_PUBLIC_SCANNER_BACKEND_URL');
  const body = new FormData();
  body.append('image', new File(uri));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(new URL('/scan', base), {
      method: 'POST',
      body,
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.detail?.error ?? 'Scan failed');
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}
```

This example targets Expo on iOS and Android. If Expo web is added later, route requests through the same origin or configure explicit CORS origins for the web client.
