/* background.js — MV3 service worker.
   Owns: side-panel behavior on action click, welcome tab on install/update,
   and the "audit this page from the toolbar" light action. */
'use strict';

const AUDIT_HOME = 'https://aakashyadav296.github.io/wp-support-services/security.html';

chrome.runtime.onInstalled.addListener(function (details) {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(function () { /* older chrome */ });
  }
  if (details.reason === 'install') {
    chrome.tabs.create({ url: 'https://aakashyadav296.github.io/wp-support-services/reference.html' });
  }
});

/* Toolbar click (when openPanelOnActionClick is unavailable). */
chrome.action.onClicked.addListener(function (tab) {
  if (chrome.sidePanel && chrome.sidePanel.open) {
    chrome.sidePanel.open({ tabId: tab.id }).catch(function () {});
  }
});

/* Keep a reference URL for the handoff link after audits. */
chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === 'tpm-last-audit') {
    chrome.storage.local.set({ lastAuditHost: msg.host, lastAuditAt: Date.now() }, function () {
      sendResponse({ ok: true });
    });
    return true;
  }
  if (msg && msg.type === 'tpm-get-home') {
    sendResponse({ home: AUDIT_HOME });
    return false;
  }
});