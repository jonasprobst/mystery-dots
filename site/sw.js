// Keeps a copy of the whole app on the device, so it opens without internet.
// A new APP_VERSION means a new cache: all files are fetched together, then the old copy is dropped.
importScripts('version.js');

const PREFIX = 'mystery-dots-'; // Other apps share this address, so only touch caches with our own name.
const CACHE = PREFIX + self.APP_VERSION;
const FILES = [
  './',
  'index.html',
  'style.css',
  'version.js',
  'pictures.js',
  'puzzle.js',
  'files.js',
  'app.js',
  'manifest.webmanifest',
  'fonts/andika-latin-400-normal.woff2',
  'fonts/andika-latin-700-normal.woff2',
  'fonts/fredoka-latin-600-normal.woff2',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', event => {
  const fresh = FILES.map(file => new Request(file, { cache: 'reload' }));
  event.waitUntil(
    caches
      .open(CACHE)
      .then(cache => cache.addAll(fresh))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  const isOld = name => name.startsWith(PREFIX) && name !== CACHE;
  event.waitUntil(
    caches
      .keys()
      .then(names => Promise.all(names.filter(isOld).map(name => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(cache => cache.match(event.request, { ignoreSearch: true }))
      .then(saved => saved || fetch(event.request)),
  );
});
