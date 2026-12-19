/* --------------------------------------------------------------------------
   SECTION: 09-account-admin-support.js
   -------------------------------------------------------------------------- */
// 09-account-admin-support.js - split from app.js (source lines 6921-7834).
// ==========================================================================
// 6. ACCOUNT & SETTINGS PAGES (Screens 36 to 38)
// ==========================================================================

// Screen 36: Profile Settings
function screenProfileSettings() {
  if (state.user.role === 'INVESTOR') { state.activeInvestorId = 'me'; return screenInvestorProfile('me'); }
  if (state.user.role !== 'ADMIN') { return screenProfile(); }
  return `
    <div class="page-header">
      <div>
        <h1>Profile Settings ⚙️</h1>
        <p>Update your personal information and public profile bio.</p>
      </div>
      <div class="flex gap-2">
        <button class="btn ghost sm" onclick="navigate('preferences')">${iconSvg('settings')} Preferences</button>
      </div>
    </div>

    <div class="panel" style="max-width: 720px;">
      <form onsubmit="saveProfileSettings(event)">
        <div class="flex items-center gap-4 flex-wrap" style="margin-bottom: 14px;">
          <div id="psPhotoPreview" style="width: 64px; height: 64px; border-radius: 50%; overflow: hidden; background: var(--bg-surface-2); border: 1px solid var(--border-color); display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 800;">
            ${state.user.photoUrl ? `<img src="${esc(state.user.photoUrl)}" style="width:100%; height:100%; object-fit: cover;">` : esc((state.user.name || 'A')[0].toUpperCase())}
          </div>
          <div style="flex: 1; min-width: 200px;">
            <label class="input-label">Profile Photo</label>
            <input type="file" id="psPhotoFile" accept="image/*" class="input w-full" style="padding: 6px;" onchange="psPhotoChanged(this)">
            <input type="hidden" id="psPhotoUrl" value="${esc(state.user.photoUrl || '')}">
          </div>
        </div>
        <div class="grid grid-2" style="margin-bottom: 14px;">
          <div class="input-group"><label class="input-label">Full Name</label><input class="input" id="psName" value="${esc(state.user.name)}" required></div>
          <div class="input-group"><label class="input-label">Email Address</label><input class="input" type="email" value="${esc(state.user.email)}" disabled></div>
          <div class="input-group"><label class="input-label">Organization / Firm</label><input class="input" id="psOrg" value="${esc(state.user.company || '')}"></div>
          <div class="input-group"><label class="input-label">Location</label><input class="input" id="psLocation" value="${esc(state.user.location || '')}"></div>
        </div>

        <div class="input-group" style="margin-bottom: 14px;">
          <label class="input-label">Headline / Title</label>
          <input class="input" id="psTitle" value="${esc(state.user.designation || '')}">
        </div>

        <div class="input-group" style="margin-bottom: 18px;">
          <label class="input-label">Bio</label>
          <textarea class="textarea" id="psBio">${esc(state.user.bio || '')}</textarea>
        </div>

        <div class="flex gap-2" style="margin-top: 4px;">
          <button class="btn primary big" type="submit">Save Changes</button>
          <button class="btn outline big" type="button" onclick="navigate('profile')">Cancel</button>
        </div>
      </form>
    </div>
  `;
}

// Admin/general profile save (photo preserved/updated via the form above).
async function saveProfileSettings(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  const payload = {
    name: document.getElementById('psName')?.value || state.user.name,
    bio: document.getElementById('psBio')?.value || '',
    organization: document.getElementById('psOrg')?.value || '',
    locationPreferences: document.getElementById('psLocation')?.value || '',
    designation: document.getElementById('psTitle')?.value || '',
    photoUrl: document.getElementById('psPhotoUrl')?.value || state.user.photoUrl || ''
  };
  try {
    const updated = await api('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
    if (state.user) state.user = mapUser(updated);
    navigate('profile');
    toast('Profile updated successfully.');
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not update profile.'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Save Changes'; }
  }
}

function psPhotoChanged(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  if (!f.type.startsWith('image/')) { toast('Please choose an image file.'); return; }
  if (f.size > 2 * 1024 * 1024) { toast('Photo must be under 2 MB.'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const prev = document.getElementById('psPhotoPreview');
    if (prev) prev.innerHTML = `<img src="${esc(reader.result)}" style="width:100%; height:100%; object-fit: cover;">`;
    const hid = document.getElementById('psPhotoUrl');
    if (hid) hid.value = reader.result;
  };
  reader.readAsDataURL(f);
}

function openDeleteAccountModal() {
  if (!state.user || !['ENTREPRENEUR', 'INVESTOR'].includes(state.user.role)) {
    toast('Account deletion is only available to entrepreneur and investor accounts.');
    return;
  }
  openModal('Delete Account Permanently', `
    <div style="padding: 8px 0;">
      <div class="flex gap-3" style="margin-bottom: 14px;">
        <div style="width: 46px; height: 46px; border-radius: 12px; background: var(--color-danger-light); color: var(--color-danger); display: flex; align-items: center; justify-content: center; font-size: 22px; flex-shrink: 0;">🗑️</div>
        <div style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.7;">
          Deleting your account will <b>permanently remove</b> your profile, startups, investment requests,
          connections, conversations, messages, documents and all related records from StartupBridge.
          <br><br>
          This action <b>cannot be undone</b>. Confirm your current password and acknowledge the permanent deletion below.
        </div>
      </div>
      <div class="input-group" style="margin-bottom: 8px;">
        <label class="input-label">Current Password</label>
        ${passwordInput('deleteConfirmPwd', 'Enter your current password', 'required')}
      </div>
      <label class="account-delete-confirm">
        <input type="checkbox" id="deleteConfirmUnderstand">
        <span>I understand this permanently deletes my account and related records.</span>
      </label>
      <div class="flex gap-2 justify-end" style="margin-top: 18px;">
        <button class="btn ghost sm" onclick="closeModal()">Cancel</button>
        <button class="btn danger sm" id="deleteAccountConfirmBtn" onclick="confirmDeleteAccount()">Permanently Delete My Account</button>
      </div>
    </div>
  `);
}

async function confirmDeleteAccount() {
  if (!state.user || !['ENTREPRENEUR', 'INVESTOR'].includes(state.user.role)) {
    toast('Account deletion is only available to entrepreneur and investor accounts.');
    return;
  }
  const password = document.getElementById('deleteConfirmPwd')?.value || '';
  if (!password) { toast('Enter your current password to confirm deletion.'); return; }
  if (!document.getElementById('deleteConfirmUnderstand')?.checked) {
    toast('Confirm that you understand this deletion is permanent.');
    return;
  }
  const btn = document.getElementById('deleteAccountConfirmBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Deleting...'; }
  try {
    await sbDeleteAccount(password);
    try { closeModal(); } catch (e) { /* ignore */ }
    toast('Your account has been permanently deleted.');
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not delete your account.'));
    if (btn) { btn.disabled = false; btn.textContent = 'Permanently Delete My Account'; }
  }
}

// Screen 37: Password & Security
function openChangePasswordModal() {
  openModal('Change Password', `
    <form class="password-change-form" onsubmit="updateAccountPassword(event)">
      <p class="text-secondary" style="font-size: 13px; margin-bottom: 16px;">Choose a strong new password for your authenticated StartupBridge account.</p><input type="hidden" name="username" autocomplete="username" value="${esc(state.user?.email||'')}">
      <div class="input-group" style="margin-bottom: 14px;">
        <label class="input-label" for="pwdModalNew">New Password</label>
        ${passwordInput('pwdModalNew', 'At least 8 characters', 'required minlength="8"', 'new-password', 'newPassword')}
      </div>
      <div class="input-group" style="margin-bottom: 20px;">
        <label class="input-label" for="pwdModalConfirm">Confirm New Password</label>
        ${passwordInput('pwdModalConfirm', 'Repeat your new password', 'required minlength="8"', 'new-password', 'confirmPassword')}
      </div>
      <p class="password-change-feedback" data-password-feedback role="status" aria-live="polite"></p>
      <div class="flex gap-2 justify-end">
        <button class="btn ghost sm" type="button" onclick="closeModal()">Cancel</button>
        <button class="btn primary sm" type="submit">Update Password</button>
      </div>
    </form>
  `);
}

function sbAccountDate(value){
  if(!value)return 'Unavailable';
  const date=new Date(value);return Number.isNaN(date.getTime())?'Unavailable':date.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});
}
function sbAccountSection(section){
  const root=document.getElementById('sbAccountSettings');if(!root)return;
  root.querySelectorAll('[data-account-section]').forEach(b=>{const on=b.dataset.accountSection===section;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))});
  root.querySelectorAll('[data-account-pane]').forEach(p=>p.hidden=p.dataset.accountPane!==section);
}
function screenPasswordSecurity() {
  const account = state.preferences?.account || {};
  const user=state.user;
  const role=account.role||user.role;
  const roleLabel=SB_ROLE_LABELS[role]||role;
  const verified=['YES','VERIFIED','TRUE'].includes(String(account.emailVerified||user.emailVerified||'').toUpperCase());
  const status=account.accountStatus||user.accountStatus||'Unavailable';
  const verification=user.role==='STUDENT'?(user.checkID?.record?.outcome==='APPROVED'?'VERIFIED':(account.verificationStatus||'UNVERIFIED')):(account.verificationStatus||user.verificationStatus||'Unavailable');
  const facts=[['Full name',user.name],['Email address',account.email||user.email],['Mobile number',user.mobile||user.mobileNumber],['Account type',roleLabel],['Account status',status,status==='ACTIVE'],['Profile verification',verification,verification==='VERIFIED'],['Member since',sbAccountDate(account.createdAt||user.createdAt)]];
  const items=[['general','profile','General'],['security','key','Password & Security'],['management','shield','Account Management']];
  return `<div class="page-header sb-settings-head"><div><h1>Account Settings</h1><p>Manage your account information and security.</p></div></div>
    <div id="sbAccountSettings" class="sb-settings-layout"><nav class="panel sb-settings-nav" aria-label="Account settings sections">${items.map(([k,ic,title],i)=>`<button type="button" data-account-section="${k}" class="${i===0?'selected':''}" aria-pressed="${i===0}" onclick="sbAccountSection('${k}')">${iconSvg(ic)}<span>${title}</span></button>`).join('')}</nav>
      <div class="sb-settings-body">
        <section class="panel sb-settings-pane" data-account-pane="general"><div class="sb-settings-title"><span>${iconSvg('profile')}</span><div><h2>Account information</h2><p>Your registered account details.</p></div></div><dl class="sb-settings-facts">${facts.map(([label,value,good])=>`<div><dt>${esc(label)}</dt><dd class="${good?'sb-fact-positive':''}">${esc(value||'Unavailable')}${label==='Email address'?`<span class="sb-email-ownership" id="sbEmailOwnership">${sbEmailGlyph(verified)}</span>`:''}</dd></div>${label==='Email address'?'<div class="sb-email-inline" id="sbEmailInline" hidden></div>':''}`).join('')}</dl></section>
        <section data-account-pane="security" hidden><div class="panel sb-settings-pane"><div class="sb-settings-title"><span>${iconSvg('key')}</span><div><h2>Change password</h2><p>Keep your account secure.</p></div></div><form class="sb-settings-form" oninput="sbPasswordReady(this)" onsubmit="updateAccountPassword(event)"><input type="hidden" name="username" autocomplete="username" value="${esc(account.email||user.email||'')}"><div><label class="input-label" for="pwdNew">New password</label>${passwordInput('pwdNew','Minimum 8 characters','required minlength="8"','new-password','newPassword')}</div><div><label class="input-label" for="pwdConfirm">Confirm new password</label>${passwordInput('pwdConfirm','Repeat new password','required minlength="8"','new-password','confirmPassword')}</div><p class="password-change-feedback" data-password-feedback role="status" aria-live="polite"></p><button class="btn primary" type="submit" disabled>Update password</button></form></div></section>
        <section data-account-pane="management" hidden>${sbContactManagement(user)}${role!=='ADMIN'?`<div class="panel sb-account-deletion sb-settings-pane"><div class="sb-settings-title"><span>${iconSvg('shield')}</span><div><h2>Account management</h2><p>Manage permanent account deletion.</p></div></div><h3>Delete account</h3><p>${role==='STUDENT'?'Request permanent deletion of your account. Administrator approval is required.':'Permanently remove your account.'}</p><button class="btn danger" onclick="${role==='STUDENT'?'studentDeparture()':'openDeleteAccountModal()'}">${role==='STUDENT'?'Request account deletion':'Delete account'}</button></div>`:''}</section>
      </div>
    </div>`;
}

