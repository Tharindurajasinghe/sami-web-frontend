// src/components/PrinterSetup.jsx
// ---------------------------------------------------------------------------
// One-time "Select Bluetooth Printer" screen. Shown when no printer is saved
// yet (or from a Settings button). Saves the chosen printer's MAC address so
// every future print reuses it silently.
//
// Before opening this screen, make sure the printer is powered on and paired
// in the phone's Android Bluetooth settings.
// ---------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import {
  isNativeApp,
  scanForPrinters,
  savePrinter,
  getSavedPrinter,
} from '../services/printerService';

export default function PrinterSetup({ onClose }) {
  const [devices, setDevices]   = useState([]);
  const [scanning, setScanning] = useState(false);
  const [selected, setSelected] = useState(getSavedPrinter());

  useEffect(() => {
    if (!isNativeApp()) return;
    let cleanup;
    setScanning(true);
    scanForPrinters({
      onDevices: (list) => setDevices(list),
      onFinish:  () => setScanning(false),
    }).then((fn) => { cleanup = fn; });
    return () => { cleanup?.(); };
  }, []);

  const choose = (address) => {
    savePrinter(address);
    setSelected(address);
    onClose?.();
  };

  if (!isNativeApp()) {
    return (
      <div className="p-4 text-sm text-gray-600">
        Printer setup is only available inside the mobile app.
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold text-gray-800">Select Bluetooth Printer</h2>
        <button onClick={onClose} className="text-gray-400 text-xl leading-none">✕</button>
      </div>

      {scanning && <p className="text-sm text-gray-500 mb-2">Scanning nearby printers…</p>}
      {!scanning && devices.length === 0 && (
        <p className="text-sm text-gray-500 mb-2">
          No printers found. Make sure the printer is on and paired in Android
          Bluetooth settings, then reopen this screen.
        </p>
      )}

      <ul className="space-y-1">
        {devices.map((d) => (
          <li key={d.address}>
            <button
              onClick={() => choose(d.address)}
              className={`w-full text-left px-3 py-2 rounded-lg border ${
                selected === d.address
                  ? 'border-orange-500 bg-orange-50'
                  : 'border-gray-200'
              }`}
            >
              <span className="font-medium">{d.name || 'Unknown device'}</span>
              <span className="block text-xs text-gray-500">{d.address}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
