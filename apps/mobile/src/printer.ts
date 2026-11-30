import { encodeEscPosTicket } from "../../../packages/shop-core/src/escpos";

/** ESC/POS bytes are shared with the web. Bluetooth Classic (the usual 58/80 mm printers) needs a dev build; Expo Go cannot open that socket, and iOS only allows BLE or MFi. */
export function ticketBytes(title: string, lines: string[], widthMm: 58 | 80): Uint8Array {
  return encodeEscPosTicket({ widthMm, title, lines });
}

export function printerStatus(): "native-build" {
  return "native-build";
}
