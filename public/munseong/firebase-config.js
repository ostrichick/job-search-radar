// Public Firebase web configuration and shared-state room ids.
// These values identify the project and the two shared documents; they are not
// secrets. Access is limited by Firestore security rules (get/update on these
// two room documents only).
export const firebaseConfig = Object.freeze({
  apiKey: 'AIzaSyCYi5x6Mn_savU_iydhOPmLGb5K6_DoVUY',
  authDomain: 'radar-sync-651e6.firebaseapp.com',
  projectId: 'radar-sync-651e6',
  storageBucket: 'radar-sync-651e6.firebasestorage.app',
  messagingSenderId: '141381447838',
  appId: '1:141381447838:web:256cca2c45c18e2be40b8f'
});

// Random 32-character document ids. Anyone who reads the page can write to
// these two documents; list/create/delete stay denied.
export const syncRooms = Object.freeze({
  munseong: '4d40fdc2680ec244804374456ad31859',
  nicole: '5b2788b80a06c819a18a64a40db94a94'
});

export const syncSchemaVersion = 1;
