window.__ModuleLoader__.load({ id: "dsh-notifier", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;

"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);

// client/locale.ts
var NS = "notifier";
var zh = {
  "panel": "\u90AE\u4EF6\u901A\u77E5",
  "page.title": "\u90AE\u4EF6\u901A\u77E5\u8BBE\u7F6E",
  "page.description": "\u914D\u7F6E\u53D1\u4FE1\u7528\u7684 SMTP \u670D\u52A1\u5668\u4E0E\u56FA\u5B9A\u6536\u4EF6\u4EBA\u3002agent \u53EA\u80FD\u51B3\u5B9A\u4E3B\u9898\u3001\u6B63\u6587\u548C\u9644\u4EF6\uFF0C\u4E0D\u80FD\u6307\u5B9A\u6536\u4EF6\u4EBA\u3002",
  "section.smtp": "SMTP \u670D\u52A1\u5668",
  "section.recipients": "\u6536\u4EF6\u4EBA",
  "smtp.host": "\u670D\u52A1\u5668",
  "smtp.host.placeholder": "smtp.example.com",
  "smtp.port": "\u7AEF\u53E3",
  "smtp.port.placeholder": "587",
  "smtp.secure": "\u9690\u5F0F TLS\uFF08SSL\uFF09",
  "smtp.user": "\u7528\u6237\u540D",
  "smtp.user.placeholder": "bot@example.com",
  "smtp.pass": "\u5BC6\u7801",
  "smtp.pass.saved": "\u5DF2\u4FDD\u5B58\uFF1B\u7559\u7A7A\u5219\u4E0D\u4FEE\u6539",
  "smtp.pass.empty": "\u5C1A\u672A\u8BBE\u7F6E",
  "recipients.to": "\u6536\u4EF6\u4EBA",
  "recipients.cc": "\u6284\u9001",
  "recipients.placeholder": "\u6BCF\u884C\u4E00\u4E2A\u90AE\u7BB1\u5730\u5740",
  "recipients.hint": "\u6BCF\u884C\u4E00\u4E2A\u5730\u5740\u3002\u8FD9\u91CC\u4FDD\u5B58\u7684\u5730\u5740\u662F\u552F\u4E00\u6765\u6E90\uFF0Cagent \u65E0\u6CD5\u6307\u5B9A\u3002",
  "action.save": "\u4FDD\u5B58",
  "action.saving": "\u4FDD\u5B58\u4E2D\u2026",
  "action.test": "\u53D1\u9001\u6D4B\u8BD5\u90AE\u4EF6",
  "action.testing": "\u53D1\u9001\u4E2D\u2026",
  "action.reload": "\u91CD\u65B0\u52A0\u8F7D",
  "status.loading": "\u52A0\u8F7D\u4E2D\u2026",
  "status.saved": "\u5DF2\u4FDD\u5B58\u3002",
  "status.loadFailed": "\u52A0\u8F7D\u914D\u7F6E\u5931\u8D25\uFF1A{reason}",
  "status.saveFailed": "\u4FDD\u5B58\u5931\u8D25\uFF1A{reason}",
  "status.testSent": "\u6D4B\u8BD5\u90AE\u4EF6\u5DF2\u53D1\u9001\uFF1A{accepted} \u4E2A\u5730\u5740\u88AB\u63A5\u6536\uFF0C{rejected} \u4E2A\u88AB\u62D2\u6536\u3002",
  "status.testSentPlain": "\u6D4B\u8BD5\u90AE\u4EF6\u5DF2\u53D1\u9001\u3002",
  "status.testFailed": "\u53D1\u9001\u6D4B\u8BD5\u90AE\u4EF6\u5931\u8D25\uFF1A{reason}",
  "error.empty": "{field} \u4E0D\u80FD\u4E3A\u7A7A\u3002",
  "error.notInteger": "{field} \u5FC5\u987B\u662F\u6574\u6570\u3002",
  "error.outOfRange": "{field} \u5FC5\u987B\u5728 1\u201365535 \u4E4B\u95F4\u3002",
  "error.noRecipients": "\u81F3\u5C11\u586B\u5199\u4E00\u4E2A\u6536\u4EF6\u4EBA\u3002",
  "error.notEmail": "{field} \u4E0D\u662F\u6709\u6548\u7684\u90AE\u7BB1\u5730\u5740\u3002",
  "error.http": "\u8BF7\u6C42\u5931\u8D25\uFF08HTTP {status}\uFF09\u3002",
  "error.request": "\u8BF7\u6C42\u5931\u8D25\uFF1A{reason}",
  "footer.password": "\u5BC6\u7801\u53EA\u4FDD\u5B58\u5728\u672C\u673A\u7684\u914D\u7F6E\u6587\u4EF6\u91CC\uFF1A\u9875\u9762\u4E0D\u4F1A\u56DE\u663E\uFF0C\u4E5F\u4E0D\u4F1A\u968F\u63A5\u53E3\u8FD4\u56DE\u3002"
};
var en = {
  "panel": "Notifier",
  "page.title": "Email notifier settings",
  "page.description": "Configure the SMTP server and the fixed recipients. The agent chooses only the subject, the body, and the attachments; it cannot choose recipients.",
  "section.smtp": "SMTP server",
  "section.recipients": "Recipients",
  "smtp.host": "Server",
  "smtp.host.placeholder": "smtp.example.com",
  "smtp.port": "Port",
  "smtp.port.placeholder": "587",
  "smtp.secure": "Implicit TLS (SSL)",
  "smtp.user": "User name",
  "smtp.user.placeholder": "bot@example.com",
  "smtp.pass": "Password",
  "smtp.pass.saved": "Saved; leave empty to keep it",
  "smtp.pass.empty": "Not set yet",
  "recipients.to": "To",
  "recipients.cc": "Cc",
  "recipients.placeholder": "One email address per line",
  "recipients.hint": "One address per line. These addresses are the only source; the agent cannot choose them.",
  "action.save": "Save",
  "action.saving": "Saving\u2026",
  "action.test": "Send test email",
  "action.testing": "Sending\u2026",
  "action.reload": "Reload",
  "status.loading": "Loading\u2026",
  "status.saved": "Saved.",
  "status.loadFailed": "Could not load the configuration: {reason}",
  "status.saveFailed": "Could not save: {reason}",
  "status.testSent": "Test email sent: {accepted} address(es) accepted, {rejected} rejected.",
  "status.testSentPlain": "Test email sent.",
  "status.testFailed": "Could not send the test email: {reason}",
  "error.empty": "{field} is required.",
  "error.notInteger": "{field} must be an integer.",
  "error.outOfRange": "{field} must be between 1 and 65535.",
  "error.noRecipients": "Add at least one recipient.",
  "error.notEmail": "{field} is not a valid email address.",
  "error.http": "The request failed (HTTP {status}).",
  "error.request": "The request failed: {reason}",
  "footer.password": "The password stays in the local configuration file: it is never echoed here and never returned by the routes."
};

// client/page.tsx
var import_react = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// shared/protocol.ts
var CONFIG_PATH = "/api/notifier.config";
var TEST_PATH = "/api/notifier.test";

// client/page.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var styles = {
  page: {
    boxSizing: "border-box",
    width: "100%",
    height: "100%",
    minWidth: 0,
    minHeight: 0,
    overflow: "auto",
    background: "var(--dsw-alias-bg-base, #ffffff)",
    color: "var(--dsw-alias-label-primary, #1e1e1e)",
    fontSize: 14,
    lineHeight: 1.6
  },
  content: {
    boxSizing: "border-box",
    width: "100%",
    maxWidth: 720,
    margin: "0 auto",
    padding: "28px clamp(24px, 4vw, 48px) 48px"
  },
  title: { margin: "0 0 6px", fontSize: 20, fontWeight: 600 },
  description: { margin: "0 0 28px", color: "var(--dsw-alias-label-secondary, #4a4a4a)" },
  section: { marginBottom: 28 },
  sectionTitle: {
    margin: "0 0 14px",
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: "var(--dsw-alias-label-secondary, #4a4a4a)"
  },
  field: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 14 },
  label: { fontSize: 13, color: "var(--dsw-alias-label-secondary, #4a4a4a)" },
  row: { display: "flex", gap: 20, flexWrap: "wrap" },
  rowField: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 14 },
  textarea: {
    boxSizing: "border-box",
    width: "100%",
    minHeight: 76,
    padding: "8px 10px",
    border: "1px solid var(--dsw-alias-border-l2, #d0d0d0)",
    borderRadius: 6,
    background: "var(--dsw-alias-bg-layer-1, #ffffff)",
    color: "inherit",
    font: "inherit",
    resize: "vertical"
  },
  hint: { fontSize: 12, color: "var(--dsw-alias-label-tertiary, #6b6b6b)" },
  actions: { display: "flex", gap: 12, marginTop: 4 },
  status: { minHeight: 22, marginTop: 16, fontSize: 13 },
  ok: { color: "var(--dsw-alias-state-success-primary, #1a7f37)" },
  bad: { color: "var(--dsw-alias-state-error-primary, #c62828)" },
  muted: { color: "var(--dsw-alias-label-tertiary, #6b6b6b)" },
  footer: { marginTop: 36, fontSize: 12, color: "var(--dsw-alias-label-tertiary, #6b6b6b)" }
};
var EMPTY_DRAFT = { host: "", port: "", secure: false, user: "", pass: "", to: "", cc: "" };
function NotifierPage(props) {
  const { t } = props;
  const [draft, setDraft] = (0, import_react.useState)(EMPTY_DRAFT);
  const [hasPassword, setHasPassword] = (0, import_react.useState)(false);
  const [load, setLoad] = (0, import_react.useState)({ status: "loading" });
  const [save, setSave] = (0, import_react.useState)({ status: "idle" });
  const [test, setTest] = (0, import_react.useState)({ status: "idle" });
  const inFlight = (0, import_react.useRef)(null);
  const translate = (0, import_react.useRef)(t);
  (0, import_react.useEffect)(() => {
    translate.current = t;
  });
  const applyView = (0, import_react.useCallback)((view) => {
    setDraft(draftOf(view));
    setHasPassword(view.smtp.hasPassword);
    setSave({ status: "idle" });
    setTest({ status: "idle" });
  }, []);
  const loadConfig = (0, import_react.useCallback)(() => {
    const tr = translate.current;
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setLoad({ status: "loading" });
    void (async () => {
      let response;
      try {
        response = await fetch(CONFIG_PATH, { signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoad({ status: "failed", message: tr("status.loadFailed", { reason: tr("error.request", { reason: reasonOf(error) }) }) });
        return;
      }
      if (!response.ok) {
        const payload2 = await readJson(response);
        if (controller.signal.aborted) return;
        setLoad({ status: "failed", message: tr("status.loadFailed", { reason: failureReason(tr, response.status, payload2) }) });
        return;
      }
      const payload = await readJson(response);
      if (controller.signal.aborted) return;
      try {
        applyView(parseConfigView(payload));
        setLoad({ status: "ready" });
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoad({ status: "failed", message: tr("status.loadFailed", { reason: reasonOf(error) }) });
      }
    })();
  }, [applyView]);
  (0, import_react.useEffect)(() => {
    loadConfig();
    return () => {
      inFlight.current?.abort();
    };
  }, [loadConfig]);
  const update = (patch) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const submit = () => {
    const port = Number(draft.port.trim());
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      setSave({
        status: "failed",
        message: t("status.saveFailed", { reason: t("error.outOfRange", { field: "smtp.port" }) })
      });
      return;
    }
    setSave({ status: "saving" });
    setTest({ status: "idle" });
    const body = {
      smtp: { host: draft.host, port, secure: draft.secure, user: draft.user, pass: draft.pass },
      to: splitAddresses(draft.to),
      cc: splitAddresses(draft.cc)
    };
    void (async () => {
      let response;
      try {
        response = await fetch(CONFIG_PATH, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body)
        });
      } catch (error) {
        setSave({ status: "failed", message: t("status.saveFailed", { reason: t("error.request", { reason: reasonOf(error) }) }) });
        return;
      }
      if (!response.ok) {
        const payload2 = await readJson(response);
        setSave({ status: "failed", message: t("status.saveFailed", { reason: failureReason(t, response.status, payload2) }) });
        return;
      }
      const payload = await readJson(response);
      setDraft((current) => ({ ...current, pass: "" }));
      try {
        setHasPassword(parseConfigView(payload).smtp.hasPassword);
      } catch {
        setHasPassword(draft.pass !== "" || hasPassword);
      }
      setSave({ status: "saved" });
    })();
  };
  const sendTest = () => {
    setTest({ status: "sending" });
    void (async () => {
      let response;
      try {
        response = await fetch(TEST_PATH, { method: "POST" });
      } catch (error) {
        setTest({ status: "failed", message: t("status.testFailed", { reason: t("error.request", { reason: reasonOf(error) }) }) });
        return;
      }
      const payload = await readJson(response);
      if (!response.ok) {
        setTest({ status: "failed", message: t("status.testFailed", { reason: failureReason(t, response.status, payload) }) });
        return;
      }
      try {
        const sent = parseTestMail(payload);
        setTest({
          status: "ok",
          message: t("status.testSent", { accepted: sent.accepted.length, rejected: sent.rejected.length })
        });
      } catch {
        setTest({ status: "ok", message: t("status.testSentPlain") });
      }
    })();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", { style: styles.page, "aria-label": t("panel"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.content, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", { style: styles.title, children: t("page.title") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.description, children: t("page.description") }),
    load.status === "loading" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.muted, children: t("status.loading") }),
    load.status === "failed" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.bad, children: load.message }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", onClick: loadConfig, children: t("action.reload") })
    ] }),
    load.status === "ready" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.section, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { style: styles.sectionTitle, children: t("section.smtp") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: t("smtp.host"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          import_dsh_client_ui_primitives.Input,
          {
            value: draft.host,
            placeholder: t("smtp.host.placeholder"),
            spellCheck: false,
            onChange: (event) => {
              update({ host: event.target.value });
            }
          }
        ) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.row, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { ...styles.rowField, width: 140 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.label, children: t("smtp.port") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_dsh_client_ui_primitives.Input,
              {
                value: draft.port,
                placeholder: t("smtp.port.placeholder"),
                inputMode: "numeric",
                onChange: (event) => {
                  update({ port: event.target.value });
                }
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.rowField, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.label, children: t("smtp.secure") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { paddingTop: 6 }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_dsh_client_ui_primitives.Switch,
              {
                checked: draft.secure,
                label: t("smtp.secure"),
                onChange: (next) => {
                  update({ secure: next });
                }
              }
            ) })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: t("smtp.user"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          import_dsh_client_ui_primitives.Input,
          {
            value: draft.user,
            placeholder: t("smtp.user.placeholder"),
            spellCheck: false,
            autoComplete: "off",
            onChange: (event) => {
              update({ user: event.target.value });
            }
          }
        ) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: t("smtp.pass"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          import_dsh_client_ui_primitives.Input,
          {
            type: "password",
            value: draft.pass,
            placeholder: hasPassword ? t("smtp.pass.saved") : t("smtp.pass.empty"),
            autoComplete: "new-password",
            onChange: (event) => {
              update({ pass: event.target.value });
            }
          }
        ) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.section, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { style: styles.sectionTitle, children: t("section.recipients") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: t("recipients.to"), hint: t("recipients.hint"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "textarea",
          {
            style: styles.textarea,
            value: draft.to,
            placeholder: t("recipients.placeholder"),
            spellCheck: false,
            onChange: (event) => {
              update({ to: event.target.value });
            }
          }
        ) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: t("recipients.cc"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "textarea",
          {
            style: styles.textarea,
            value: draft.cc,
            placeholder: t("recipients.placeholder"),
            spellCheck: false,
            onChange: (event) => {
              update({ cc: event.target.value });
            }
          }
        ) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.actions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "primary", onClick: submit, disabled: save.status === "saving", children: save.status === "saving" ? t("action.saving") : t("action.save") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", onClick: sendTest, disabled: test.status === "sending", children: test.status === "sending" ? t("action.testing") : t("action.test") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.status, role: "status", "aria-live": "polite", children: [
        save.status === "saved" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.ok, children: t("status.saved") }),
        save.status === "failed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.bad, children: save.message }),
        test.status === "ok" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.ok, children: test.message }),
        test.status === "failed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.bad, children: test.message })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.footer, children: t("footer.password") })
  ] }) });
}
function Field(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: styles.field, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.label, children: props.label }),
    props.children,
    props.hint === void 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.hint, children: props.hint })
  ] });
}
function draftOf(view) {
  return {
    host: view.smtp.host,
    port: String(view.smtp.port),
    secure: view.smtp.secure,
    user: view.smtp.user,
    pass: "",
    to: view.to.join("\n"),
    cc: view.cc.join("\n")
  };
}
function splitAddresses(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
}
function reasonOf(error) {
  return error instanceof Error ? error.message : String(error);
}
async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return void 0;
  }
}
function failureReason(t, status, payload) {
  const body = errorBodyOf(payload);
  if (body !== void 0) {
    if (body.reason !== void 0) return problemText(t, body.reason, body.field ?? "");
    if (body.error !== "") return body.error;
  }
  return t("error.http", { status });
}
function problemText(t, reason, field) {
  switch (reason) {
    case "empty":
      return t("error.empty", { field });
    case "not-integer":
      return t("error.notInteger", { field });
    case "out-of-range":
      return t("error.outOfRange", { field });
    case "no-recipients":
      return t("error.noRecipients");
    case "not-email":
      return t("error.notEmail", { field });
  }
}
function errorBodyOf(value) {
  if (!isRecord(value) || typeof value.error !== "string") return void 0;
  const field = typeof value.field === "string" ? value.field : void 0;
  const reason = problemReasonOf(value.reason);
  return {
    error: value.error,
    ...field === void 0 ? {} : { field },
    ...reason === void 0 ? {} : { reason }
  };
}
function problemReasonOf(value) {
  switch (value) {
    case "empty":
    case "not-integer":
    case "out-of-range":
    case "no-recipients":
    case "not-email":
      return value;
    default:
      return void 0;
  }
}
function parseConfigView(value) {
  if (!isRecord(value) || !isRecord(value.smtp)) throw new Error("notifier: the config response has no smtp object");
  const { host, port, secure, user, hasPassword } = value.smtp;
  if (typeof host !== "string" || typeof port !== "number" || typeof secure !== "boolean" || typeof user !== "string" || typeof hasPassword !== "boolean") {
    throw new Error("notifier: the config response has malformed smtp fields");
  }
  return {
    smtp: { host, port, secure, user, hasPassword },
    to: addressListOf(value.to),
    cc: addressListOf(value.cc)
  };
}
function parseTestMail(value) {
  if (!isRecord(value) || typeof value.messageId !== "string") {
    throw new Error("notifier: the test response has no messageId");
  }
  return {
    messageId: value.messageId,
    accepted: addressListOf(value.accepted),
    rejected: addressListOf(value.rejected)
  };
}
function addressListOf(value) {
  if (!Array.isArray(value)) throw new Error("notifier: expected an array of addresses");
  const addresses = [];
  for (const item of value) {
    if (typeof item !== "string") throw new Error("notifier: expected an array of addresses");
    addresses.push(item);
  }
  return addresses;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// client/index.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var name = "notifier";
var PAGE_ID = "notifier";
var inject = ["slots", "locale"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "notifier: dictionaries");
  const t = ctx.locale.bind(NS);
  ctx.slots.inject("main", () => ctx.slots.register({
    name: "main",
    key: PAGE_ID,
    locale: NS
  }, NotifierPage));
  ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
    name: "sidebar.panellist",
    id: PAGE_ID,
    order: 20,
    locale: NS,
    label: () => t("panel")
  }, NotifierIcon));
}
function NotifierIcon({ size, active }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      xmlns: "http://www.w3.org/2000/svg",
      "aria-hidden": "true",
      strokeWidth: active ? 1.3 : 1,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "1.5", y: "3", width: "13", height: "10", rx: "1.5", stroke: "currentColor" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M2.2 4.1 8 8.4l5.8-4.3", stroke: "currentColor", strokeLinejoin: "round" })
      ]
    }
  );
}

return module.exports; } });

