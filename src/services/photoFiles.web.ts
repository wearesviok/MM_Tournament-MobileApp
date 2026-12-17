import type { SavedPhoto } from '@/account/photos';

/** The web is only a preview of the app: there is no photo folder. */
export const keepPhotoFile = async (p: SavedPhoto): Promise<SavedPhoto> => p;
export const currentPhotoUri = (uri: string) => uri;
export const deletePhotoFile = (_uri: string) => {};
