// Global değişkenler
let sfwEnabled = true;
let blurAmount = 15;
let blockedUsers = [];
let unfollowedOnly = false;
let hideFilteredUsers = false;
let myUsername = null;
let followingCache = new Set();
let cacheInitialized = false;

console.log('🛡️ Twitter SFW Mode - Content Script loaded');

// Sayfa yüklendiğinde durumu kontrol et
chrome.storage.sync.get(['sfwEnabled', 'blurAmount', 'blockedUsers', 'unfollowedOnly', 'hideFilteredUsers'], async (result) => {
    sfwEnabled = result.sfwEnabled !== false;
    blurAmount = result.blurAmount || 15;
    blockedUsers = result.blockedUsers || [];
    unfollowedOnly = result.unfollowedOnly || false;
    hideFilteredUsers = result.hideFilteredUsers || false;

    console.log('📊 Settings loaded:', { sfwEnabled, blurAmount, blockedUsers, unfollowedOnly, hideFilteredUsers });

    if (sfwEnabled) {
        myUsername = await waitForUsername();

        if (unfollowedOnly && myUsername) {
            await fetchFollowingList();
        }

        initializeSFWMode();
    }
});

// Kullanıcı adını bulana kadar bekle
async function waitForUsername(maxRetries = 20) {
    return new Promise((resolve) => {
        let retries = 0;
        const interval = setInterval(() => {
            const handle = getCurrentUserScreenName();
            if (handle) {
                clearInterval(interval);
                resolve(handle);
            } else if (retries >= maxRetries) {
                console.warn('⚠️ Kullanıcı adı bulunamadı, genel mod aktif.');
                clearInterval(interval);
                resolve(null);
            }
            retries++;
        }, 500);
    });
}

// Kullanıcı adını bul
function getCurrentUserScreenName() {
    const profileLink = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
    if (profileLink) {
        const href = profileLink.getAttribute('href');
        if (href && href !== '/profile') {
            const handle = href.replace('/', '').split('?')[0].toLowerCase();
            console.log('👤 Kullanıcı adın:', handle);
            return handle;
        }
    }

    const avatarContainer = document.querySelector('[data-testid^="UserAvatar-Container-"]');
    if (avatarContainer) {
        const testId = avatarContainer.getAttribute('data-testid');
        const handle = testId.replace('UserAvatar-Container-', '').toLowerCase();
        if (handle && handle !== 'unknown') {
            console.log('👤 Kullanıcı adın:', handle);
            return handle;
        }
    }

    const accountSwitcher = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]') ||
        document.querySelector('[data-testid="SideNav_AccountSwitcher_Badge"]');
    if (accountSwitcher) {
        const match = accountSwitcher.textContent.match(/@(\w+)/);
        if (match) {
            console.log('👤 Kullanıcı adın:', match[1].toLowerCase());
            return match[1].toLowerCase();
        }
    }

    return null;
}

// Takip listesini çek ve cache'le
async function fetchFollowingList() {
    if (!myUsername) {
        console.warn('⚠️ Kullanıcı adı olmadan takip listesi çekilemez.');
        cacheInitialized = true;
        return;
    }

    console.log('🔍 Fetching following list for:', myUsername);

    try {
        // Önce cache'e bak
        const cached = await chrome.storage.local.get(['followingCache', 'cacheTimestamp']);
        const cacheAge = Date.now() - (cached.cacheTimestamp || 0);

        // 10 dakikadan yeniyse kullan
        if (cached.followingCache && cacheAge < 10 * 60 * 1000) {
            followingCache = new Set(cached.followingCache);
            cacheInitialized = true;
            console.log(`✅ Cache'den yüklendi (${followingCache.size} kullanıcı)`);
            return;
        }

        // API'den çek
        console.log('📤 Background script\'e mesaj gönderiliyor...');
        const response = await new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(
                { action: 'fetchFollowingList', username: myUsername },
                (response) => {
                    console.log('📬 Background script\'ten yanıt alındı:', response);

                    if (chrome.runtime.lastError) {
                        console.error('❌ Runtime error:', chrome.runtime.lastError);
                        reject(chrome.runtime.lastError);
                    } else if (response && response.success) {
                        resolve(response.following);
                    } else {
                        reject(new Error(response?.error || 'Bilinmeyen hata'));
                    }
                }
            );
        });

        followingCache = new Set(response);
        cacheInitialized = true;

        // Cache'le
        await chrome.storage.local.set({
            followingCache: Array.from(followingCache),
            cacheTimestamp: Date.now()
        });

        console.log(`✅ API'den çekildi (${followingCache.size} kullanıcı)`);
    } catch (error) {
        console.error('❌ Takip listesi çekilemedi:', error);
        cacheInitialized = true;
    }
}

