import { File } from 'expo-file-system';

/** A picked photo as something FormData can send. */
export const uploadPart = async (uri: string): Promise<Blob> => new File(uri) as unknown as Blob;
