'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('app', {
  boot: () => ipcRenderer.invoke('boot'),
  login: (password) => ipcRenderer.invoke('login', password),
  setSide: (side) => ipcRenderer.invoke('set-side', side),
  readNow: () => ipcRenderer.invoke('read-now'),
  chooseWindow: value => ipcRenderer.invoke('choose-window',value),
  cropPreset: value => ipcRenderer.invoke('crop-preset',value),
  diagnose: () => ipcRenderer.invoke('diagnose'),
  stop: () => ipcRenderer.invoke('stop'),
  checkBrowser: () => ipcRenderer.invoke('check-browser'),
  setBotLabel: (value) => ipcRenderer.invoke('set-bot-label', value),
  copy: (text) => ipcRenderer.invoke('copy-reply', text),
  manualSearch: (payload) => ipcRenderer.invoke('manual-search', payload),
  manualBrowse: (payload) => ipcRenderer.invoke('manual-browse', payload),
  select: (index) => ipcRenderer.invoke('select', index),
  openCase: (id) => ipcRenderer.invoke('open-case', id),
  setName: (value) => ipcRenderer.invoke('set-name', value),
  setAgentName: (value) => ipcRenderer.invoke('set-agent-name', value),
  setGender: (value) => ipcRenderer.invoke('set-gender', value),
  replyLanguage: value => ipcRenderer.invoke('reply-language',value),
  setAudience: (value) => ipcRenderer.invoke('set-audience', value),
  pin: (pinned) => ipcRenderer.invoke('pin', pinned),
  quit: () => ipcRenderer.invoke('quit'),
  minimize: () => ipcRenderer.invoke('minimize'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  applyUpdate: () => ipcRenderer.invoke('apply-update'),
  openLog: () => ipcRenderer.invoke('open-log'),
  openRelease: () => ipcRenderer.invoke('open-release'),
  countComplaints: (payload) => ipcRenderer.invoke('count-complaints', payload),
  ratingsWindows: () => ipcRenderer.invoke('ratings-windows'),
  readRatings: (payload) => ipcRenderer.invoke('read-ratings', payload),
  onState: (cb) => { ipcRenderer.on('state', (event, payload) => cb(payload)); }
});

