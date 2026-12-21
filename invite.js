(function (root) {
  'use strict';
  const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
  function normalize(value) { return String(value || '').trim().toUpperCase(); }
  function roomFromUrl(url) {
    try { const code = normalize(new URL(url).searchParams.get('room')); return CODE.test(code) ? code : ''; }
    catch (_) { return ''; }
  }
  function inviteUrl(url, code) {
    const normalized = normalize(code);
    if (!CODE.test(normalized)) throw new Error('Invalid room code');
    const result = new URL(url); result.hash = ''; result.search = ''; result.searchParams.set('room', normalized); return result.href;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {normalize, roomFromUrl, inviteUrl};
  if (!root || !root.document) return;
  const $ = s => root.document.querySelector(s);
  const join = $('#join'), name = $('#playerName'), code = $('#codeInput'), status = $('#status'), copy = $('#copy'), share = $('#invite');
  if (!join || !name || !code || !status || !copy || !share) return;
  const room = roomFromUrl(root.location.href);
  let saved = ''; try { saved = root.localStorage.getItem('playroom-name') || ''; } catch (_) {}
  if (room) {
    code.value = room;
    if (saved.trim()) { name.value = saved.slice(0,24); root.setTimeout(() => { if (!join.disabled) join.click(); }, 0); }
    else { status.textContent = 'Invite ready! Enter your name and tap Join room.'; name.focus(); }
  }
  join.addEventListener('click', () => { if (name.value.trim()) try { root.localStorage.setItem('playroom-name', name.value.trim().slice(0,24)); } catch (_) {} });
  name.addEventListener('keydown', e => { if (e.key === 'Enter' && room && !join.disabled) { e.preventDefault(); join.click(); } });
  function syncShare() { share.disabled = copy.disabled; }
  new MutationObserver(syncShare).observe(copy, {attributes:true, attributeFilter:['disabled']}); syncShare();
  share.addEventListener('click', async () => {
    try { const url = inviteUrl(root.location.href, $('#roomCode').textContent); await root.navigator.clipboard.writeText(url); status.textContent = 'Invite link copied! Send it to your friend.'; }
    catch (_) { status.textContent = 'Could not copy the invite link. Share the room code instead.'; }
  });
})(typeof window === 'undefined' ? null : window);
