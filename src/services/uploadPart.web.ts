/** The web gives picked photos a blob: address. */
export const uploadPart = async (uri: string): Promise<Blob> => (await fetch(uri)).blob();
