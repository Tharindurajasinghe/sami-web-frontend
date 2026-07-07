// src/services/printerService.js
// ---------------------------------------------------------------------------
// TAR Solutions – reusable Bluetooth thermal-print module (Capacitor).
// Works in any of your POS web projects. Prints the receipt as a bitmap image
// so layout AND Sinhala both come out correct on 58mm / 80mm ESC/POS printers.
//
// Requires:  npm i capacitor-thermal-printer html2canvas @capacitor/core
// ---------------------------------------------------------------------------
import { Capacitor } from '@capacitor/core';
import { CapacitorThermalPrinter } from 'capacitor-thermal-printer';
import html2canvas from 'html2canvas';

const MAC_KEY = 'tar_printer_address';

// True only when running inside the native (Capacitor) app, not a desktop browser.
export const isNativeApp = () => Capacitor.isNativePlatform();

// Saved printer (chosen once on the setup screen, reused for every print).
export const getSavedPrinter   = () => localStorage.getItem(MAC_KEY);
export const savePrinter       = (address) => localStorage.setItem(MAC_KEY, address);
export const clearSavedPrinter = () => localStorage.removeItem(MAC_KEY);

// ---------------------------------------------------------------------------
// Scanning – used by the one-time "Select Printer" setup screen.
// Returns a cleanup() function; call it when the screen closes.
// ---------------------------------------------------------------------------
export async function scanForPrinters({ onDevices, onFinish } = {}) {
  const discovered = await CapacitorThermalPrinter.addListener(
    'discoverDevices',
    (data) => {
      // The plugin passes either the list directly or { devices: [...] }.
      const list = Array.isArray(data) ? data : (data?.devices ?? []);
      onDevices?.(list);
    }
  );
  const finished = await CapacitorThermalPrinter.addListener(
    'discoveryFinish',
    () => onFinish?.()
  );

  await CapacitorThermalPrinter.startScan();

  return async () => {
    try { await CapacitorThermalPrinter.stopScan(); } catch (_) {}
    await discovered.remove();
    await finished.remove();
  };
}

// ---------------------------------------------------------------------------
// Render a DOM node into a print-ready PNG data URL.
//   widthPx: 576 for 80mm printers (~72mm printable @ 203dpi)
//            384 for 58mm printers (~48mm printable)
// Tip: make the node pure black (#000) with a white background so the
// thermal head burns it crisply — light greys print faint.
// ---------------------------------------------------------------------------
export async function renderNodeToPng(node, widthPx = 576) {
  if (!node) throw new Error('renderNodeToPng: node is null');
  const canvas = await html2canvas(node, {
    backgroundColor: '#ffffff',
    scale: widthPx / node.offsetWidth,
    useCORS: true,
  });
  return canvas.toDataURL('image/png'); // -> "data:image/png;base64,...."
}

// ---------------------------------------------------------------------------
// Connect -> print image -> disconnect.
//   paperWidthMm: 72 for 80mm paper, 48 for 58mm paper.
//   IMPORTANT: the plugin's default image width limit is 45mm, so we MUST
//   raise it with .limitWidth() or the receipt gets cropped narrow.
// Throws: 'NO_PRINTER' (open setup screen) | 'CONNECT_FAILED'
// ---------------------------------------------------------------------------
export async function printReceiptImage(pngDataUrl, { paperWidthMm = 72 } = {}) {
  const address = getSavedPrinter();
  if (!address) throw new Error('NO_PRINTER');

  const device = await CapacitorThermalPrinter.connect({ address });
  if (!device) throw new Error('CONNECT_FAILED');

  try {
    await CapacitorThermalPrinter
      .begin()
      .align('center')
      .dpi(200)                 // most 80mm/58mm heads are 203dpi -> use 200
      .limitWidth(paperWidthMm) // <-- must set; default is only 45mm
      .image(pngDataUrl)
      .feedCutPaper()           // feed a little, then cut (ignored if no cutter)
      .write();
  } finally {
    try { await CapacitorThermalPrinter.disconnect(); } catch (_) {}
  }
}

// ---------------------------------------------------------------------------
// Convenience: render a node and print it in one call.
// ---------------------------------------------------------------------------
export async function printNode(node, { widthPx = 576, paperWidthMm = 72 } = {}) {
  const png = await renderNodeToPng(node, widthPx);
  await printReceiptImage(png, { paperWidthMm });
}
