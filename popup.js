// Get DOM elements
const toggle = document.getElementById('sfwToggle');
const unfollowedOnlyToggle = document.getElementById('unfollowedOnlyToggle');
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const blurSlider = document.getElementById('blurSlider');
const blurValue = document.getElementById('blurValue');
const userInput = document.getElementById('userInput');
const addUserBtn = document.getElementById('addUserBtn');
const userList = document.getElementById('userList');
const hideFilteredToggle = document.getElementById('hideFilteredToggle');

let blockedUsers = [];
let unfollowedOnly = false;

// Load current state on startup
chrome.storage.sync.get(['sfwEnabled', 'blurAmount', 'blockedUsers', 'unfollowedOnly', 'hideFilteredUsers'], (result) => {
  const isEnabled = result.sfwEnabled !== false; // Enabled by default
  const blurAmount = result.blurAmount || 15; // Default 15px
  blockedUsers = result.blockedUsers || []; // Default empty list
  unfollowedOnly = result.unfollowedOnly || false; // Default disabled
  const hideFiltered = result.hideFilteredUsers || false; // Default disabled

  toggle.checked = isEnabled;
  unfollowedOnlyToggle.checked = unfollowedOnly;
  hideFilteredToggle.checked = hideFiltered;
  blurSlider.value = blurAmount;
  blurValue.textContent = `${blurAmount}px`;

  updateStatus(isEnabled);
  renderUserList();
});

// Listen for toggle changes
toggle.addEventListener('change', async (e) => {
  const isEnabled = e.target.checked;

  // Save state
  await chrome.storage.sync.set({ sfwEnabled: isEnabled });

  // Update UI
  updateStatus(isEnabled);

  // Send message to active Twitter/X tabs
  sendMessageToTabs({ action: 'toggleSFW', enabled: isEnabled });
});

// Listen for unfollowed-only toggle changes
unfollowedOnlyToggle.addEventListener('change', async (e) => {
  unfollowedOnly = e.target.checked;

  // Save state
  await chrome.storage.sync.set({ unfollowedOnly });

  // Update UI
  updateStatus(toggle.checked);

  // Send message to active Twitter/X tabs
  sendMessageToTabs({ action: 'updateUnfollowedOnly', unfollowedOnly });
});

// Listen for hide filtered toggle changes
hideFilteredToggle.addEventListener('change', async (e) => {
  const hideFilteredUsers = e.target.checked;

  // Save state
  await chrome.storage.sync.set({ hideFilteredUsers });

  // Send message to active Twitter/X tabs
  sendMessageToTabs({ action: 'updateHideFiltered', hideFilteredUsers });
});

// Listen for blur slider changes
blurSlider.addEventListener('input', (e) => {
  const amount = parseInt(e.target.value);
  blurValue.textContent = `${amount}px`;
});

blurSlider.addEventListener('change', async (e) => {
  const amount = parseInt(e.target.value);

  // Save state
  await chrome.storage.sync.set({ blurAmount: amount });

  // Send message to active Twitter/X tabs
  sendMessageToTabs({ action: 'updateBlur', amount });
});

// Add user
addUserBtn.addEventListener('click', addUser);
userInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    addUser();
  }
});

async function addUser() {
  const username = userInput.value.trim().replace('@', '').toLowerCase();

  if (!username) {
    return;
  }

  // Already in list?
  if (blockedUsers.includes(username)) {
    userInput.value = '';
    return;
  }

  // Add to list
  blockedUsers.push(username);

  // Save
  await chrome.storage.sync.set({ blockedUsers });

  // Update UI
  renderUserList();
  userInput.value = '';

  // Notify content script
  sendMessageToTabs({ action: 'updateUsers', users: blockedUsers });
}

function removeUser(username) {
  blockedUsers = blockedUsers.filter(u => u !== username);

  // Save
  chrome.storage.sync.set({ blockedUsers });

  // Update UI
  renderUserList();

  // Notify content script
  sendMessageToTabs({ action: 'updateUsers', users: blockedUsers });
}

function renderUserList() {
  if (blockedUsers.length === 0) {
    userList.innerHTML = `
      <div class="empty-state">
        No users added yet.<br>
        <small>If list is empty, all tweets are censored.</small>
      </div>
    `;
    return;
  }

  userList.innerHTML = blockedUsers.map(username => `
    <div class="user-item">
      <span class="user-name">@${username}</span>
      <button class="remove-btn" data-username="${username}">Remove</button>
    </div>
  `).join('');

  // Add event listeners to remove buttons
  userList.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const username = e.target.getAttribute('data-username');
      removeUser(username);
    });
  });
}

// Update status indicator
function updateStatus(isEnabled) {
  if (isEnabled) {
    statusIndicator.classList.add('active');
    if (unfollowedOnly) {
      statusText.textContent = 'Active - Unfollowed only';
    } else if (blockedUsers.length > 0) {
      statusText.textContent = `Active - Filtering ${blockedUsers.length} users`;
    } else {
      statusText.textContent = 'Active - All media censored';
    }
  } else {
    statusIndicator.classList.remove('active');
    statusText.textContent = 'Disabled - Normal view';
  }
}

// Send message to Twitter/X tabs
async function sendMessageToTabs(message) {
  const tabs = await chrome.tabs.query({
    url: ['https://twitter.com/*', 'https://x.com/*']
  });

  tabs.forEach((tab) => {
    chrome.tabs.sendMessage(tab.id, message).catch(() => {
      // Content script might not be loaded yet, ignore
    });
  });
}
