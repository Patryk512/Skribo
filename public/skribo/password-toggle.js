// Obsługa działa także podczas ładowania aplikacji Next.js.
(() => {
  if (window.skriboPasswordToggle) return;
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button[data-toggle-password]");
    if (!button) return;
    const field = document.getElementById(button.getAttribute("aria-controls"));
    if (!(field instanceof HTMLInputElement) || field.form !== button.form)
      return;
    const visible = field.type === "password";
    field.type = visible ? "text" : "password";
    button.setAttribute("aria-pressed", String(visible));
  });
  window.skriboPasswordToggle = true;
})();

// Walidacja formularza HTML, gdy kod Next.js jeszcze się nie załadował.
(() => {
  if (window.skriboFallback) return;
  window.skriboFallback = true;
  function check(form, name) {
    const field = form.elements.namedItem(name);
    const feedback = form.querySelector('[data-feedback="' + name + '"]');
    if (!field || !feedback) return false;
    const value = field.value;
    const size = [...value].length;
    let message = "";
    if (name === "email") {
      if (!value) message = "Wpisz adres e-mail.";
      else if (/\s/.test(value)) message = "Usuń spacje z adresu e-mail.";
      else if (!new RegExp(field.dataset.emailPattern, "i").test(value))
        message = "Wpisz adres w formacie nazwa@domena.pl.";
    } else if (name === "password") {
      if (!value.trim()) message = "Wpisz hasło.";
      else if (size < 15) message = "Hasło musi mieć co najmniej 15 znaków.";
      else if (size > 128) message = "Hasło może mieć najwyżej 128 znaków.";
    } else if (!value) message = "Powtórz hasło.";
    else if (value !== form.elements.namedItem("password").value)
      message = "Hasła się nie zgadzają.";
    field.setAttribute("aria-invalid", String(!!message));
    feedback.dataset.error = String(!!message);
    feedback.textContent =
      message || (name === "password" ? "Od 15 do 128 znaków." : "");
    return !message;
  }
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (
      form.dataset.registration === "active" ||
      event.defaultPrevented ||
      !form.matches("form[data-registration]")
    )
      return;
    const emailOk = check(form, "email");
    const valid = check(form, "password");
    const match = check(form, "confirmPassword");
    if (!emailOk || !valid || !match) {
      event.preventDefault();
      form.elements
        .namedItem(!emailOk ? "email" : valid ? "confirmPassword" : "password")
        .focus();
    }
  });
  function emailFeedback(event) {
    const input = event.target;
    if (
      input.name !== "email" ||
      !input.form?.matches("form[data-registration]") ||
      input.form.dataset.registration === "active"
    )
      return;
    if (
      event.type === "focusout" ||
      input.getAttribute("aria-invalid") === "true"
    )
      check(input.form, "email");
  }
  document.addEventListener("focusout", emailFeedback);
  document.addEventListener("input", emailFeedback);
  document.addEventListener("input", (event) => {
    const field = event.target;
    const form = field.form;
    if (
      !form?.matches("form[data-registration]") ||
      form.dataset.registration === "active" ||
      !["password", "confirmPassword"].includes(field.name)
    )
      return;
    const repeat = form.elements.namedItem("confirmPassword");
    if (
      repeat.value ||
      form.elements.namedItem("password").getAttribute("aria-invalid") ===
        "true"
    )
      check(form, "password");
    if (repeat.value || repeat.getAttribute("aria-invalid") === "true")
      check(form, "confirmPassword");
  });
})();

// Stan klawisza pochodzi ze zdarzenia przeglądarki. Nie odczytujemy wpisywanych znaków.
(() => {
  if (window.skriboCapsListener) return;
  window.skriboCapsListener = true;
  let locked = false;
  function render(active) {
    for (const note of document.querySelectorAll(
      "form[data-registration] [data-caps]",
    )) {
      const show =
        locked &&
        active?.form === note.closest("form") &&
        active.name === note.dataset.caps;
      const message = show ? "Caps Lock włączony" : "";
      if (note.textContent !== message) note.textContent = message;
    }
  }
  function update(event) {
    if (typeof event.getModifierState !== "function") return;
    locked = event.getModifierState("CapsLock");
    render(document.activeElement);
  }
  for (const name of ["keydown", "keyup", "mousedown"])
    document.addEventListener(name, update, true);
  document.addEventListener("focusin", (event) => render(event.target), true);
  document.addEventListener("focusout", () => render(null), true);
  window.addEventListener("blur", () => {
    locked = false;
    render(null);
  });
})();
