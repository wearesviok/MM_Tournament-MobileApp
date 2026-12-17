jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
/// <reference types="jest" />
import { Platform } from 'react-native';
import { AVATAR_IDS, AVATAR_SVG } from '@/account/avatars';
import { clampCrop, cropSize, cropStart, MAX_ZOOM } from '@/account/crop';
import { MAX_PHOTOS, mimeFromUri, photoProblem, withPhoto, type SavedPhoto } from '@/account/photos';
import { cutOut } from '@/services/cutout';
import { currentPhotoUri, keepPhotoFile } from '@/services/photoFiles';
import { forgetPhoto, loadPhotos, rememberPhoto } from '@/services/photos';
import { bindSquadSession, squadIdentity, squads } from '@/services/squads';

const mockDeleted: string[] = [];
jest.mock('@six33/react-native-bg-removal', () => ({ removeBackground: jest.fn() }));
jest.mock('expo-file-system', () => {
  class Path {
    uri: string;
    exists = true;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((x) => (typeof x === 'string' ? x : x.uri)).join('/');
    }
    create() {}
    async copy() {}
    delete() {
      mockDeleted.push(this.uri);
    }
  }
  return { File: Path, Directory: Path, Paths: { document: { uri: 'file:///now' } } };
});

const photo = (n: number | string, over: Partial<SavedPhoto> = {}): SavedPhoto => ({ uri: `file:///${n}.jpg`, mimeType: 'image/jpeg', sizeBytes: 1000, ...over });

describe('profile photos', () => {
  it('newest first, never twice, and only the newest few', () => {
    const list = [1, 2, 3].reduce<SavedPhoto[]>((l, n) => withPhoto(l, photo(n)), []);
    expect(withPhoto(list, photo(1)).map((p) => p.uri)).toEqual(['file:///1.jpg', 'file:///3.jpg', 'file:///2.jpg']);
    expect(Array.from({ length: 20 }).reduce<SavedPhoto[]>((l, _, n) => withPhoto(l, photo(n)), [])).toHaveLength(MAX_PHOTOS);
  });
  it('checks type and size', () => {
    expect(mimeFromUri('data:image/png;base64,x')).toBe('image/png');
    expect(photoProblem(photo(1))).toBeNull();
    expect(photoProblem(photo(1, { mimeType: 'image/gif' }))).toBe('type');
    expect(photoProblem(photo(1, { sizeBytes: 0 }))).toBe('unreadable');
    expect(photoProblem(photo(1, { sizeBytes: 6e6 }))).toBe('size');
  });
  it('each player has their own list', async () => {
    await rememberPhoto('A', photo(1));
    await rememberPhoto('A', photo(2));
    expect(await loadPhotos('B')).toEqual([]);
    expect((await forgetPhoto('A', photo(2).uri)).map((p) => p.uri)).toEqual([photo(1).uri]);
  });
  it('the squad badge shows the account photo, but never for under 18', async () => {
    const badge = async (id: string, yyyy: string) => {
      bindSquadSession(squadIdentity({ id, name: 'Anu Joseph', photo: photo(1).uri, dob: { dd: '01', mm: '01', yyyy }, sports: [{ sport: 'football' }] }));
      return (await squads.getPlayer(id)).avatar.photoUrl;
    };
    expect(await badge('MM-700001', '1998')).toBe(photo(1).uri);
    expect(await badge('MM-700002', '2015')).toBeNull();
  });
});

describe('background removal and photo files', () => {
  const mockRemove = jest.requireMock('@six33/react-native-bg-removal').removeBackground as jest.Mock;
  it('works on the phone, trimmed to the player, and never goes online', async () => {
    Object.defineProperty(Platform, 'Version', { value: '17.4', configurable: true });
    mockRemove.mockResolvedValueOnce('file:///tmp/cut.png');
    expect(await cutOut('file:///a.jpg')).toEqual({ ok: true, uri: 'file:///tmp/cut.png' });
    expect(mockRemove).toHaveBeenCalledWith('file:///a.jpg', { trim: true });
  });
  it('older iPhones, Expo Go and failures keep the photo as it is', async () => {
    mockRemove.mockClear();
    Object.defineProperty(Platform, 'Version', { value: '16.7', configurable: true });
    expect(await cutOut('file:///a.jpg')).toEqual({ ok: false, why: 'old-phone' });
    expect(mockRemove).not.toHaveBeenCalled();
    Object.defineProperty(Platform, 'Version', { value: '18.0', configurable: true });
    mockRemove.mockRejectedValueOnce(new Error('not linked'));
    expect(await cutOut('file:///a.jpg')).toEqual({ ok: false, why: 'failed' });
    mockRemove.mockResolvedValueOnce('file:///a.jpg'); // what the package does on a simulator
    expect((await cutOut('file:///a.jpg')).ok).toBe(false);
  });
  it('copies a photo into the app folder once, and finds it after the folder moves', async () => {
    const kept = await keepPhotoFile(photo(1));
    expect(kept.uri).toMatch(/^file:\/\/\/now\/profile-photos\/.+\.jpg$/);
    expect(await keepPhotoFile(kept)).toBe(kept);
    expect(currentPhotoUri('file:///old-app-id/Documents/profile-photos/x.png')).toBe('file:///now/profile-photos/x.png');
    expect(currentPhotoUri('https://example.com/p.jpg')).toBe('https://example.com/p.jpg');
  });
  it('deleting a photo deletes our copy only', async () => {
    mockDeleted.length = 0;
    await rememberPhoto('C', photo('gallery'));
    await rememberPhoto('C', { ...photo(1), uri: 'file:///now/profile-photos/mine.png' });
    await forgetPhoto('C', 'file:///gallery.jpg');
    await forgetPhoto('C', 'file:///now/profile-photos/mine.png');
    expect(mockDeleted).toEqual(['file:///now/profile-photos/mine.png']);
  });
});

describe('choosing a look', () => {
  it('crop: the square is always full, and zoom stays in range', () => {
    expect(clampCrop({ zoom: 0.2, x: 500, y: 500 }, 400, 200, 100)).toEqual({ zoom: 1, x: 50, y: 0 });
    expect(clampCrop({ zoom: 9, x: -999, y: 0 }, 100, 100, 100)).toEqual({ zoom: MAX_ZOOM, x: -150, y: 0 });
    expect(cropSize({ zoom: 2, x: 0, y: 0 }, 400, 200, 100)).toEqual({ width: 400, height: 200 });
  });
  it('a cut-out player starts head first, can zoom out to the whole body, and never floats', () => {
    expect(cropStart(100, 300, 100, true)).toEqual({ zoom: 1, x: 0, y: 100 }); // tall: top of the picture at the top
    expect(clampCrop({ zoom: 0, x: 0, y: 0 }, 100, 300, 100, true).zoom).toBeCloseTo(1 / 3);
    const wide = clampCrop({ zoom: 0, x: 0, y: -99 }, 300, 150, 100, true);
    expect(wide.y).toBe(25); // 50 tall in a 100 square: standing on the lower edge
  });
  it('avatars use the three brand colours only', () => {
    expect(AVATAR_IDS).toHaveLength(8);
    for (const id of AVATAR_IDS) {
      const used = new Set(AVATAR_SVG[id].match(/#[0-9A-Fa-f]{6}/g));
      expect([...used].every((c) => ['#0B1633', '#D7FF00', '#FFFFFF'].includes(c))).toBe(true);
    }
  });
});
