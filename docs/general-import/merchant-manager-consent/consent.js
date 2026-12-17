const { api, publishableKey } = document.body.dataset;
const status = document.querySelector("#status");
const signIn = document.querySelector("#signin");
const consent = document.querySelector("#consent");
const allow = document.querySelector("#allow");
const password = document.querySelector("#password");
const route = new URL(location.href);
const parameters = new URLSearchParams(route.hash.slice(1));
const ticketFromQuery = route.searchParams.get("ticket");
if (ticketFromQuery !== null) parameters.set("ticket", ticketFromQuery);
const handoffKey = "wantiss-merchant-manager-handoff";
const ticketPattern = /^[A-Za-z0-9_-]{43}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const handoffLifetimeMs = 5 * 60 * 1000;

function validHandoff(params) {
  return ticketPattern.test(params.get("ticket") ?? "") ||
    (uuidPattern.test(params.get("withdrawal") ?? "") && uuidPattern.test(params.get("business") ?? ""));
}

let handoff = parameters;
try {
  if (validHandoff(parameters)) {
    sessionStorage.setItem(handoffKey, JSON.stringify({ value: parameters.toString(), until: Date.now() + handoffLifetimeMs }));
    history.replaceState(null, "", location.pathname);
  } else if (!parameters.toString()) {
    const saved = JSON.parse(sessionStorage.getItem(handoffKey));
    if (saved?.until > Date.now()) handoff = new URLSearchParams(saved.value);
    else sessionStorage.removeItem(handoffKey);
  }
} catch {
  // If storage is blocked, the current request still works from its original URL.
}

function clearHandoff() {
  try { sessionStorage.removeItem(handoffKey); } catch { /* Storage may be disabled. */ }
  history.replaceState(null, "", location.pathname);
}
const ticket = handoff.get("ticket");
const withdrawal = handoff.get("withdrawal");
const business = handoff.get("business");
const withdrawing = !ticketPattern.test(ticket ?? "") && validHandoff(handoff);

async function managerRequest(path, payload) {
  const response = await fetch(api + "/functions/v1/wantiss-merchant-manager/" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error();
  return await response.json();
}
let accessToken;

if (!publishableKey) {
  status.textContent = "Wantiss sign-in is temporarily unavailable.";
} else if (!validHandoff(handoff)) {
  status.textContent = "Open Wantiss Merchant Manager in ChatGPT and select Connect to start a new request.";
} else {
  signIn.hidden = false;
}

signIn.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = event.submitter;
  submit.disabled = true;
  status.textContent = "";
  try {
    const response = await fetch(api + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: document.querySelector("#email").value, password: password.value }),
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) throw new Error();
    accessToken = data.access_token;
    if (withdrawing) {
      const action = await managerRequest("withdrawal-confirmation", { withdrawal, business, confirm: false });
      consent.querySelector("h2").textContent = "Withdraw this product?";
      consent.querySelector("p").textContent = action.title + " will be removed from the General catalogue.";
      allow.textContent = "Withdraw product";
    }
    signIn.hidden = true;
    consent.hidden = false;
    allow.focus();
  } catch {
    status.textContent = "Sign-in failed. Check your existing Wantiss sign-in details and try again.";
  } finally {
    password.value = "";
    submit.disabled = false;
  }
});

allow.addEventListener("click", async () => {
  if (!accessToken) return;
  allow.disabled = true;
  try {
    if (withdrawing) {
      await managerRequest("withdrawal-confirmation", { withdrawal, business, confirm: true });
      consent.hidden = true;
      accessToken = undefined;
      clearHandoff();
      status.textContent = "Product withdrawn.";
      return;
    }
    const data = await managerRequest("consent", { ticket });
    if (typeof data.redirect !== "string" || new URL(data.redirect).origin !== "https://chatgpt.com") throw new Error();
    accessToken = undefined;
    clearHandoff();
    location.replace(data.redirect);
  } catch {
    accessToken = undefined;
    consent.hidden = true;
    status.textContent = withdrawing ? "Wantiss could not confirm this withdrawal. Reopen the product to check its status." : "Wantiss could not approve this connection. Check your merchant access and start again from ChatGPT.";
  }
});

document.querySelector("#cancel").addEventListener("click", () => {
  accessToken = undefined;
  clearHandoff();
  consent.hidden = true;
  status.textContent = "Connection cancelled.";
});