async function updateAccountPassword(e) {
  e.preventDefault();
  const form = e.currentTarget || e.target;
  if (!form) return;
  const newPassword = form.querySelector('[name="newPassword"]')?.value || '';
  const confirmPassword = form.querySelector('[name="confirmPassword"]')?.value || '';
  const btn = form.querySelector('button[type=submit]');
  const buttonLabel = btn ? btn.textContent : 'Update Password';
  const feedback = (message, tone) => {
    const el = form.querySelector('[data-password-feedback]');
    if (!el) return;
    el.textContent = message;
    el.className = 'password-change-feedback' + (tone ? ' is-' + tone : '');
  };
  feedback('', '');
  if (!newPassword) { feedback('Enter a new password.', 'error'); return; }
  if (!confirmPassword) { feedback('Confirm your new password.', 'error'); return; }
  if (newPassword.length < 8) { feedback('New password must be at least 8 characters.', 'error'); return; }
  if (newPassword !== confirmPassword) { feedback('New passwords do not match.', 'error'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    // api() carries the authenticated session cookie on every request.
    await api('/auth/change-password', { method: 'POST', body: JSON.stringify({ newPassword, confirmPassword }) });
    form.reset();
    feedback('Password updated successfully.', 'success');
    toast('Password changed successfully.');
  } catch (err) {
    feedback(err.message || 'Could not update password.', 'error');
    toast('⚠️ ' + (err.message || 'Could not update password.'));
  } finally {
    if (btn) { btn.textContent = buttonLabel; sbPasswordReady(form); }
  }
}

// Screen 38: Preferences
function prefToggleRow(name, label, description, checked, disabled) {
  return `
    <label class="pref-row${disabled ? ' is-locked' : ''}">
      <span class="pref-row-copy">
        <b>${esc(label)}</b>
        <small>${esc(description)}</small>
      </span>
      <span class="pref-switch">
        <input type="checkbox" name="${name}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="${esc(label)}">
        <span class="pref-switch-track" aria-hidden="true"></span>
      </span>
    </label>
  `;
}

function prefVisibilityOption(value, current, title, description) {
  const checked = current === value;
  return `
    <label class="pref-option${checked ? ' is-selected' : ''}">
      <input type="radio" name="profileVisibility" value="${value}" ${checked ? 'checked' : ''} onchange="syncVisibilitySelection(this)">
      <span class="pref-option-body">
        <b>${esc(title)}</b>
        <small>${esc(description)}</small>
      </span>
    </label>
  `;
}

function syncVisibilitySelection(input) {
  const form = input && input.form;
  if (!form) return;
  form.querySelectorAll('.pref-option').forEach(option => {
    option.classList.toggle('is-selected', option.contains(input) && input.checked);
  });
}

function screenPreferences() {
  const prefs = state.preferences || {};
  const privacy = prefs.privacy || {};
  const notifications = prefs.notifications || {};
  const visibility = prefs.profileVisibility || 'VISIBLE';
  const visibilityLabel = visibility === 'CONNECTIONS' ? 'Connections only' : visibility === 'HIDDEN' ? 'Hidden' : 'Visible to eligible users';
  const optionalCategories = ['messages', 'investmentRequests', 'startupUpdates', 'support', 'general'];
  const enabledCount = optionalCategories.filter(key => notifications[key] !== false).length;
  return `
    <div class="page-header">
      <div>
        <h1>Preferences</h1>
        <p>Choose what you share and which in-app updates you receive.</p>
      </div>
    </div>

    <div class="pref-grid">
      <div class="panel pref-card">
        <span class="pref-card-icon">${iconSvg('shield')}</span>
        <h2>Profile Visibility &amp; Privacy</h2>
        <p>Control who can discover your profile and which professional details are visible.</p>
        <div class="pref-card-meta">${esc(visibilityLabel)} · ${privacy.contact ? 'Contact details visible' : 'Contact details hidden'}</div>
        <button class="btn secondary sm" onclick="navigate('privacy-preferences')">Review privacy</button>
      </div>

      <div class="panel pref-card">
        <span class="pref-card-icon">${iconSvg('notifications')}</span>
        <h2>Notification Preferences</h2>
        <p>Choose which in-app activity updates you receive. Security alerts always stay on.</p>
        <div class="pref-card-meta">${enabledCount} of ${optionalCategories.length} optional categories on</div>
        <button class="btn secondary sm" onclick="navigate('notification-preferences')">Review notifications</button>
      </div>
    </div>
  `;
}

function screenPrivacyPreferences() {
  const prefs = state.preferences || {};
  const privacy = prefs.privacy || {};
  const visibility = prefs.profileVisibility || 'VISIBLE';
  const isInvestor = state.user.role === 'INVESTOR';
  return `
    <div class="page-header">
      <div>
        <h1>Profile Visibility &amp; Privacy</h1>
        <p>Control who can find you and what they can see. These settings are saved to your account.</p>
      </div>
    </div>

    <form class="pref-page" onsubmit="savePrivacyPreferences(event)">
      <section class="panel pref-section">
        <div class="pref-section-head">
          <h2>Who can find you</h2>
          <p>Discovery includes investor lists, startup founder details, and search results.</p>
        </div>
        <div class="pref-options">
          ${prefVisibilityOption('VISIBLE', visibility, 'Visible to eligible users', 'Entrepreneurs and investors in the relevant role can discover your profile. Contact details stay hidden unless you enable them below.')}
          ${prefVisibilityOption('CONNECTIONS', visibility, 'Connections only', 'Only people you already message or exchange investment requests with can open your profile.')}
          ${prefVisibilityOption('HIDDEN', visibility, 'Hidden', 'Remove your profile from discovery and direct profile links. Existing conversations are not deleted.')}
        </div>
        <p class="pref-note">Hidden profiles are excluded from discovery and direct profile APIs. Existing conversations remain accessible.</p>
      </section>

      <section class="panel pref-section">
        <div class="pref-section-head">
          <h2>What people can see</h2>
          <p>Turn off any detail you do not want shown to other eligible users.</p>
        </div>
        <div class="pref-list">
          ${prefToggleRow('showBio', 'Biography & summary', 'Your bio and one-line introduction.', privacy.bio !== false)}
          ${prefToggleRow('showOrganization', 'Organization & designation', 'Your company and current role.', privacy.organization !== false)}
          ${prefToggleRow('showLinks', 'Website & LinkedIn', 'Professional links on your profile.', privacy.links !== false)}
          ${prefToggleRow('showIndustry', 'Industry & focus areas', 'Sectors, business models, and focus areas.', privacy.industry !== false)}
          ${prefToggleRow('showExperience', 'Experience & track record', 'Years of experience, investments, and exits.', privacy.experience !== false)}
          ${isInvestor ? prefToggleRow('showInvestorPreferences', 'Investment preferences', 'Ticket range, stages, and preferred geography.', privacy.investorPreferences !== false) : ''}
          ${prefToggleRow('showContact', 'Contact details', 'Your email and mobile number. Off by default.', privacy.contact === true)}
        </div>
      </section>

      <div class="pref-actions">
        <button class="btn primary big" type="submit">Save privacy settings</button>
      </div>
    </form>
  `;
}

async function savePrivacyPreferences(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('button[type=submit]');
  const visibility = form.querySelector('input[name=profileVisibility]:checked')?.value || 'VISIBLE';
  const checked = name => !!(form.elements[name] && form.elements[name].checked);
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    await sbSaveProfileVisibility(visibility);
    await sbSavePrivacyPreferences({
      showBio: checked('showBio'),
      showOrganization: checked('showOrganization'),
      showLinks: checked('showLinks'),
      showIndustry: checked('showIndustry'),
      showExperience: checked('showExperience'),
      showInvestorPreferences: checked('showInvestorPreferences'),
      showContact: checked('showContact')
    });
    toast('Privacy settings saved.');
    navigate('privacy-preferences');
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not save privacy settings.'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Save privacy settings'; }
  }
}

function screenNotificationPreferences() {
  const prefs = state.preferences || {};
  const notifications = prefs.notifications || {};
  return `
    <div class="page-header">
      <div>
        <h1>Notification Preferences</h1>
        <p>Choose which in-app updates you receive. Security alerts are always delivered.</p>
      </div>
    </div>

    <form class="pref-page" onsubmit="saveNotificationPreferences(event)">
      <section class="panel pref-section">
        <div class="pref-section-head">
          <h2>In-app notifications</h2>
          <p>Turning a category off stops new in-app notifications of that type. Existing notifications are kept.</p>
        </div>
        <div class="pref-list">
          ${prefToggleRow('messages', 'Messages', 'New messages in your conversations.', notifications.messages !== false)}
          ${prefToggleRow('investmentRequests', 'Investment requests', 'New requests, acceptances, and declines.', notifications.investmentRequests !== false)}
          ${prefToggleRow('startupUpdates', 'Startup updates', 'Approval and status changes for your startups.', notifications.startupUpdates !== false)}

          ${prefToggleRow('support', 'Support & moderation', 'Support and moderation activity.', notifications.support !== false)}
          ${prefToggleRow('general', 'General activity', 'Other account activity that does not fit above.', notifications.general !== false)}
          ${prefToggleRow('security', 'Security alerts', 'Password changes and critical account notices. Always on.', true, true)}
        </div>
        <p class="pref-note">Security alerts cannot be disabled. Support email replies are separate from these in-app settings.</p>
      </section>

      <div class="pref-actions">
        <button class="btn primary big" type="submit">Save notification settings</button>
      </div>
    </form>
  `;
}

