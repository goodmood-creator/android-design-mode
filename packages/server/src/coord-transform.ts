import type { DeviceSize } from '@adm/shared';

export interface DisplayRect {
  offsetX: number;
  offsetY: number;
  displayWidth: number;
  displayHeight: number;
}

export function displayToDevice(
  clickX: number,
  clickY: number,
  display: DisplayRect,
  deviceSize: DeviceSize,
): { x: number; y: number } {
  const x = ((clickX - display.offsetX) / display.displayWidth) * deviceSize.width;
  const y = ((clickY - display.offsetY) / display.displayHeight) * deviceSize.height;
  return {
    x: Math.max(0, Math.min(deviceSize.width, Math.round(x))),
    y: Math.max(0, Math.min(deviceSize.height, Math.round(y))),
  };
}

export function deviceToDisplay(
  deviceX: number,
  deviceY: number,
  display: DisplayRect,
  deviceSize: DeviceSize,
): { x: number; y: number } {
  const x = display.offsetX + (deviceX / deviceSize.width) * display.displayWidth;
  const y = display.offsetY + (deviceY / deviceSize.height) * display.displayHeight;
  return { x, y };
}

export function boundsToDisplay(
  bounds: [number, number, number, number],
  display: DisplayRect,
  deviceSize: DeviceSize,
): [number, number, number, number] {
  const topLeft = deviceToDisplay(bounds[0], bounds[1], display, deviceSize);
  const bottomRight = deviceToDisplay(bounds[2], bounds[3], display, deviceSize);
  return [topLeft.x, topLeft.y, bottomRight.x, bottomRight.y];
}