// Tweet veya Alıntı sahibini bul (Medya bazlı)
function getTweetUsername(element) {
    if (!element) return null;

    // En yakın kapsayıcıyı bul (Alıntı kutusu veya ana Tweet)
    const context = element.closest('[tabindex="0"]') || element.closest('article');
    if (!context) return null;

    const userNameElement = context.querySelector('[data-testid="User-Name"]');
    if (userNameElement) {
        return userNameElement.textContent.split('@')[1].split('·')[0];
        /*const link = userNameElement.querySelector('a[href^="/"]');
        if (link) {
            return link.getAttribute('href').replace('/', '').split('/')[0].toLowerCase();
        }*/
    }

    // Yedek yöntem: Link tarama
    const allLinks = context
    for (const link of allLinks) {
        const href = link.getAttribute('href');
        if (href && !href.includes('/status/') && !href.includes('/home') && href.length > 1) {
            return href.replace('/', '').split('?')[0].toLowerCase();
        }
    }
    return null;
}

// Takip durumunu kontrol et (Username bazlı)
function isUserFollowed(username) {
    if (!cacheInitialized || !username) return false;
    return followingCache.has(username.toLowerCase());
}

// Popup mesajları
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('📨 Message received:', message.action, message);

    if (message.action === 'toggleSFW') {
        sfwEnabled = message.enabled;
        if (sfwEnabled) {
            initializeSFWMode();
        } else {
            disableSFWMode();
        }
        sendResponse({ success: true });
    } else if (message.action === 'updateBlur') {
        blurAmount = message.amount;
        updateBlurAmount();
        sendResponse({ success: true });
    } else if (message.action === 'updateUsers' || message.action === 'updateUnfollowedOnly') {
        if (message.action === 'updateUsers') blockedUsers = message.users;
        if (message.action === 'updateUnfollowedOnly') {
            unfollowedOnly = message.unfollowedOnly;
            // Eğer açıldıysa takip listesini çek
            if (unfollowedOnly && myUsername && !cacheInitialized) {
                fetchFollowingList();
            }
        }

        if (sfwEnabled) refreshSFWMode();
        else disableSFWMode();

        sendResponse({ success: true });
    } else if (message.action === 'updateHideFiltered') {
        hideFilteredUsers = message.hideFilteredUsers;
        if (sfwEnabled) refreshSFWMode();
        sendResponse({ success: true });
    }
});

function refreshSFWMode() {
    processAllMedia();
}

function initializeSFWMode() {
    console.log('🚀 Initializing SFW Mode');
    processAllMedia();
    observeNewMedia();
}

function disableSFWMode() {
    console.log('⏹️ Disabling SFW Mode COMPLETELY');

    // MutationObserver'ı durdur
    if (window.sfwObserver) {
        window.sfwObserver.disconnect();
        window.sfwObserver = null;
    }

    // TÜM medyadan blur sınıflarını ve inline filtreleri temizle
    const blurredElements = document.querySelectorAll('.sfw-blurred');
    blurredElements.forEach(el => {
        el.classList.remove('sfw-blurred');
        el.style.filter = '';
    });

    // Ekstra güvenlik: Tüm olası medya elementlerini tara
    const allPossibleMedia = document.querySelectorAll('video, img, [data-testid="tweetPhoto"], [data-testid="videoComponent"]');
    allPossibleMedia.forEach(el => {
        el.classList.remove('sfw-blurred');
        el.style.filter = '';
    });

    // Gizlenen tweetleri geri getir
    const hiddenTweets = document.querySelectorAll('article[data-testid="tweet"][style*="display: none"]');
    hiddenTweets.forEach(tweet => {
        tweet.style.display = '';
    });
}