async function saveNotificationPreferences(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('button[type=submit]');
  const checked = name => !!(form.elements[name] && form.elements[name].checked);
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    await sbSaveNotificationPreferences({
      messages: checked('messages'),
      investmentRequests: checked('investmentRequests'),
      startupUpdates: checked('startupUpdates'),

      support: checked('support'),
      general: checked('general')
    });
    toast('Notification settings saved.');
    navigate('notification-preferences');
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not save notification settings.'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Save notification settings'; }
  }
}

// ==========================================================================
// 7. ADMIN PAGES (Screens 39 to 42)
// ==========================================================================

// The profile popover uses focused, compact versions of the full Preferences
// pages. They use the same account-backed APIs, so changes remain visible on
// the dedicated pages and after a portal re-render.
function profileDeliveryPreferencesKey() {
  const user = state.user || {};
  return 'sb_delivery_preferences_' + (user.id || user.email || user.role || 'current');
}

function getProfileDeliveryPreferences() {
  try {
    const raw = localStorage.getItem(profileDeliveryPreferencesKey());
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      email: parsed.email !== false,
      system: parsed.system !== false
    };
  } catch (_error) {
    return { email: true, system: true };
  }
}

function setProfileDeliveryPreferences(preferences) {
  try {
    localStorage.setItem(profileDeliveryPreferencesKey(), JSON.stringify(preferences));
  } catch (_error) {
    // The account preference API still saves the in-app setting when browser
    // storage is unavailable, so this non-critical convenience state is safe.
  }
}

function openPrivacyPreferencesModal() {
  const prefs = state.preferences || {};
  const privacy = prefs.privacy || {};
  const visibility = prefs.profileVisibility || 'VISIBLE';
  const profileVisible = visibility !== 'HIDDEN';
  const discoverable = visibility === 'VISIBLE';

  openModal('Profile Visibility & Privacy', `
    <form class="profile-action-modal" onsubmit="saveProfilePrivacyModal(event)">
      <p class="text-secondary profile-action-intro">Choose whether eligible StartupBridge members can view and discover your profile.</p>
      <div class="pref-list">
        ${prefToggleRow('profileVisible', 'Profile visibility', 'Allow your profile to appear to people you already work with.', profileVisible)}
        ${prefToggleRow('profileDiscoverable', 'Discoverability', 'Allow eligible users to find your profile in search and discovery.', discoverable)}
        ${prefToggleRow('showContact', 'Contact details', 'Show your email and mobile number on your visible profile.', privacy.contact === true)}
      </div>
      <p class="pref-note">Turning profile visibility off removes your profile from discovery. Existing conversations remain available.</p>
      <div class="profile-action-buttons">
        <button class="btn ghost sm" type="button" onclick="closeModal()">Cancel</button>
        <button class="btn primary sm" type="submit">Save privacy settings</button>
      </div>
    </form>
  `);
}

async function saveProfilePrivacyModal(event) {
  event.preventDefault();
  const form = event.currentTarget || event.target;
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const visible = !!form.elements.profileVisible?.checked;
  const discoverable = !!form.elements.profileDiscoverable?.checked;
  const showContact = !!form.elements.showContact?.checked;
  const visibility = !visible ? 'HIDDEN' : (discoverable ? 'VISIBLE' : 'CONNECTIONS');

  if (button) {
    button.disabled = true;
    button.textContent = 'Saving...';
  }
  try {
    await sbSaveProfileVisibility(visibility);
    await sbSavePrivacyPreferences({ showContact: showContact });
    closeModal();
    toast('Privacy settings saved.');
  } catch (error) {
    toast('⚠️ ' + (error.message || 'Could not save privacy settings.'));
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Save privacy settings';
    }
  }
}

function openNotificationPreferencesModal() {
  const notifications = ((state.preferences || {}).notifications) || {};
  const delivery = getProfileDeliveryPreferences();
  const inApp = ['messages', 'investmentRequests', 'startupUpdates', 'support', 'general']
    .some(key => notifications[key] !== false);

  openModal('Notification Preferences', `
    <form class="profile-action-modal" onsubmit="saveNotificationPreferencesModal(event)">
      <p class="text-secondary profile-action-intro">Choose how StartupBridge can keep you informed. Security alerts are always delivered.</p>
      <div class="pref-list">
        ${prefToggleRow('emailNotifications', 'Email notifications', 'Receive non-sensitive updates at your account email address.', delivery.email)}
        ${prefToggleRow('inAppNotifications', 'In-app notifications', 'Receive activity updates in the StartupBridge notification center.', inApp)}
        ${prefToggleRow('systemNotifications', 'System notifications', 'Receive non-critical platform notices and maintenance updates.', delivery.system)}
      </div>
      <p class="pref-note">Password and security alerts stay enabled to protect your account.</p>
      <div class="profile-action-buttons">
        <button class="btn ghost sm" type="button" onclick="closeModal()">Cancel</button>
        <button class="btn primary sm" type="submit">Save notification settings</button>
      </div>
    </form>
  `);
}

async function saveNotificationPreferencesModal(event) {
  event.preventDefault();
  const form = event.currentTarget || event.target;
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const inApp = !!form.elements.inAppNotifications?.checked;
  const current = ((state.preferences || {}).notifications) || {};

  if (button) {
    button.disabled = true;
    button.textContent = 'Saving...';
  }
  try {
    await sbSaveNotificationPreferences({
      messages: inApp ? current.messages !== false : false,
      investmentRequests: inApp ? current.investmentRequests !== false : false,
      startupUpdates: inApp ? current.startupUpdates !== false : false,

      support: inApp ? current.support !== false : false,
      general: inApp ? current.general !== false : false
    });
    setProfileDeliveryPreferences({
      email: !!form.elements.emailNotifications?.checked,
      system: !!form.elements.systemNotifications?.checked
    });
    closeModal();
    toast('Notification settings saved.');
  } catch (error) {
    toast('⚠️ ' + (error.message || 'Could not save notification settings.'));
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Save notification settings';
    }
  }
}

