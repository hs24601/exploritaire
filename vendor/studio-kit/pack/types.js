// A pack is one asset in its own folder: its files, and a pack.json that says what they are, how they stand, and how they were made.
// Games, books and labs all read the same pack. Anything that can write JSON and a file can make one.
export const PACK = 'pack/1', INDEX = 'packs/1';
export const KINDS = ['art', 'sheet', 'sound', 'model'];
/** draft: still being looked at. approved: a person said yes, and it may ship. retired: kept for the record, no longer used. */
export const STATES = ['draft', 'approved', 'retired'];
/** The way someone is turned, from facing you to facing away. */
export const VIEWS = ['front', 'front-side', 'side', 'back-side', 'back'];
