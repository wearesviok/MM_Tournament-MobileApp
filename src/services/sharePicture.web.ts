import type { SaveResult, ShareResult } from './sharePicture';

/** The web is only a preview of the app: pictures are made on the phone. */
export const sharePicture = async (): Promise<ShareResult> => 'unsupported';
export const savePicture = async (): Promise<SaveResult> => 'unsupported';
