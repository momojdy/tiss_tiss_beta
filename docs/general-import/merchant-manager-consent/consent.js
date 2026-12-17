const { api, publishableKey } = document.body.dataset;
const status = document.querySelector("#status");
const signIn = document.querySelector("#signin");
const consent = document.querySelector("#consent");
const allow = document.querySelector("#allow");
const password = document.querySelector("#password");
const parameters = new URLSearchParams(location.hash.slice(1));
const ticket = parameters.get("ticket");
const withdrawal = parameters.get("withdrawal");
const business = parameters.get("business");
const withdrawing = Boolean(withdrawal && business);

async function managerRequest(path, payload) {
  const response = await fetch(api + "/functions/v1/wantiss-merchant-manager/" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error();
  return await response.json();
}
history.replaceState(null, "", location.pathname);
let accessToken;

if (!publishableKey || (!withdrawing && !/^[\w-]{43}$/.test(ticket ?? ""))) {
  status.textContent = "This connection request is unavailable. Start again from ChatGPT.";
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
      status.textContent = "Product withdrawn.";
      return;
    }
    const data = await managerRequest("consent", { ticket });
    if (typeof data.redirect !== "string" || new URL(data.redirect).origin !== "https://chatgpt.com") throw new Error();
    accessToken = undefined;
    location.replace(data.redirect);
  } catch {
    accessToken = undefined;
    consent.hidden = true;
    status.textContent = withdrawing ? "Wantiss could not confirm this withdrawal. Reopen the product to check its status." : "Wantiss could not approve this connection. Check your merchant access and start again from ChatGPT.";
  }
});

document.querySelector("#cancel").addEventListener("click", () => {
  accessToken = undefined;
  consent.hidden = true;
  status.textContent = "Connection cancelled.";
});
