import { hasDeniedPermission, toPermissionState } from './appPermissions';

jest.mock('expo-image-picker', () => ({}));

describe('appPermissions', () => {
  describe('toPermissionState', () => {
	it('should return granted when the permission is granted', () => {
	  expect(toPermissionState({ granted: true, status: 'granted' })).toBe('granted');
	});

	it('should return pending when the user was not asked yet', () => {
	  expect(toPermissionState({ granted: false, status: 'undetermined' })).toBe('pending');
	});

	it('should return denied when the user refused the permission', () => {
	  expect(toPermissionState({ granted: false, status: 'denied' })).toBe('denied');
	});
  });

  describe('hasDeniedPermission', () => {
	it('should return true when any permission was denied', () => {
	  expect(hasDeniedPermission({ camera: 'granted', photos: 'denied' })).toBe(true);
	});

	it('should return false when no permission was denied', () => {
	  expect(hasDeniedPermission({ camera: 'granted', photos: 'pending' })).toBe(false);
	});
  });
});
