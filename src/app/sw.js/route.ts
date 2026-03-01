import { NextResponse } from "next/server";

export function GET() {
  const buildingName = process.env.BUILDING_NAME ?? "My Building";
  const js = `/* Push notification service worker */
self.addEventListener("push", function (event) {
  let title = ${JSON.stringify(buildingName)};
  let body = "Someone is at the door";
  let visitId = "";
  var data = null;
  if (event.data) {
    try {
      data = event.data.json();
      if (data) {
        title = data.title || title;
        body = (data.body !== undefined && data.body !== null) ? String(data.body) : body;
        visitId = data.visitId || "";
      }
    } catch {
      /* use defaults above */
    }
  }
  var url = (data && data.url) || (visitId ? "/resident?visit=" + visitId : "/resident");
  var tag = visitId ? "visit-" + visitId : (data && data.type === "shelly_error" ? "shelly-error" : "visit");
  var options = {
    body: body,
    tag: tag,
    renotify: true,
    data: { url: url, visitId: visitId },
    actions: visitId
      ? [
          { action: "approve", title: "Approve" },
          { action: "deny", title: "Deny" },
        ]
      : [],
  };
  event.waitUntil(
    self.registration.showNotification(title, options).catch(function () {
      /* showNotification can fail if permission revoked; avoid unhandled rejection */
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const data = event.notification.data || {};
  const path = data.url || "/resident";
  const visitId = data.visitId;
  const action = event.action;

  event.waitUntil(
    (function () {
      if (visitId && (action === "approve" || action === "deny")) {
        var apiUrl = new URL(
          "/api/resident/visits/" + visitId + "/respond",
          self.registration.scope
        ).href;
        return fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: action === "approve" ? "unlock" : "deny" }),
          credentials: "include",
        }).then(function () {
          return openOrFocus(path);
        });
      }
      return openOrFocus(path);
    })()
  );

  function openOrFocus(path) {
    var fullUrl = new URL(path, self.registration.scope).href;
    return clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (client.url.startsWith(self.registration.scope) && "focus" in client) {
          client.navigate(path);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(fullUrl);
      }
    });
  }
});
`;

  return new NextResponse(js, {
    headers: {
      "Content-Type": "application/javascript",
      "Service-Worker-Allowed": "/",
    },
  });
}
