import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { DbKeyMissingError } from '../src/data/dbEncryption';
import { AppController } from '../src/state/appController';
import { AppProvider } from '../src/ui/AppContext';
import { KeyMissingScreen } from '../src/ui/recovery';
import { SqlJsDriver } from './helpers/sqlJsDriver';

/** D-243: a lost database key gets its own screen, and the locked file is set aside — never deleted — on request. */
function lockedDriver() {
  const d = new SqlJsDriver() as SqlJsDriver & { setAside?: () => Promise<string> };
  const open = d.open.bind(d);
  let locked = true;
  const moved: string[] = [];
  d.open = async () => {
    if (locked) throw new DbKeyMissingError();
    return open();
  };
  d.setAside = async () => {
    locked = false;
    moved.push('tharwati-locked.db');
    return 'tharwati-locked.db';
  };
  const destroy = jest.fn(d.destroy.bind(d));
  d.destroy = destroy;
  return { d, moved, destroy };
}

test('a missing key is told apart from other load errors; generic errors keep loadError null', async () => {
  const { d } = lockedDriver();
  const app = new AppController(d, () => new Date(2026, 11, 1));
  await app.init();
  expect(app.getState()).toMatchObject({ status: 'error', loadError: 'keyMissing' });

  const other = new SqlJsDriver();
  other.open = async () => {
    throw new Error('disk');
  };
  const b = new AppController(other, () => new Date(2026, 11, 1));
  await b.init();
  expect(b.getState()).toMatchObject({ status: 'error', loadError: null });
});

test('recovery screen: retry stays locked; "start fresh" asks first, moves the file aside, never destroys', async () => {
  const { d, moved, destroy } = lockedDriver();
  const app = new AppController(d, () => new Date(2026, 11, 1));
  await app.init();
  const alert = jest.spyOn(Alert, 'alert');
  render(
    <AppProvider controller={app}>
      <KeyMissingScreen />
    </AppProvider>,
  );
  expect(screen.getByTestId('keyMissing')).toBeTruthy();
  fireEvent.press(screen.getByTestId('keyMissing.retry'));
  await waitFor(() => expect(app.getState().loadError).toBe('keyMissing'));

  fireEvent.press(screen.getByTestId('keyMissing.fresh'));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(moved).toHaveLength(0); // nothing happens before the user confirms
  const buttons = alert.mock.calls[0][2]!;
  buttons.find((b) => b.style !== 'cancel')!.onPress!();
  await waitFor(() => expect(app.getState().status).toBe('ready'));
  expect(moved).toEqual(['tharwati-locked.db']);
  expect(destroy).not.toHaveBeenCalled();
  expect(app.getState().loadError).toBeNull();
  alert.mockRestore();
  await app.dispose();
});

test('setAsideLockedData does nothing unless the key is the problem', async () => {
  const d = new SqlJsDriver() as SqlJsDriver & { setAside?: () => Promise<string> };
  d.setAside = jest.fn(async () => 'x');
  const app = new AppController(d, () => new Date(2026, 11, 1));
  await app.init();
  await app.setAsideLockedData();
  expect(d.setAside).not.toHaveBeenCalled();
  await app.dispose();
});
