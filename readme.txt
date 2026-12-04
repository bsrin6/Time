Precision Clock

A responsive local clock showing the date above hours, minutes, and seconds.
Use the top 12H/24H button to switch formats; 12-hour mode includes AM/PM.
The date shares the time's font family and color, scales with its font size,
and moves with the time. Use the settings
button to customize the font family, weight, size, color, and text shadow or
upload a background image. Adjust the image orientation, fit, zoom, and crop position.
Drag the image to move its crop and the time text to reposition it. Fullscreen
mode hides the controls and unit labels.
Digital (Orbitron), Inter, and Roboto fonts load from Google Fonts; system font
fallbacks keep the clock readable if those fonts are unavailable.

HEIC/HEIF images are converted to JPEG in the browser using heic2any 0.0.4,
loaded from jsDelivr only when needed. The image itself stays on the device.

The page requests a screen wake lock in browsers that support it. Wake locks
depend on browser, device, and page visibility and are not available everywhere.

Open index.html in a browser, or serve this folder from a local web server.
