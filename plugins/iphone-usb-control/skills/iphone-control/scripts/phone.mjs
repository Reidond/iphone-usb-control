import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const usage = [
  'node phone.mjs view DEVICE',
  'node phone.mjs frame DEVICE',
  'node phone.mjs tap FRAME_DIR X Y',
  'node phone.mjs swipe FRAME_DIR FROM_X FROM_Y TO_X TO_Y',
  'Coordinates are pixels in hub.png, measured from its top left.',
].join('\n');

function run(program, args) {
  return execFileSync(program, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 25000,
    maxBuffer: 4 * 1024 * 1024,
  });
}

function driver(tool, args, screenshot) {
  const command = ['call', tool, JSON.stringify(args)];
  if (screenshot) command.push('--screenshot-out-file', screenshot);
  return run('cua-driver', command);
}

function getDevice(selector) {
  const result = JSON.parse(run('xcrun', [
    'devicectl', '-q', 'device', 'info', 'details', '--device', selector,
    '--timeout', '10', '--json-output', '-',
  ])).result;
  const { state, hardware, connection } = result.properties;
  if (hardware.deviceType !== 'iPhone' || hardware.reality !== 'physical') {
    throw new Error('Select a physical iPhone from xcrun devicectl list devices.');
  }
  return { id: result.identifier, name: state.name, url: connection.screenViewingURL?.relative };
}

function hubWindow(name, session) {
  const { windows } = JSON.parse(driver('list_windows', { app: 'Device Hub', session }));
  const matches = windows.filter(w => w.layer === 0 && w.is_on_screen && w.title === name);
  if (matches.length !== 1) {
    throw new Error('Select the intended iPhone in a single visible Device Hub window.');
  }
  return matches[0];
}

function capture(device) {
  const dir = mkdtempSync(join(tmpdir(), 'iphone-frame-'));
  run('xcrun', [
    'devicectl', 'device', 'capture', 'screenshot', '--device', device.id,
    '--timeout', '10', '--destination', join(dir, 'phone.png'),
  ]);
  try {
    const session = 'iphone-' + device.id;
    const { pid, window_id } = hubWindow(device.name, session);
    const state = JSON.parse(driver('get_window_state', {
      pid, window_id, session, include_screenshot: true,
      include_accessibility_tree: false, max_image_dimension: 1100,
    }, join(dir, 'hub.png')));
    if (!state.capture_id || !state.screenshot_frame_valid || state.window_title !== device.name) {
      throw new Error('Device Hub changed during capture. Read a fresh frame.');
    }
    const frame = {
      id: device.id, name: device.name, pid, window_id, session, capture_id: state.capture_id,
      width: state.screenshot_width, height: state.screenshot_height, bounds: state.window_bounds,
    };
    writeFileSync(join(dir, 'frame.json'), JSON.stringify(frame));
  } catch (error) {
    console.error('Phone screenshot available. Gesture input requires a Device Hub frame.');
    console.error(error.stderr?.toString().trim() || error.message);
  }
  console.log(dir);
}

function gesture(command, dir, coords) {
  const frame = JSON.parse(readFileSync(join(dir, 'frame.json'), 'utf8'));
  const lock = JSON.parse(run('xcrun', [
    'devicectl', '-q', 'device', 'info', 'lockState', '--device', frame.id,
    '--timeout', '10', '--json-output', '-',
  ])).result;
  if (lock.passcodeRequired !== false) {
    throw new Error('Unlock the iPhone, then capture a new frame.');
  }
  const window = hubWindow(frame.name, frame.session);
  if (window.pid !== frame.pid || window.window_id !== frame.window_id ||
      window.bounds.width !== frame.bounds.width || window.bounds.height !== frame.bounds.height) {
    throw new Error('The Device Hub window changed. Capture a new frame.');
  }
  const points = coords.map(Number);
  if (points.some((v, i) => !coords[i].trim() || !Number.isFinite(v) ||
      v < 0 || v >= (i % 2 === 0 ? frame.width : frame.height))) {
    throw new Error('Use coordinates inside hub.png.');
  }
  const [x, y, toX, toY] = points;
  const step = command === 'tap'
    ? { tool: 'click', args: { x, y, capture_id: frame.capture_id } }
    : { tool: 'drag', args: { from_x: x, from_y: y, to_x: toX, to_y: toY, duration_ms: 400 } };
  // A failed delivery can still reach the device. Consume the frame before dispatch.
  writeFileSync(join(dir, 'used'), command, { flag: 'wx' });
  const response = JSON.parse(driver('run_steps', {
    pid: frame.pid, window_id: frame.window_id, session: frame.session,
    steps: [step], observe: { max_elements: 30 },
  }));
  if (response.ok !== true) throw new Error(response.detail || 'Cua Driver could not send the gesture.');
  console.log('Gesture dispatched. Capture a fresh phone.png to verify the result.');
}

function main([command, target, ...coords]) {
  if (command === '--help' || command === '-h') return console.log(usage);
  const arity = { view: 0, frame: 0, tap: 2, swipe: 4 };
  if (!target || !Object.hasOwn(arity, command) || coords.length !== arity[command]) {
    throw new Error(usage);
  }
  if (command === 'tap' || command === 'swipe') return gesture(command, target, coords);
  const device = getDevice(target);
  if (command === 'frame') return capture(device);
  if (!device.url?.startsWith('devices://')) {
    throw new Error('Open Xcode Device Hub and select the iPhone in the sidebar.');
  }
  run('open', [device.url]);
}

process.umask(0o077);
try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.stderr?.toString().trim() || error.message);
  process.exitCode = 1;
}