function updateBlurAmount() {
    const currentBlur = Math.min(blurAmount, 20);
    document.documentElement.style.setProperty('--sfw-blur-amount', `${currentBlur}px`);
}

function processAllMedia() {
    // Blur miktarını güncelle
    updateBlurAmount();

    const mediaSelectors = [
        '[data-testid="tweetPhoto"]',
        '[data-testid="videoComponent"]',
        '[data-testid="card.layoutLarge.media"]',
        '[data-testid="videoPlayer"]',
        'img[src*="pbs.twimg.com/media"]',
        'video',
        '.css-175oi2r.r-1adg3ll.r-1udh08x' // Genel medya konteynerı salkımı
    ];

    const elements = document.querySelectorAll(mediaSelectors.join(', '));
    let blurred = 0;
    let skipped = 0;
    let hidden = 0;

    // Önce tamamen gizlenecek tweetleri kontrol et
    if (sfwEnabled && hideFilteredUsers && blockedUsers.length > 0) {
        const tweets = document.querySelectorAll('article[data-testid="tweet"]');
        tweets.forEach(tweet => {
            const userNameElement = tweet.querySelector('[data-testid="User-Name"]');
            if (userNameElement) {
                const username = userNameElement.textContent.split('@')[1]?.split('·')[0]?.trim().toLowerCase();
                if (username && blockedUsers.includes(username)) {
                    tweet.style.display = 'none';
                    hidden++;
                } else if (tweet.style.display === 'none') {
                    // Listedeydi ama çıkarıldıysa geri getir
                    tweet.style.display = '';
                }
            }
        });
    } else {
        // Özellik kapandıysa veya liste boşaldıysa gizlenenleri geri getir
        const hiddenTweets = document.querySelectorAll('article[data-testid="tweet"][style*="display: none"]');
        hiddenTweets.forEach(tweet => {
            tweet.style.display = '';
        });
    }

    elements.forEach(element => {
        if (shouldBlurElement(element)) {
            applyBlur(element);
            blurred++;
        } else {
            removeBlur(element);
            skipped++;
        }
    });

    console.log(`✅ Processed: ${blurred} blurred, ${skipped} skipped, ${hidden} hidden`);
}

function shouldBlurElement(element) {
    if (isProfileImageOrIcon(element)) return false;

    // Medyanın asıl sahibini bul (Alıntı mı değil mi kontrol ederek)
    const tweetUsername = getTweetUsername(element);
    if (!tweetUsername) return false;

    // Kendi tweetime blur uygulama
    if (myUsername && tweetUsername === myUsername) {
        return false;
    }

    // 1. Kara liste kontrolü
    if (blockedUsers.length > 0 && blockedUsers.includes(tweetUsername)) {
        return true;
    }

    // 2. "Sadece takip etmediklerim" modu
    if (unfollowedOnly) {
        return !isUserFollowed(tweetUsername);
    }

    // 3. Genel mod (herkesi blur'la)
    if (blockedUsers.length === 0 && !unfollowedOnly) {
        return true;
    }

    return false;
}

function applyBlur(element) {
    if (!element.classList.contains('sfw-blurred')) {
        element.classList.add('sfw-blurred');
    }
}

function removeBlur(element) {
    if (element.classList.contains('sfw-blurred')) {
        element.classList.remove('sfw-blurred');
    }
}

// Hover event handler'lar artık gerekmiyor (CSS :hover kullanıyoruz)

function isProfileImageOrIcon(element) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.width < 100) return true;
    if (rect.height > 0 && rect.height < 100) return true;

    const testId = element.getAttribute('data-testid') || '';
    if (testId.includes('UserAvatar') || testId.includes('avatar')) return true;

    return false;
}

// MutationObserver
let observerTimeout = null;
function observeNewMedia() {
    if (window.sfwObserver) window.sfwObserver.disconnect();

    window.sfwObserver = new MutationObserver(() => {
        if (!sfwEnabled) return;

        clearTimeout(observerTimeout);
        observerTimeout = setTimeout(() => {
            processAllMedia();
        }, 300);
    });

    window.sfwObserver.observe(document.body, {
        childList: true,
        subtree: true
    });
}
