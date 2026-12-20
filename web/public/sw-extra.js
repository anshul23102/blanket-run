/* Blanket Run service-worker extras, loaded by the generated worker through importScripts.
 * Handles taps on system notifications. Plain classic script: no imports, no secrets, no personal data. */
function brRouteFor(kind) {
  if (kind === 'redirect') return '/#/volunteer';
  if (kind === 'official') return '/#/';
  return '/#/';
}

// Older builds cached live API reads (board, clusters, needs...) in this cache. Delete it so a role-scoped
// response never outlives sign-out on a shared phone.
if (typeof self !== 'undefined' && typeof self.addEventListener === 'function' && typeof caches !== 'undefined') self.addEventListener('activate', function (event) {
  event.waitUntil(caches.delete('br-api-reads'));
});

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  var target = new URL(brRouteFor(data.kind), self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf(self.location.origin) === 0 && 'focus' in c) {
          // Tell the open page where to go, then bring it to the front.
          try { c.postMessage({ type: 'br-notification-click', kind: data.kind || 'app', url: target }); } catch (e) {}
          return c.focus().then(function (f) {
            if (f && 'navigate' in f) { return f.navigate(target).catch(function () {}); }
          });
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

if (typeof module !== 'undefined') module.exports = { brRouteFor: brRouteFor };
