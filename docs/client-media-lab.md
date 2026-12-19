# Browser-first media lab

Open `frontend/client-media-lab.html` via the published GitHub Pages site. The lab does not use the catalog API or any third-party media URLs. Two original test-pattern clips with generated sine audio compare H.264/AAC and HEVC/AAC. Native playback is verified by decoded dimensions and advancing media time, not just MIME support.

The optional conversion button loads the MIT-licensed `@ffmpeg/ffmpeg` 0.12.15 wrapper, vendored unchanged from the npm package, and downloads the single-thread 0.12.10 core from the upstream documentation's CDN. Both core files are SHA-256 checked before use. The GPL core stays hosted by its upstream CDN; source and license information: https://github.com/ffmpegwasm/ffmpeg.wasm . The engine runs in a browser Web Worker, converts the fixed HEVC fixture to H.264/AAC MP4, and releases its worker after use. No media bytes are sent to Cloudflare.

The conversion test buffers the entire small input/output in memory. It is not a production streaming solution; full-length HEVC videos, mobile Safari, memory, battery and download cost need separate measurement. Direct authorized browser-compatible playback remains preferred. This lab deliberately excludes protected content, arbitrary URLs, and decryption.