// Screen 39: Admin Dashboard
function screenAdminDashboard() {
  const s = state.stats || {};
  const support = state.supportSummary || {};
  const pending = Number(s.pending || 0);
  const totalStartups = Number(s.startups || 0);

  const openTickets = support.open == null ? "—" : Number(support.open);

  const fundingVolume = Number(s.fundingVolume || 0);
  const recentActivity = (state.auditLogs || []).filter(item => !item.archived).slice(0, 5);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const adminName = (state.user && state.user.name || '').trim().split(/\s+/)[0] || 'StartupBridge';
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  const metrics = [
    { label: 'Pending approvals', value: pending, detail: pending ? 'Awaiting review' : 'Queue clear', icon: 'verification', route: 'originality', tone: 'amber' },
    { label: 'All startups', value: totalStartups, detail: `${Number(s.approved || 0)} approved`, icon: 'startup', route: 'admin-startup-management', tone: 'blue' },

    { label: 'Open tickets', value: openTickets, detail: `${Number(support.unread || 0)} unread`, icon: 'tickets', route: 'admin-support', tone: 'rose' },

  ];
  return `
    <div class="admin-dashboard">
      <header class="admin-dashboard-head">
        <div>
          <p class="admin-dashboard-eyebrow">STARTUPBRIDGE ADMINISTRATION</p>
          <h1>${greeting}, ${esc(adminName)}</h1>
          <p class="admin-dashboard-summary">${pending} pending approval${pending === 1 ? '' : 's'} <span aria-hidden="true">·</span> ${openTickets} open support ticket${openTickets === 1 ? '' : 's'}</p>
        </div>
        <div class="admin-dashboard-date">
          <span class="admin-live-pill"><i aria-hidden="true"></i> LIVE</span>
          <span>${esc(today)}</span>
        </div>
      </header>

      <section class="admin-kpi-grid" aria-label="Live platform metrics">
        ${metrics.map(metric => `
          <button type="button" class="admin-kpi-card tone-${metric.tone}" data-goto="${metric.route}" aria-label="${esc(metric.label)}: ${metric.value}. Open section">
            <span class="admin-kpi-icon">${iconSvg(metric.icon)}</span>
            <span class="admin-kpi-label">${esc(metric.label)}</span>
            <strong class="admin-kpi-value">${metric.value.toLocaleString()}</strong>
            <span class="admin-kpi-detail">${esc(metric.detail)}</span>
          </button>
        `).join('')}
      </section>

      <div class="admin-dashboard-grid">
        <section class="admin-dashboard-panel admin-deal-panel">
          <div class="admin-panel-heading">
            <div>
              <p class="admin-panel-eyebrow">PLATFORM ACTIVITY</p>
              <h2>Platform overview</h2>
            </div>
          </div>

          <div class="admin-funding-summary">
            <span class="admin-funding-orb" aria-hidden="true">${iconSvg('startup')}</span>
            <div>
              <span class="admin-funding-label">Reported funding volume</span>
              <strong>₹${money(fundingVolume)}</strong>
            </div>
            <span class="admin-funding-note">${fundingVolume > 0 ? 'Reported platform total' : 'No funding amounts reported yet'}</span>
          </div>

          <div class="quota-list admin-bars">${[['Entrepreneurs',s.founders],['Investors',s.investors],['Administrators',s.admins]].map(([label,value])=>`<div><div><span>${label}</span><b>${Number(value||0).toLocaleString()}</b></div><progress aria-label="${label}" value="${Number(value||0)}" max="${Math.max(1,Number(s.founders||0)+Number(s.investors||0)+Number(s.admins||0))}"></progress></div>`).join('')}</div>
          <div class="admin-composition-row" aria-label="Account totals" hidden>
            <span><i class="tone-founder"></i> Entrepreneurs <b>${Number(s.founders || 0).toLocaleString()}</b></span>
            <span><i class="tone-investor"></i> Investors <b>${Number(s.investors || 0).toLocaleString()}</b></span>
            <span><i class="tone-admin"></i> Admins <b>${Number(s.admins || 0).toLocaleString()}</b></span>
          </div>
        </section>

        <section class="admin-dashboard-panel admin-activity-panel">
          <div class="admin-panel-heading">
            <div>
              <p class="admin-panel-eyebrow">PLATFORM FEED</p>
              <h2>Live activity</h2>
            </div>
            <button type="button" class="admin-text-link" data-goto="audit">View audit log <span aria-hidden="true">↗</span></button>
          </div>
          <div class="admin-activity-list">
            ${recentActivity.length ? recentActivity.map(item => `
              <button type="button" class="admin-activity-item" data-goto="audit" aria-label="Open audit log: ${esc(item.action)}">
                <span class="admin-activity-mark">${iconSvg('audit')}</span>
                <span class="admin-activity-copy">
                  <strong>${esc(item.action || 'Platform update')}</strong>
                  <small>${esc(item.user || 'System')} <span aria-hidden="true">·</span> ${esc(prettyDate(item.time))}</small>
                </span>
                <span class="admin-activity-arrow" aria-hidden="true">↗</span>
              </button>
            `).join('') : '<p class="admin-empty-activity">Recent platform actions will appear here.</p>'}
          </div>
          <div class="admin-activity-footer">
            <span><i aria-hidden="true"></i> Synced from platform audit logs</span>
            <button type="button" class="admin-clear-activity" onclick="clearRecentAuditActions(this)" title="Archive the entries shown here">Clear recent</button>
          </div>
        </section>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Admin dashboard — Recent Audit Actions panel
// ---------------------------------------------------------------------------

/** Entries rendered in the dashboard panel (archived rows are excluded). */
function recentAuditEntriesHtml() {
    const entries = (state.auditLogs || []).filter(l => !l.archived).slice(0, 8);

    if (!entries.length) {
        return '<p class="text-muted" style="font-size: 13px;">No audit actions logged yet.</p>';
    }

    return entries.map(l => `
            <div class="flex items-center justify-between" style="padding-bottom: 8px; border-bottom: 1px solid var(--border-subtle);">
              <div>
                <b style="font-size: 12px; display: block;">${esc(l.action)}</b>
                <small class="text-muted">${esc(l.user)} · ${l.ip}</small>
              </div>
              <small class="text-muted">${esc(prettyDate(l.time))}</small>
            </div>
        `).join('');
}

let clearRecentAuditBusy = false;

/**
 * Clears the entries shown in the "Recent Audit Actions" panel.
 * The server archives them, so the full audit history stays intact and new
 * actions continue to be recorded normally.
 */
async function clearRecentAuditActions(btn) {
    if (clearRecentAuditBusy) {
        return;
    }

    if (!confirm('Clear the entries shown in Recent Audit Actions? The full audit history is kept and stays available in the Audit Log view.')) {
        return;
    }

    clearRecentAuditBusy = true;

    if (btn) {
        btn.disabled = true;
    }

    try {
        await api('/admin/audit/recent', { method: 'DELETE' });
        await sbLoadAdminAudit();
        render();
        toast('Recent audit actions cleared.');
    } catch (err) {
        toast('⚠️ ' + ((err && err.message) || 'Could not clear recent actions.'));
    } finally {
        clearRecentAuditBusy = false;

        if (btn) {
            btn.disabled = false;
        }
    }
}


const ADMIN_STARTUP_STATUS_CHOICES = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'PAUSED', 'DRAFT','MODIFY'];

let adminStartupManagementState = {
  q: '',
  status: 'ALL',
  verification: 'ALL',
  page: 0,
  size: 20,
  loading: false,
  items: [],
  total: 0,
  totalPages: 0,
  counts: {},
  error: '',
  requestSeq: 0
};

let adminStartupActionBusy = new Set();

function adminStartupStatusLabel(status) {
  return ({ DRAFT:'Draft', MODIFY:'Changes requested', PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', PAUSED: 'Paused' })[status] || status || 'Unknown';
}

function adminStartupStatusTone(status) {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'PENDING') return 'warning';
  if (status === 'MODIFY') return 'modify';
  if (status === 'PAUSED'||status==='DRAFT') return 'neutral';
  return 'primary';
}

function adminStartupVerificationLabel(status) {
  return ({
    VERIFIED: 'Verified',
    REVIEWING: 'In review',
    PENDING: 'Verification pending',
    INCOMPLETE: 'Not verified',
    REJECTED: 'Verification rejected'
  })[status] || status || 'Not verified';
}

function adminStartupVerificationTone(status) {
  if (status === 'VERIFIED') return 'success';
  if (status === 'REVIEWING') return 'warning';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED') return 'danger';
  return '';
}

function adminStartupDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function adminStartupManagementHasFilters() {
  const st = adminStartupManagementState;
  return !!(st.q || st.status !== 'ALL' || st.verification !== 'ALL');
}

// Screen: Startup Management (admin) — all startups, server-side listing.
function screenAdminStartupManagement() {
  setTimeout(() => {
    if (state.view === 'admin-startup-management') loadAdminStartupManagement();
  }, 10);

  return `
    <div class="page-header">
      <div>
        <h1>Startups</h1>
        <p>Review every startup on StartupBridge. Approve or reject submissions, manage verification, and remove records safely.</p>
      </div>
      <button class="btn outline" onclick="loadAdminStartupManagement()">Refresh</button>
    </div>

    <div id="adminStartupManagementContent" aria-live="polite">
      <div class="admin-startup-loading">
        <div class="loading-spinner"></div>
        <p class="text-muted">Loading startups from database...</p>
      </div>
    </div>
  `;
}

async function loadAdminStartupManagement() {
  const st = adminStartupManagementState;
  const seq = ++st.requestSeq;
  st.loading = true;
  st.error = '';
  const container = document.getElementById('adminStartupManagementContent');
  if (container && document.activeElement?.id!=='adminStartupSearchInput') {
    container.innerHTML = `<div class="admin-startup-loading"><div class="loading-spinner"></div><p class="text-muted">Loading startups from database...</p></div>`;
  }

  try {
    const params = new URLSearchParams({
      q: st.q,
      status: st.status,
      verification: st.verification,
      page: String(st.page),
      size: String(st.size)
    });
    const data = await api('/admin/startups/page?' + params.toString());
    if (seq !== st.requestSeq) return;
    st.items = Array.isArray(data.items) ? data.items : [];
    st.total = Number(data.total) || 0;
    st.totalPages = Number(data.totalPages) || 0;
    st.counts = data.counts || {};
    st.page = Number(data.page) || 0;
    st.size = Number(data.size) || st.size;

    // If a deletion removed the last row on the final page, move back.
    if (st.page > 0 && st.items.length === 0 && st.total > 0) {
      st.page = Math.max(0, st.totalPages - 1);
      return loadAdminStartupManagement();
    }

    st.loading = false;
    renderAdminStartupManagementContent();
  } catch (err) {
    if (seq !== st.requestSeq) return;
    st.loading = false;
    st.error = err.message || 'Could not load startups.';
    renderAdminStartupManagementContent();
  }
}

function renderAdminStartupManagementContent() {
  const container = document.getElementById('adminStartupManagementContent');
  if (!container) return;
  const st = adminStartupManagementState;

  if (st.error) {
    container.innerHTML = `
      <div class="panel admin-startup-empty">
        <div class="admin-startup-empty-icon">${iconSvg('startup')}</div>
        <h3>Could not load startups</h3>
        <p class="text-muted">${esc(st.error)}</p>
        <button class="btn primary sm" onclick="loadAdminStartupManagement()">Retry</button>
      </div>`;
    return;
  }

  const counts = st.counts || {};
  const total = st.total || 0;
  const pageStart = total ? st.page * st.size + 1 : 0;
  const pageEnd = total ? Math.min(total, (st.page + 1) * st.size) : 0;
  const hasFilters = adminStartupManagementHasFilters();

  const tabs = ADMIN_STARTUP_STATUS_CHOICES.map(status => {
    const count = status === 'ALL' ? Number(counts.ALL || total) : Number(counts[status] || 0);
    const label = status === 'ALL' ? 'All' : adminStartupStatusLabel(status);
    return `<button type="button" role="tab" aria-selected="${st.status === status}" class="sub-tab-btn ${st.status === status ? 'active' : ''}" onclick="setAdminStartupStatus('${status}')">${label} (${count})</button>`;
  }).join('');

  const rows = st.items.map(s => {
    const status = s.status || 'PENDING';
    const verification = s.verificationStatus || 'INCOMPLETE';
    const initial = esc(initials(s.name).slice(0, 2).toUpperCase() || 'S');
    const logo = s.logoUrl
      ? `<img src="${esc(s.logoUrl)}" alt="" loading="lazy" onerror="this.remove()">`
      : '';
    const code = s.startupCode ? ` · ${esc(s.startupCode)}` : '';
    return `
      <tr>
        <td data-label="Startup">
          <div class="admin-startup-identity">
            <div class="admin-startup-logo"><span>${initial}</span>${logo}</div>
            <div class="admin-startup-identity-copy">
              <b title="${esc(s.name || 'Untitled startup')}">${esc(s.name || 'Untitled startup')}</b>
              <span>#${s.id}${code}</span>
            </div>
          </div>
        </td>
        <td data-label="Founder">${esc(s.founderName || 'Unknown founder')}</td>
        <td data-label="Industry">${esc(s.industry || '—')}${s.category ? `<small class="admin-startup-category">${esc(s.category)}</small>` : ''}</td>
        <td data-label="Submitted">${adminStartupDate(s.createdAt)}</td>
        <td data-label="Status"><span class="pill ${adminStartupStatusTone(status)}">${esc(adminStartupStatusLabel(status))}</span></td>
        <td data-label="Verification"><span class="pill ${adminStartupVerificationTone(verification)}">${esc(adminStartupVerificationLabel(verification))}</span></td>
        <td data-label="Actions" class="admin-startup-actions-cell"><button class="btn sm secondary" onclick="openAdminStartupDetails(${Number(s.id)})">View Details</button></td>
      </tr>`;
  }).join('');

  const pagination = renderAdminStartupPagination();

  container.innerHTML = `
    <div class="admin-startup-toolbar">
      <div class="admin-startup-search-row">
        <input id="adminStartupSearchInput" class="input" type="search" maxlength="120" placeholder="Search startup name or founder..." value="${esc(st.q)}" aria-label="Search startups by name or founder" oninput="liveFilter(this,applyAdminStartupSearch)">
        <button type="button" class="btn primary sm" onclick="applyAdminStartupSearch(document.getElementById('adminStartupSearchInput').value)">Search</button>
        ${hasFilters ? '<button type="button" class="btn ghost sm" onclick="clearAdminStartupFilters()">Clear</button>' : ''}
      </div>
      <div class="admin-startup-verification-filter">
        <label for="adminStartupVerificationFilter">Verification</label>
        <select id="adminStartupVerificationFilter" class="select" onchange="setAdminStartupVerification(this.value)">
          <option value="ALL" ${st.verification === 'ALL' ? 'selected' : ''}>All verification states</option>
          <option value="VERIFIED" ${st.verification === 'VERIFIED' ? 'selected' : ''}>Verified</option>
          <option value="REVIEWING" ${st.verification === 'REVIEWING' ? 'selected' : ''}>In review</option>
          <option value="PENDING" ${st.verification === 'PENDING' ? 'selected' : ''}>Verification pending</option>
          <option value="INCOMPLETE" ${st.verification === 'INCOMPLETE' ? 'selected' : ''}>Not verified</option>
          <option value="REJECTED" ${st.verification === 'REJECTED' ? 'selected' : ''}>Verification rejected</option>
        </select>
      </div>
    </div>

    <div class="admin-startup-summary">
      <span><b>${total}</b> startup${total === 1 ? '' : 's'}</span>
      <span class="text-muted">${total ? `Showing ${pageStart}–${pageEnd} of ${total}` : 'No matching records'}</span>
    </div>

    <div class="sub-tabs-nav admin-startup-tabs" role="tablist" aria-label="Filter startups by status">${tabs}</div>

    ${st.items.length ? `
      <div class="panel admin-startup-table-wrap">
        <table class="table admin-startup-table">
          <thead>
            <tr>
              <th>Startup</th>
              <th>Founder</th>
              <th>Industry</th>
              <th>Submitted</th>
              <th>Status</th>
              <th>Verification</th>
              <th class="admin-startup-actions-head">Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    ` : `
      <div class="panel admin-startup-empty">
        <div class="admin-startup-empty-icon">${iconSvg('startup')}</div>
        <h3>No startups found</h3>
        <p class="text-muted">${hasFilters ? 'Try a different search or clear the filters to see all startups.' : 'Startups created by entrepreneurs will appear here.'}</p>
        ${hasFilters ? '<button type="button" class="btn outline sm" onclick="clearAdminStartupFilters()">Clear filters</button>' : ''}
      </div>
    `}

    ${pagination}
  `;
}

function renderAdminStartupPagination() {
  const st = adminStartupManagementState;
  if (st.totalPages <= 1) return '';
  const pages = [];
  const start = Math.max(0, st.page - 2);
  const end = Math.min(st.totalPages - 1, start + 4);
  if (start > 0) {
    pages.push(0);
    if (start > 1) pages.push('...');
  }
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < st.totalPages - 1) {
    if (end < st.totalPages - 2) pages.push('...');
    pages.push(st.totalPages - 1);
  }

  return `
    <div class="admin-startup-pagination">
      <button type="button" class="btn sm ghost" ${st.page === 0 ? 'disabled' : ''} onclick="goAdminStartupPage(${st.page - 1})">Previous</button>
      <div class="admin-startup-page-numbers">
        ${pages.map(p => typeof p === 'number'
          ? `<button type="button" class="btn sm ${p === st.page ? 'primary' : 'ghost'}" ${p === st.page ? 'aria-current="page"' : ''} onclick="goAdminStartupPage(${p})">${p + 1}</button>`
          : '<span class="admin-startup-page-gap">…</span>').join('')}
      </div>
      <span class="admin-startup-page-label">Page ${st.page + 1} of ${st.totalPages}</span>
      <button type="button" class="btn sm ghost" ${st.page >= st.totalPages - 1 ? 'disabled' : ''} onclick="goAdminStartupPage(${st.page + 1})">Next</button>
    </div>`;
}

function applyAdminStartupSearch(value) {
  adminStartupManagementState.q = String(value || '').trim();
  adminStartupManagementState.page = 0;
  return loadAdminStartupManagement();
}

function setAdminStartupStatus(status) {
  adminStartupManagementState.status = status || 'ALL';
  adminStartupManagementState.page = 0;
  return loadAdminStartupManagement();
}

function setAdminStartupVerification(verification) {
  adminStartupManagementState.verification = verification || 'ALL';
  adminStartupManagementState.page = 0;
  return loadAdminStartupManagement();
}

function clearAdminStartupFilters() {
  const st = adminStartupManagementState;
  st.q = '';
  st.status = 'ALL';
  st.verification = 'ALL';
  st.page = 0;
  loadAdminStartupManagement();
}

function goAdminStartupPage(page) {
  const st = adminStartupManagementState;
  if (page < 0 || (st.totalPages && page >= st.totalPages) || page === st.page) return;
  st.page = page;
  loadAdminStartupManagement();
}

function findAdminStartup(id) {
  const open=document.getElementById('startup-inspection')?.startup;
  if(open&&Number(open.id)===Number(id))return open;
  return adminStartupManagementState.items.find(s => Number(s.id) === Number(id)) || null;
}

function confirmAdminStartupStatus(id, status, expectedStatus) {
  const s = findAdminStartup(id);
  if (!s) return;
  const action = status === 'APPROVED' ? 'Approve' : status === 'REJECTED' ? 'Reject' : status === 'PAUSED' ? 'Pause' : 'Update';
  const detail = status === 'APPROVED'
    ? 'The startup will become visible to eligible investors. This does not verify the founder or grant investor verification.'
    : status === 'REJECTED'
      ? 'The founder will be notified and the startup will no longer be available to investors.'
      : 'The startup will be paused and hidden from investor discovery until resumed.';
  openModal(action + ' startup?', `
    <div class="admin-confirm-copy">
      <p>You are about to <b>${action.toLowerCase()}</b> <b>${esc(s.name || 'this startup')}</b>.</p>
      <p class="text-muted">${detail}</p>
      <p class="text-muted">Current status: <b>${esc(adminStartupStatusLabel(s.status))}</b></p>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn ghost" onclick="closeModal()">Cancel</button>
      <button type="button" id="adminStartupStatusConfirmBtn" class="btn ${status === 'REJECTED' ? 'danger' : status === 'PAUSED' ? 'outline' : 'success'}" onclick="executeAdminStartupStatus(${id}, '${status}', '${expectedStatus}')">${action} startup</button>
    </div>
  `);
}

async function executeAdminStartupStatus(id, status, expectedStatus) {
  const key = 'status:' + id;
  if (adminStartupActionBusy.has(key)) return;
  adminStartupActionBusy.add(key);
  const btn = document.getElementById('adminStartupStatusConfirmBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Saving...';
  }
  try {
    const data = await sbAdminModerate(id, status, expectedStatus);
    closeModal();
    const applied = (data && data.status) || status;
    toast(data && data.unchanged ? `Startup is already ${adminStartupStatusLabel(applied).toLowerCase()}.` : `Startup ${adminStartupStatusLabel(applied).toLowerCase()}.`);
    await loadAdminStartupManagement();
  } catch (err) {
    closeModal();
    toast('⚠️ ' + (err.message || 'Could not update startup status.'));
    await loadAdminStartupManagement();
  } finally {
    adminStartupActionBusy.delete(key);
  }
}

function confirmAdminStartupVerification(id, expectedStatus, expectedVerificationStatus) {
  const s = findAdminStartup(id);
  if (!s) return;
  openModal('Verify startup?', `
    <div class="admin-confirm-copy">
      <p>Mark <b>${esc(s.name || 'this startup')}</b> as <b>Verified</b>?</p>
      <p class="text-muted">Startup verification is separate from approval. This badge confirms the startup record has been reviewed; it does not verify the founder's investor status.</p>
      <p class="text-muted">Current verification: <b>${esc(adminStartupVerificationLabel(s.verificationStatus))}</b></p>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn ghost" onclick="closeModal()">Cancel</button>
      <button type="button" id="adminStartupVerifyConfirmBtn" class="btn primary" onclick="executeAdminStartupVerification(${id}, '${expectedStatus}', '${expectedVerificationStatus}')">Verify startup</button>
    </div>
  `);
}

async function executeAdminStartupVerification(id, expectedStatus, expectedVerificationStatus) {
  const key = 'verify:' + id;
  if (adminStartupActionBusy.has(key)) return;
  adminStartupActionBusy.add(key);
  const btn = document.getElementById('adminStartupVerifyConfirmBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Verifying...';
  }
  try {
    await sbVerifyStartup(id, 'VERIFIED', { expectedStatus, expectedVerificationStatus });
    closeModal();
    toast('Startup verified.');
    await loadAdminStartupManagement();
  } catch (err) {
    closeModal();
    toast('⚠️ ' + (err.message || 'Could not verify startup.'));
    await loadAdminStartupManagement();
  } finally {
    adminStartupActionBusy.delete(key);
  }
}

function confirmAdminStartupDelete(id, expectedStatus) {
  const s = findAdminStartup(id);
  if (!s) return;
  openModal('Delete startup?', `
    <div class="admin-delete-warning">
      <p><b>${esc(s.name || 'This startup')}</b> will be permanently deleted.</p>
      <p>This removes the startup and its related team, updates, milestones, documents, follows, investment requests, conversations, messages, and attachments. The founder account and audit records are preserved.</p>
      <p><b>This action cannot be undone.</b></p>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn ghost" onclick="closeModal()">Cancel</button>
      <button type="button" id="adminStartupDeleteConfirmBtn" class="btn danger" onclick="executeAdminStartupDelete(${id}, '${expectedStatus}')">Delete startup</button>
    </div>
  `);
}

async function executeAdminStartupDelete(id, expectedStatus) {
  const key = 'delete:' + id;
  if (adminStartupActionBusy.has(key)) return;
  const s = findAdminStartup(id);
  const name = s ? s.name : ('#' + id);
  adminStartupActionBusy.add(key);
  const btn = document.getElementById('adminStartupDeleteConfirmBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Deleting...';
  }
  try {
    await sbAdminDeleteStartup(id, expectedStatus);
    closeModal();
    if (adminStartupManagementState.items.length === 1 && adminStartupManagementState.page > 0) {
      adminStartupManagementState.page -= 1;
    }
    toast(`Startup "${name}" deleted.`);
    await loadAdminStartupManagement();
  } catch (err) {
    closeModal();
    toast('⚠️ ' + (err.message || 'Could not delete startup.'));
    await loadAdminStartupManagement();
  } finally {
    adminStartupActionBusy.delete(key);
  }
}


function screenAuditLog() {
  return `
    <div class="page-header">
      <div>
        <h1>Platform Audit Log</h1>
        <p>Comprehensive security trail of admin moderation actions and system logins.</p>
      </div>
    </div>

    <div class="panel" style="padding: 0; overflow-x: auto;">
      ${state.auditLogs.length ? `
        <table class="compare-matrix-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>Administrator</th>
              <th>IP Address</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            ${state.auditLogs.map(l => `
              <tr>
                <td><b>${esc(l.action)}</b></td>
                <td>${esc(l.user)}</td>
                <td><code>${l.ip}</code></td>
                <td class="text-muted">${l.time}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : '<div style="padding: 48px 20px; text-align: center;"><div style="font-size: 34px; margin-bottom: 10px;">📜</div><h3 style="font-size: 16px; font-weight: 800; margin-bottom: 6px;">No audit activity yet</h3><p class="text-muted" style="font-size: 13px;">Admin moderation actions will be recorded here.</p></div>'}
    </div>
`;
}

// Modal Manager
function openModal(title, bodyHtml) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'activeModal';
  overlay.innerHTML = `
    <div class="modal-box" role="dialog" aria-modal="true">
      <div class="modal-head">
        <h3>${title}</h3>
        <button class="btn icon-only ghost" aria-label="Close dialog" onclick="closeModal()">✕</button>
      </div>
      <div class="dialog-body">${bodyHtml}</div>
    </div>
  `;
  overlay.onclick = e => { if (e.target === overlay) closeModal(); };
  document.body.appendChild(overlay);
}

function closeModal() {
  document.getElementById('activeModal')?.remove();
}

// Password recovery: no step labels. Password inputs exist only after server verification.
let recoveryTimer, recoveryToken='', recoveryStage='email', recoveryBusy=false;
function sbClock(seconds){seconds=Math.max(0,Math.ceil(Number(seconds)||0));return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
function openSupportRecoveryModal() {
  clearInterval(recoveryTimer);recoveryToken='';recoveryStage='email';recoveryBusy=false;
  openModal('Reset your password', `<div id="recoveryForm" class="sb-recovery-form">
    <p class="text-muted">Recover access to your StartupBridge account.</p>
    <div id="recoveryEmailPane"><label class="input-label" for="recoveryEmail">Registered email</label><input class="input w-full" id="recoveryEmail" type="email" required autocomplete="email" oninput="recoveryEmailChanged()"></div>
    <button type="button" class="btn primary" id="recoverySend" onclick="submitRecovery(event,'request')">Send verification code</button>
    <div id="recoveryVerifyPane" hidden></div><div id="recoveryPasswordPane" hidden></div>
    <p id="recoveryLimits" class="sb-recovery-limits" aria-live="polite"></p><p id="recoveryMessage" role="status" aria-live="polite"></p>
    <button type="button" class="btn ghost sb-recovery-help" onclick="closeModal();openSupportModal()">Contact Support</button></div>`);
  document.getElementById('activeModal')?.classList.add('sb-recovery-overlay');
  const input=document.getElementById('recoveryEmail'),current=document.getElementById('email');
  if(current?.value?.includes('@'))input.value=current.value;
  input?.focus();
}
function recoveryEmailChanged(){
  clearInterval(recoveryTimer);recoveryToken='';recoveryStage='email';
  const send=document.getElementById('recoverySend');if(!send)return;
  send.hidden=false;send.disabled=recoveryBusy;send.textContent='Send verification code';
  for(const id of ['recoveryVerifyPane','recoveryPasswordPane']){const p=document.getElementById(id);p.hidden=true;p.innerHTML=''}
  document.getElementById('recoveryLimits').textContent='';document.getElementById('recoveryMessage').textContent='';
}
function sbCodeBoxes(){return `<div class="sb-code-boxes" role="group" aria-label="Six-digit verification code">${Array.from({length:6},(_,i)=>`<input class="input" type="text" inputmode="numeric" aria-label="Code digit ${i+1}" autocomplete="${i===0?'one-time-code':'off'}" maxlength="6" oninput="sbCodeInput(this)" onkeydown="sbCodeKey(event,this)" onpaste="sbCodePaste(event,this)">`).join('')}</div>`}
function sbCodeInput(el){const list=[...el.parentElement.querySelectorAll('input')],i=list.indexOf(el),digits=el.value.replace(/\D/g,'');el.value='';[...digits].slice(0,6-i).forEach((x,j)=>list[i+j].value=x);if(digits)list[Math.min(5,i+digits.length)].focus()}
function sbCodeKey(e,el){if(e.key==='Backspace'&&!el.value&&el.previousElementSibling){el.previousElementSibling.focus();el.previousElementSibling.value='';e.preventDefault()}}
function sbCodePaste(e,el){e.preventDefault();const text=(e.clipboardData?.getData('text')||'').replace(/\D/g,'');const first=text.length===6?el.parentElement.firstElementChild:el;first.value=text;sbCodeInput(first)}
function recoveryShowCode(){const pane=document.getElementById('recoveryVerifyPane');recoveryStage='code';pane.hidden=false;pane.innerHTML=`<label class="input-label">Verification code</label>${sbCodeBoxes()}<button type="button" class="btn primary w-full" id="recoveryVerify" onclick="submitRecovery(event,'verify')">Verify code</button>`;pane.querySelector('input')?.focus()}
function recoveryShowPassword(){const pane=document.getElementById('recoveryPasswordPane');recoveryStage='password';document.getElementById('recoveryVerifyPane').hidden=true;document.getElementById('recoveryVerifyPane').innerHTML='';document.getElementById('recoveryEmailPane').hidden=true;document.getElementById('recoverySend').hidden=true;pane.hidden=false;pane.innerHTML=`<p class="sb-email-verified">✓ Email successfully verified</p><form class="sb-recovery-form" onsubmit="submitRecovery(event,'reset')"><div><label class="input-label" for="recoveryPassword">New password</label>${passwordInput('recoveryPassword','Minimum 8 characters','required minlength="8"','new-password')}</div><div><label class="input-label" for="recoveryConfirm">Confirm password</label>${passwordInput('recoveryConfirm','Repeat new password','required minlength="8"','new-password')}</div><button class="btn primary" id="recoveryReset" type="submit">Reset password</button></form>`;pane.querySelector('input')?.focus()}
function recoveryDisplay(d,field){
  clearInterval(recoveryTimer);const send=document.getElementById('recoverySend'), limits=document.getElementById('recoveryLimits'),start=Date.now();
  const tick=()=>{if(!field.isConnected){clearInterval(recoveryTimer);return}const elapsed=Math.floor((Date.now()-start)/1000),wait=Math.max(0,(Number(d.retryAfter)||0)-elapsed),expires=Math.max(0,(Number(d.expiresIn)||0)-elapsed);
    if(recoveryStage==='password'){limits.textContent='';clearInterval(recoveryTimer);return}
    send.disabled=recoveryBusy||wait>0;send.textContent=wait?'Resend in '+sbClock(wait):'Send verification code';
    limits.textContent=`${Number(d.remainingRequests)||0} requests remaining · ${expires?Number(d.remainingAttempts)||0:0} attempts remaining${expires?' · Expires in '+sbClock(expires):recoveryStage==='code'?' · Code expired':''}`;
    const verify=document.getElementById('recoveryVerify');if(verify)verify.disabled=recoveryBusy||!expires||!d.remainingAttempts;
    if(!wait&&!expires)clearInterval(recoveryTimer);
  };tick();if(d.retryAfter||d.expiresIn)recoveryTimer=setInterval(tick,1000);
}
async function submitRecovery(event,action){
  event?.preventDefault();const form=document.getElementById('recoveryForm');if(!form||recoveryBusy)return;
  const field=document.getElementById('recoveryEmail');if(!field.reportValidity())return;
  const email=field.value.trim(),message=document.getElementById('recoveryMessage'),payload={email};
  if(action==='verify'){if(recoveryStage!=='code')return;payload.code=[...form.querySelectorAll('.sb-code-boxes input')].map(x=>x.value).join('');if(!/^\d{6}$/.test(payload.code)){message.textContent='Enter all six digits.';return}}
  if(action==='reset'){if(recoveryStage!=='password'||!recoveryToken)return;payload.resetToken=recoveryToken;payload.password=document.getElementById('recoveryPassword').value;payload.confirmPassword=document.getElementById('recoveryConfirm').value;if(payload.password.length<8||payload.password!==payload.confirmPassword){message.textContent='Enter matching passwords of at least 8 characters.';return}}
  const button=document.getElementById(action==='request'?'recoverySend':action==='verify'?'recoveryVerify':'recoveryReset');if(!button||button.disabled)return;
  const original=button.textContent;button.disabled=true;button.textContent=action==='request'?'Sending…':action==='verify'?'Verifying…':'Resetting…';recoveryBusy=true;field.disabled=true;
  let result;
  try{const d=await api('/auth/recovery/'+action,{method:'POST',body:payload});if(!form.isConnected||field.value.trim()!==email)return;result=d;
    message.textContent=d.message||'';message.className=d.ok?'text-success':'field-error';
    if(action==='request'&&d.ok)recoveryShowCode();
    if(action==='verify'&&d.ok&&d.resetToken){recoveryToken=d.resetToken;clearInterval(recoveryTimer);recoveryShowPassword();document.getElementById('recoveryLimits').textContent='';message.textContent='';}
    if(action==='reset'&&d.ok){recoveryToken='';clearInterval(recoveryTimer);closeModal();toast(d.message);return}
    if(action==='reset'&&d.restart){recoveryEmailChanged();message.textContent=d.message}
  }catch(e){if(form.isConnected){message.textContent=e.message;message.className='field-error'}}
  finally{if(form.isConnected){recoveryBusy=false;field.disabled=false;button.disabled=false;button.textContent=original;if(result&&action!=='reset'&&recoveryStage!=='password')recoveryDisplay(result,field)}}
}
// Optional account email verification (same limits, separate backend challenge).
let sbEmailTimer,sbEmailBusy=false;
async function sbEmailRequest(){await sbEmailAction('request')}
async function sbEmailAction(action){
  const root=document.getElementById('sbEmailInline'),ownership=document.getElementById('sbEmailOwnership');if(!root||!ownership||sbEmailBusy)return;
  const owner=state.user;const code=root.querySelector('input')?.value||'';
  if(action==='verify'&&!/^\d{6}$/.test(code)){root.querySelector('[role=status]').textContent='Enter six digits.';return}
  sbEmailBusy=true;root.hidden=false;root.innerHTML='<p role="status">'+(action==='request'?'Sending verification code…':'Verifying…')+'</p>';ownership.querySelector('button')?.setAttribute('disabled','');clearInterval(sbEmailTimer);
  try{const d=await api('/auth/email-verification/'+action,{method:'POST',body:action==='verify'?{code}:{}});if(!root.isConnected||state.user!==owner)return;
    if(d.verified){state.user.emailVerified='YES';if(state.preferences?.account)state.preferences.account.emailVerified='YES';ownership.innerHTML=sbEmailGlyph(true);root.hidden=true;root.innerHTML='';return}
    root.innerHTML=`<p role="status" class="${d.ok?'text-success':'field-error'}">${esc(d.message||'')}</p>${d.expiresIn>0?'<div class="sb-email-code-row"><input class="input" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="Six-digit code" aria-label="Verification code"><button class="btn primary sm" type="button" onclick="sbEmailAction(&quot;verify&quot;)">Verify</button></div>':''}<div class="sb-email-actions"><small id="sbEmailCountdown"></small><button class="btn ghost sm" id="sbEmailResend" type="button" onclick="sbEmailRequest()">Resend</button><button class="btn ghost sm" type="button" onclick="sbEmailCancel()">Cancel</button></div>`;
    const started=Date.now(),tick=()=>{if(!root.isConnected||root.hidden){clearInterval(sbEmailTimer);return}const delta=Math.floor((Date.now()-started)/1000),wait=Math.max(0,(d.retryAfter||0)-delta),expires=Math.max(0,(d.expiresIn||0)-delta);root.querySelector('#sbEmailCountdown').textContent=expires?'Expires in '+sbClock(expires)+' · '+d.remainingAttempts+' attempts left':'';const resend=root.querySelector('#sbEmailResend');resend.disabled=wait>0;resend.textContent=wait?'Resend in '+sbClock(wait):'Resend';const verify=root.querySelector('.sb-email-code-row button');if(verify)verify.disabled=!expires||!d.remainingAttempts;};tick();sbEmailTimer=setInterval(tick,1000);
  }catch(e){if(root.isConnected)root.innerHTML=`<p role="status" class="field-error">${esc(e.message)}</p><button class="btn ghost sm" onclick="sbEmailCancel()">Close</button>`}
  finally{sbEmailBusy=false;ownership.querySelector('button')?.removeAttribute('disabled')}
}
function sbEmailCancel(){clearInterval(sbEmailTimer);const root=document.getElementById('sbEmailInline');if(root){root.hidden=true;root.innerHTML=''}}

// ==========================================================================
// SUPPORT MESSAGES — centralized ticket system
// Landing + Entrepreneur + Investor -> Admin Support Messages (MySQL)
// ==========================================================================
let supportState = { list: [], active: null, adminList: [], adminActive: null, filter: 'ALL', search: '', category: 'ALL', source: 'ALL', role: 'ALL' };
let supportPollTimer = null;

function supportCategories() {
  return (typeof SUPPORT_CATEGORIES !== 'undefined' && SUPPORT_CATEGORIES.length) ? SUPPORT_CATEGORIES : ['Account & Login', 'Password / Authentication', 'Startup', 'Investor', 'Messaging', 'AI Features', 'Technical Issue', 'Report a Problem', 'Other'];
}

function supportStatusBadge(s) {
  const map = { NEW: 'primary', OPEN: 'primary', IN_PROGRESS: 'warning', WAITING_FOR_USER: 'warning', RESOLVED: 'success', CLOSED: 'muted' };
  return `<span class="pill ${(map[s] || 'primary')}">${esc(s || 'OPEN').replace(/_/g, ' ')}</span>`;
}

function openSupportModal() {
  const logged = state.user && state.user.id;
  const cats = supportCategories().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  const visitorFields = logged ? '' : `
    <div class="input-group"><label class="input-label">Full Name</label><input class="input" id="supName" type="text" placeholder="Your full name" value=""></div>
    <div class="input-group"><label class="input-label">Email Address</label><input class="input" id="supEmail" type="email" placeholder="name@example.com" value=""></div>`;
  openModal('Contact StartupBridge Support', `
    <p class="text-secondary" style="font-size:13px;margin-bottom:12px;">Need help? Send us a message and our support team will review your request.</p>
    <div style="display:grid;gap:10px;">
      ${visitorFields}
      <div class="input-group"><label class="input-label">Subject</label><input class="input" id="supSubject" type="text" placeholder="Brief summary of your issue"></div>
      <div class="input-group"><label class="input-label">Category</label><select class="input" id="supCategory">${cats}</select></div>
      <div class="input-group"><label class="input-label">Message</label><textarea class="input" id="supMessage" rows="4" placeholder="Describe your issue in detail"></textarea></div>
      <button class="btn primary big w-full" id="supSendBtn" onclick="submitSupportModal()">Send Message</button>
    </div>
  `);
}

async function submitSupportModal() {
  const btn = document.getElementById('supSendBtn');
  const subject = (document.getElementById('supSubject')?.value || '').trim();
  const category = document.getElementById('supCategory')?.value || 'Other';
  const message = (document.getElementById('supMessage')?.value || '').trim();
  const logged = state.user && state.user.id;
  if (!subject) { toast('Please enter a subject.'); return; }
  if (!message) { toast('Please describe your issue.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
  try {
    if (logged) {
      const source = state.user.role === 'INVESTOR' ? 'INVESTOR_PORTAL' : state.user.role === 'ENTREPRENEUR' ? 'ENTREPRENEUR_PORTAL' : state.user.role === 'STUDENT' ? 'STUDENT_PORTAL' : '';
      const d = await sbSupportCreate(subject, category, message, source);
      closeModal();
      toast('Your support request has been submitted. Ticket: ' + (d.ticketNumber || ''));
      await sbSupportMy();
      if (state.view === 'my-support' || state.view === 'support') render();
    } else {
      const name = (document.getElementById('supName')?.value || '').trim();
      const email = (document.getElementById('supEmail')?.value || '').trim();
      if (!name) { toast('Please enter your full name.'); return; }
      if (!email) { toast('Please enter your email address.'); return; }
      const d = await sbSupportPublic({ name, email, subject, category, message });
      closeModal();
      openModal('Support request submitted', `
        <div class="text-center" style="padding:8px 0;">
          <div style="font-size:34px;">✓</div>
          <h3>Support request submitted</h3>
          <p class="text-secondary">Ticket ID: <b>${esc(d.ticketNumber || '')}</b></p>
          <p class="text-secondary" style="font-size:12px;">Please keep this ID for reference.</p>
        </div>
      `);
    }
  } catch (e) {
    toast('⚠️ ' + (e.message || 'Could not submit support request.'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Send Message'; }
  }
}

function screenMySupport() {
  const list = state.supportTickets || [];
  return `
    <div class="page-header"><div><h2>${state.user.role==='STUDENT'?studioIcon('tickets'):''}My Support Requests</h2><p class="text-secondary">Track your conversations with StartupBridge support.</p></div>
    <button class="btn primary sm" onclick="openSupportModal()">Contact Support</button></div>
    <div class="panel" style="padding:14px;">
      ${list.length ? list.map(t => `
        <button class="support-row" onclick="openUserTicket('${esc(t.ticketNumber)}')">
          <span><b>${esc(t.ticketNumber)}</b> — ${esc(t.subject)}<br><small class="text-muted">${esc(t.category)} · ${esc(t.createdAt || '').slice(0, 10)}</small></span>
          ${supportStatusBadge(t.status)}
        </button>`).join('') : emptyList('No support requests yet')}
    </div>
    <div id="userTicketDetail"></div>
  `;
}

async function openUserTicket(ticketNumber) {
  try {
    const d = await sbSupportDetail(ticketNumber);
    const el = document.getElementById('userTicketDetail');
    if (!el) return;
    el.innerHTML = `
      <div class="panel" style="margin-top:12px;padding:16px;">
        <h3>${esc(d.ticketNumber)} — ${esc(d.subject)}</h3>
      ${d.role==='STUDENT'&&d.userId&&!d.accountDeleted?`<button class="btn secondary sm" onclick="sbManagePortrait(${Number(d.userId)})">Manage ID portrait</button>`:''}
      ${d.deletion?departurePanel(d):""}
      ${d.activeAppeal&&state.user.role==="ADMIN"?'<div id="cardReview"></div>':""}
        <p class="text-secondary" style="font-size:12px;">${esc(d.category)} · ${supportStatusBadge(d.status)}</p>
        <div class="support-thread">${(d.messages || []).map(m => `
          <div class="support-msg ${m.senderType === 'ADMIN' ? 'admin' : 'user'}"><b>${m.senderType === 'ADMIN' ? 'ADMIN' : 'YOU'}</b><p>${esc(m.message)}</p><small>${esc(m.createdAt || '').slice(0, 16).replace('T', ' ')}</small></div>`).join('')}
        </div>
        ${['RESOLVED', 'CLOSED'].includes(d.status) ? '<p class="text-muted" style="font-size:12px;">This ticket is resolved. Reply to reopen it.</p>' : ''}
        <div style="display:flex;gap:8px;margin-top:10px;"><input class="input" id="userReplyText" placeholder="Write your reply..."><button class="btn primary sm" onclick="sendUserReply('${esc(d.ticketNumber)}')">Send</button></div>
      </div>`;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) { toast('⚠️ ' + (e.message || 'Could not open ticket.')); }
}

async function sendUserReply(ticketNumber) {
  const v = (document.getElementById('userReplyText')?.value || '').trim();
  if (!v) { toast('Please write a reply.'); return; }
  try {
    await sbSupportReply(ticketNumber, v);
    await sbSupportMy();
    openUserTicket(ticketNumber);
    toast('Reply sent.');
  } catch (e) { toast('⚠️ ' + (e.message || 'Could not send reply.')); }
}

function screenAdminSupport() {
  startSupportPolling();
  setTimeout(()=>{if(state.view==='admin-support')loadAdminSupport()},0);
  const s = supportState;
  return `
    <div class="page-header"><div><h2>💬 Support Messages</h2><p class="text-secondary">All requests from the landing page and user portals.</p></div>
    <div class="ev-actions"><button class="btn secondary sm" onclick="loadAdminSupport()">Refresh</button><button class="btn primary sm" id="sbSupportFilterBtn" aria-expanded="false" aria-haspopup="dialog" onclick="sbOpenSupportFilters(this)">${iconSvg('sliders')} Filter <span id="sbFilterCount">${sbFilterCount()}</span></button></div></div>
    <div class="support-summary" id="supportSummary">Loading summary...</div>
    <div class="support-layout">
      <div class="panel support-list" id="adminSupportList"><p class="text-muted">Loading tickets...</p></div>
      <div class="panel support-detail" id="adminSupportDetail"><p class="text-muted">Select a ticket to view the conversation.</p></div>
    </div>
  `;
}

function supportFilterChanged() {
  supportState.search = document.querySelector('[data-portal-search]')?.value || '';
  sbClearTicketDetail();
  supportState.filter = document.getElementById('supStatusF')?.value || 'ALL';
  supportState.category = document.getElementById('supCatF')?.value || 'ALL';
  supportState.source = document.getElementById('supSrcF')?.value || 'ALL';
  loadAdminSupport();
}

let supportRevision=0;
async function loadAdminSupport() {
  const rev=++supportRevision;
  try {
    const sum = await sbAdminSupportSummary();
    state.supportSummary = sum;
    const el = document.getElementById('supportSummary');
    if (el) el.innerHTML = `
      <div class="stat-card"><b>${sum.open ?? 0}</b><span>Open</span></div>
      <div class="stat-card"><b>${sum.inProgress ?? 0}</b><span>In Progress</span></div>
      <div class="stat-card"><b>${sum.waiting ?? 0}</b><span>Waiting</span></div>
      <div class="stat-card"><b>${sum.resolved ?? 0}</b><span>Resolved</span></div>`;
    updateSupportBadge(sum.unread || 0);
    const params = { status: supportState.filter, category: supportState.category, source: supportState.source, q: supportState.search };
    const list = await sbAdminSupportList(params);
    if(rev!==supportRevision)return;
    supportState.adminList = list || [];
    if(supportState.adminActive&&!supportState.adminList.some(t=>t.ticketNumber===supportState.adminActive.ticketNumber))sbClearTicketDetail();
    const box = document.getElementById('adminSupportList');
    if (box) box.innerHTML = supportState.adminList.length ? supportState.adminList.map(t => `
      <button class="support-row ${t.adminRead ? '' : 'unread'}" onclick="openAdminTicket('${esc(t.ticketNumber)}')">
        <span><b>${esc(t.ticketNumber)}</b> — ${esc(t.subject)}<br><small class="text-muted">${esc(t.name)} · ${esc(t.email)} · ${esc(t.role)} · ${esc(t.source)}</small></span>
        ${supportStatusBadge(t.status)}
      </button>`).join('') : emptyList('No support tickets');
  } catch (e) {
    const box = document.getElementById('adminSupportList');
    if (box) box.innerHTML = `<p class="text-muted">Could not load tickets: ${esc(e.message || '')}</p>`;
  }
}

async function openAdminTicket(ticketNumber) {
  const request=++sbTicketRevision;
  try {
    const d = await sbAdminSupportDetail(ticketNumber);
    if(request!==sbTicketRevision||state.view!=='admin-support')return;
    supportState.adminActive = d;
    if(d.activeAppeal)queueMicrotask(()=>reviewCard(d.ticketNumber));
    const el = document.getElementById('adminSupportDetail');
    if (!el) return;
    el.scrollIntoView?.({block:'start'});
    el.innerHTML = `
      <h3>${esc(d.ticketNumber)} — ${esc(d.subject)}</h3>
      ${d.role==='STUDENT'&&d.userId&&!d.accountDeleted?`<button class="btn secondary sm" onclick="sbManagePortrait(${Number(d.userId)})">Manage ID portrait</button>`:''}
      ${d.deletion?departurePanel(d):""}
      ${d.activeAppeal&&state.user.role==="ADMIN"?'<div id="cardReview"></div>':""}
      <div class="support-meta">
        <span><b>User:</b> ${esc(d.name)}</span><span><b>Email:</b> ${esc(d.email)}</span>
        <span><b>Role:</b> ${esc(d.role)}</span><span><b>Source:</b> ${esc(d.source)}</span>
        <span><b>Category:</b> ${esc(d.category)}</span><span><b>Status:</b> ${supportStatusBadge(d.status)}</span>
        <span><b>Created:</b> ${esc((d.createdAt || '').slice(0, 16).replace('T', ' '))}</span>
        <span><b>Updated:</b> ${esc((d.updatedAt || '').slice(0, 16).replace('T', ' '))}</span>
      </div>
      <div class="support-thread">${(d.messages || []).map(m => `
        <div class="support-msg ${m.senderType === 'ADMIN' ? 'admin' : 'user'}"><b>${esc(m.senderType)} · ${esc(m.senderName || '')}</b><p>${esc(m.message)}</p><small>${esc((m.createdAt || '').slice(0, 16).replace('T', ' '))}</small></div>`).join('')}
      </div>
      ${d.accountDeleted?'<p class="pref-note">Account deleted. Replies and status changes are disabled.</p>':`<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><textarea class="input" rows="4" id="adminReplyText" placeholder="Write your response..." style="flex:1;min-width:200px;"></textarea>${assistBox('support',ticketNumber,'reply')}<button class="btn primary sm" onclick="sendAdminReply('${esc(d.ticketNumber)}')">Send Reply</button></div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
        <select class="input" id="adminStatusSel" style="max-width:220px;">${['NEW', 'OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'].map(x => `<option ${d.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <button class="btn secondary sm" onclick="changeAdminStatus('${esc(d.ticketNumber)}')">Update Status</button>
        <button class="btn secondary sm" onclick="resolveAdminTicket('${esc(d.ticketNumber)}')">Mark as Resolved</button>
        <button class="btn danger sm" id="adminDeleteBtn" onclick="deleteAdminTicket('${esc(d.ticketNumber)}')">Delete</button>
      </div>`}`;
    loadAdminSupport();
  } catch (e) { toast('⚠️ ' + (e.message || 'Could not open ticket.')); }
}

async function sendAdminReply(ticketNumber) {
  const v = (document.getElementById('adminReplyText')?.value || '').trim();
  if (!v) { toast('Please write a response.'); return; }
  try { await sbAdminSupportReply(ticketNumber, v); toast('Reply sent.'); openAdminTicket(ticketNumber); }
  catch (e) { toast('⚠️ ' + (e.message || 'Could not send reply.')); }
}

async function changeAdminStatus(ticketNumber) {
  const v = document.getElementById('adminStatusSel')?.value || 'OPEN';
  try { await sbAdminSupportStatus(ticketNumber, v); toast('Status updated.'); openAdminTicket(ticketNumber); }
  catch (e) { toast('⚠️ ' + (e.message || 'Could not update status.')); }
}

async function resolveAdminTicket(ticketNumber) {
  try { await sbAdminSupportStatus(ticketNumber, 'RESOLVED'); toast('Ticket resolved.'); openAdminTicket(ticketNumber); }
  catch (e) { toast('⚠️ ' + (e.message || 'Could not resolve.')); }
}

async function deleteAdminTicket(ticketNumber) {
  if (!confirm('Permanently delete support ticket ' + ticketNumber + '? This cannot be undone.')) return;
  const btn = document.getElementById('adminDeleteBtn');
  if (btn) btn.disabled = true;
  try {
    await sbAdminSupportDelete(ticketNumber);
    supportState.adminList = (supportState.adminList || []).filter(t => t.ticketNumber !== ticketNumber);
    supportState.adminActive = null;
    const detail = document.getElementById('adminSupportDetail');
    if (detail) detail.innerHTML = '<p class="text-muted">Select a ticket to view the conversation.</p>';
    const box = document.getElementById('adminSupportList');
    if (box) box.innerHTML = supportState.adminList.length ? supportState.adminList.map(t => `
      <button class="support-row ${t.adminRead ? '' : 'unread'}" onclick="openAdminTicket('${esc(t.ticketNumber)}')">
        <span><b>${esc(t.ticketNumber)}</b> — ${esc(t.subject)}<br><small class="text-muted">${esc(t.name)} · ${esc(t.email)} · ${esc(t.role)} · ${esc(t.source)}</small></span>
        ${supportStatusBadge(t.status)}
      </button>`).join('') : emptyList('No support tickets');
    try {
      const sum = await sbAdminSupportSummary();
    state.supportSummary = sum;
      const el = document.getElementById('supportSummary');
      if (el) el.innerHTML = `
        <div class="stat-card"><b>${sum.open ?? 0}</b><span>Open</span></div>
        <div class="stat-card"><b>${sum.inProgress ?? 0}</b><span>In Progress</span></div>
        <div class="stat-card"><b>${sum.waiting ?? 0}</b><span>Waiting</span></div>
        <div class="stat-card"><b>${sum.resolved ?? 0}</b><span>Resolved</span></div>`;
      updateSupportBadge(sum.unread || 0);
    } catch (e) { /* summary refresh best-effort */ }
    toast('Ticket deleted.');
  } catch (e) {
    toast('⚠️ ' + (e.message || 'Could not delete ticket.'));
    if (btn) btn.disabled = false;
  }
}

function updateSupportBadge(n) {
  const b = document.getElementById('supportBadge');
  if (!b) return;
  b.textContent = n;
  b.style.display = n > 0 ? '' : 'none';
}

function startSupportPolling() {
  if (supportPollTimer) return;
  const tick = async () => {
    try {
      if (state.user && state.user.role === 'ADMIN') {
        const sum = await sbAdminSupportSummary();
    state.supportSummary = sum;
        updateSupportBadge(sum.unread || 0);
        if (state.view === 'admin-support' && document.getElementById('adminSupportList') && !supportState.adminActive) await loadAdminSupport();
      } else if (state.user && state.user.id) {
        await sbSupportMy();
      }
    } catch (e) {}
  };
  supportPollTimer = setInterval(tick, 15000);
  setTimeout(() => { if (state.view === 'admin-support') loadAdminSupport(); if ((state.view === 'my-support' || state.view === 'support')) sbSupportMy().then(() => { if (state.view === 'my-support') render(); }); }, 50);
}

// Initial Bootstrapper




function startupDetailActions(s){
    const status=s.status||'PENDING',verification=s.verificationStatus||'INCOMPLETE';
    let actions = '';

    if (status !== 'DRAFT') actions += `<button class="btn sm secondary" onclick="openLatestReview(${s.id})">Review evidence</button>`;
    if(status==='APPROVED'){
      if (verification !== 'VERIFIED') {
        actions += `<button type="button" class="btn sm primary" onclick="confirmAdminStartupVerification(${s.id}, '${status}', '${verification}')">Verify</button>`;
      }
      actions += `<button type="button" class="btn sm outline" onclick="confirmAdminStartupStatus(${s.id}, 'PAUSED', '${status}')">Pause</button>`;

    } else if (status === 'PAUSED') {
      actions += `<button type="button" class="btn sm success" onclick="confirmAdminStartupStatus(${s.id}, 'APPROVED', '${status}')">Resume</button>`;

    }
    actions += `<button type="button" class="btn sm danger" onclick="confirmAdminStartupDelete(${s.id}, '${status}')">Delete</button>`;

    return actions;
}
async function openAdminStartupDetails(id){
  if(state.user?.role!=='ADMIN')return;
  openModal('Startup details','<div id="startup-inspection">Loading startup…</div>');
  const box=document.getElementById('startup-inspection');
  try{
    const s=await api('/startups/'+Number(id));
    if(!box.isConnected)return;
    const row=adminStartupManagementState.items?.find(x=>x.id==id)||{};
    box.startup={...row,...s,id:Number(id)};
    const entries=[['Founder',s.founder?.name||row.founderName],['Industry',s.industry],['Stage',s.fundingStage],['Status',s.status],['Verification',s.verificationStatus],['Problem',s.problem],['Solution',s.solution],['Product',s.productDetails],['Technology',s.technology],['Customers',s.targetCustomers],['Business model',s.businessModel],['Traction',s.tractionMetrics],['Funding required',s.fundingRequired==null?'':'₹'+money(s.fundingRequired)],['Current revenue',s.currentRevenue==null?'':'₹'+money(s.currentRevenue)]];
    box.innerHTML=`<h2>${esc(s.name)}</h2><dl class="startup-facts">${entries.map(([k,v])=>`<dt>${k}</dt><dd>${esc(String(v??'').trim()||'Not provided')}</dd>`).join('')}</dl>
    <section id="startupEvidence"><p>Loading supporting documents and review…</p></section>
    <div class="profile-ops">${startupDetailActions({...row,...s,id:Number(id)})}</div>`;
    const evidence=box.querySelector('#startupEvidence');
    const [docs,reviews]=await Promise.allSettled([api('/documents'),api('/evolution/reviews')]);
    if(!box.isConnected)return;
    const files=(docs.value||[]).filter(x=>x.startupId==id);
    const latest=(reviews.value||[]).filter(x=>x.sid==id).sort((a,b)=>b.revision-a.revision)[0];
    const links=files.map(x=>typeof x.fileUrl==='string'&&/^\/(?!\/)/.test(x.fileUrl)
      ?`<a href="${esc(API.replace(/\/api$/,'')+x.fileUrl)}" target="_blank" rel="noopener">${esc(x.fileName)}</a>`:esc(x.fileName)).join('<br>');
    evidence.innerHTML=`<h3>Supporting documents</h3><p>${links||(docs.status==='rejected'?'Documents unavailable.':'No documents uploaded.')}</p>
      <h3>Originality review</h3><p>${latest?`Version ${Number(latest.revision)} · ${esc(latest.phase)} · Similarity ${latest.score==null?'not scored':Number(latest.score)+'%'}`:reviews.status==='rejected'?'Review unavailable.':'No review yet.'}</p>`;
  }catch(e){box.textContent=e.message}
}