jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
/// <reference types="jest" />
import { Platform } from 'react-native';
import { AVATAR_IDS, AVATAR_SVG } from '@/account/avatars';
import { clampPlace, headCut, looksWhole, withBody, sizeAt, startEdit, startPlace, turnPlace, withBackdrop, zoomPlace } from '@/account/photoEdit';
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
    expect(await badge('MM_700001', '1998')).toBe(photo(1).uri);
    expect(await badge('MM_700002', '2015')).toBeNull();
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
    mockRemove.mockRejectedValueOnce(new Error("doesn't seem to be linked"));
    expect(await cutOut('file:///a.jpg')).toEqual({ ok: false, why: 'no-tool' });
    mockRemove.mockRejectedValueOnce(new Error('No foreground detected'));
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
  // Full-size, passport-size, landscape (or several people), very large and tiny.
  const SIZES = [{ w: 1200, h: 3600 }, { w: 350, h: 450 }, { w: 4000, h: 1800 }, { w: 8064, h: 6048 }, { w: 60, h: 60 }];
  it('the original photo always fills the square, however it is moved, zoomed or turned', () => {
    for (const size of SIZES)
      for (const turn of [0, 17, 45, 90, -135, 180]) {
        const p = clampPlace({ zoom: 0.1, x: 9, y: -9, turn }, size, false);
        const a = sizeAt(p.zoom, size);
        const r = (turn * Math.PI) / 180;
        // Every corner of the square is inside the photo.
        for (const [cx, cy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
          const [dx, dy] = [cx - p.x, cy - p.y];
          expect(Math.abs(dx * Math.cos(r) + dy * Math.sin(r))).toBeLessThanOrEqual(a.w / 2 + 1e-6);
          expect(Math.abs(-dx * Math.sin(r) + dy * Math.cos(r))).toBeLessThanOrEqual(a.h / 2 + 1e-6);
        }
      }
  });
  it('a player without a background can go anywhere, but never right off the photo', () => {
    const p = clampPlace({ zoom: 1, x: 0.4, y: -0.3, turn: 0 }, SIZES[1]!, true);
    expect([p.x, p.y]).toEqual([0.4, -0.3]);
    const far = clampPlace({ zoom: 1, x: 50, y: 0, turn: 0 }, { w: 100, h: 100 }, true);
    expect(far.x).toBe(0.75);
  });
  it('starts with the whole head showing and nothing floating', () => {
    for (const size of SIZES)
      for (const back of ['clear', 'navy'] as const) {
        const p = startPlace(size, back);
        const h = sizeAt(p.zoom, size).h;
        expect(p.y - h / 2).toBeGreaterThanOrEqual(-0.5 - 1e-9); // head not cut
        expect(p.y + h / 2).toBeGreaterThanOrEqual(0.5 - 1e-9); // reaches the lower edge
      }
  });
  it('a whole body, with what is held, all fits; a passport photo starts close up', () => {
    expect([{ w: 1800, h: 1381 }, { w: 500, h: 1500 }, { w: 350, h: 420 }].map(looksWhole)).toEqual([true, true, false]);
    for (const size of SIZES) {
      const stand = startPlace(size, 'clear', true);
      const a = sizeAt(stand.zoom, size);
      expect(Math.max(a.w, a.h)).toBeCloseTo(1);
      expect(stand.y + a.h / 2).toBeCloseTo(0.5); // stands on the lower edge
      const c = sizeAt(startPlace(size, 'navy', true).zoom, size);
      expect(Math.hypot(c.w, c.h)).toBeLessThanOrEqual(1 + 1e-9); // inside the circle
      expect(clampPlace(stand, size, true)).toEqual(stand);
    }
    const e = startEdit(SIZES[0]!, SIZES[0]!);
    expect(e.whole).toBe(true);
    expect(withBody(e, false, SIZES[0]!).cut).toEqual(startPlace(SIZES[0]!, 'clear', false));
  });
  it('a new background colour keeps the place the player chose', () => {
    const cut = SIZES[0]!;
    const start = startEdit(cut, cut, 'clear', false);
    expect(withBackdrop(start, 'navy', cut).cut).toEqual(startPlace(cut, 'navy'));
    const moved = { ...start, cut: { ...start.cut, x: 0.2 } };
    expect(withBackdrop(moved, 'lime', cut).cut).toEqual(moved.cut);
    expect(startEdit(null, cut).back).toBe('original');
  });
  it('turns and zooms around the middle, and snaps when nearly straight', () => {
    const p = { zoom: 1, x: 0.2, y: 0, turn: 0 };
    const t = turnPlace(p, 90);
    expect([t.turn, +t.x.toFixed(6), +t.y.toFixed(6)]).toEqual([90, 0, 0.2]);
    expect(turnPlace(p, 2).turn).toBe(0);
    expect(zoomPlace(p, 2, { w: 1, h: 1 }, true).x).toBe(0.4);
    // At the limit nothing drifts.
    expect(zoomPlace({ ...p, zoom: 5 }, 2, { w: 1, h: 1 }, true).x).toBe(0.2);
  });
  it('zooming in keeps the head in the photo', () => {
    const size = SIZES[1]!;
    const near = zoomPlace(startPlace(size, 'clear'), 1.6, size, true);
    expect(near.zoom).toBeGreaterThan(1.5);
    expect(headCut(near, size)).toBe(false);
    expect(headCut({ ...near, y: near.y - 0.2 }, size)).toBe(true);
  });
  it('the untouched upload is kept, and deleted only with its last photo', async () => {
    const dir = 'file:///now/profile-photos';
    const from = { uri: `${dir}/upload.jpg`, mimeType: 'image/jpeg', edit: startEdit(null, SIZES[1]!) };
    mockDeleted.length = 0;
    await rememberPhoto('D', { ...photo(1), uri: `${dir}/a.png`, from });
    await rememberPhoto('D', { ...photo(1), uri: `${dir}/b.png`, from });
    expect((await loadPhotos('D'))[0]!.from).toEqual(from);
    await forgetPhoto('D', `${dir}/a.png`);
    expect(mockDeleted).toEqual([`${dir}/a.png`]);
    await forgetPhoto('D', `${dir}/b.png`);
    expect(mockDeleted.slice(1).sort()).toEqual([`${dir}/b.png`, `${dir}/upload.jpg`]);
  });
  it('avatars use the three brand colours only', () => {
    expect(AVATAR_IDS).toHaveLength(8);
    for (const id of AVATAR_IDS) {
      const used = new Set(AVATAR_SVG[id].match(/#[0-9A-Fa-f]{6}/g));
      expect([...used].every((c) => ['#0B1633', '#D7FF00', '#FFFFFF'].includes(c))).toBe(true);
    }
  });
});
