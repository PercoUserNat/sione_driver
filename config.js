/* Réglages du site. C'est le seul fichier à modifier pour la mise en ligne. */
window.MOTS_DOUX = {
  /* Projet Firebase. Remets null pour revenir à la démo locale. */
  firebase: {
    apiKey: "AIzaSyD_qc6vkdlirjNnW2aWx6N5nFRLLoOrttk",
    authDomain: "sccrable-44f68.firebaseapp.com",
    projectId: "sccrable-44f68",
    storageBucket: "sccrable-44f68.firebasestorage.app",
    messagingSenderId: "522210679781",
    appId: "1:522210679781:web:a4729229674a44ef8c2d0c"
  },

  /* Identifiants à taper sur la page de connexion.
     Si tu les changes, change aussi les e-mails dans firestore.rules et dans Firebase. */
  identifiants: { user: 'joueur', creator: 'createur' },
  domaine: 'motsdoux.example',

  /* Empreintes des mots de passe de la démo. Inutilisées une fois Firebase branché. */
  demo: {
    user: 'Tw9DmCDJQj2h/VM6jTEyLI6gnUXGNXAaYM9AX0yCf5c=',
    creator: 'oiF+ANiwQWq312DC7jbXnT/CWXgT/Njh8YoPn/aD+Hc=',
  }
};
