self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : { text: "Новое уведомление", url: "" };
  e.waitUntil(self.registration.showNotification("Our Little World", { body: d.text, data: d.url }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(new URL(e.notification.data || "", self.registration.scope).href));
});
