/* FCM background notifications for Smart Dhamani (web / iPhone PWA). */
importScripts('https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyDPG6D00L9bRq_pznAKWpk7JZbrlr1jl2M',
  authDomain: 'smart-dhamani.firebaseapp.com',
  projectId: 'smart-dhamani',
  storageBucket: 'smart-dhamani.firebasestorage.app',
  messagingSenderId: '46628146048',
  appId: '1:46628146048:web:7cc8a3a38fdd9472000f65',
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = (payload.notification && payload.notification.title) || 'إضافة فاتورة جديدة مقبولة';
  const body = (payload.notification && payload.notification.body) || '';
  self.registration.showNotification(title, {
    body,
    icon: './icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    data: payload.data || {},
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow('./'));
});
