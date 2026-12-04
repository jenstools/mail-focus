// The toolbar icon and the keyboard shortcut both land here. The setting lives
// in storage; every open Gmail tab watches it and follows.
chrome.action.onClicked.addListener(async () => {
  try {
    const { listHidden = false } = await chrome.storage.local.get('listHidden');
    await chrome.storage.local.set({ listHidden: !listHidden });
  } catch (err) {
    console.error('Mail Focus: could not switch', err);
  }
});
