// Background Service Worker
console.log('🔧 Twitter SFW Mode - Background Script loaded');
console.log('📡 Background script is alive and ready to receive messages!');

// Twitter Bearer Token
const BEARER_TOKEN = 'AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'fetchFollowingList') {
        console.log(`📥 Fetching following list for @${message.username}`);

        fetchFollowingList(message.username)
            .then(users => {
                console.log(`✅ Found ${users.length} followed users`);
                sendResponse({ success: true, following: users });
            })
            .catch(error => {
                console.error('❌ Error:', error);
                sendResponse({ success: false, error: error.message });
            });

        return true;
    }
});

async function fetchFollowingList(screenName) {
    let allUsers = [];
    let nextCursor = "-1";
    const csrfToken = await getCookie('ct0');

    console.log(`� @${screenName} için tam liste çekiliyor...`);

    try {
        if (!csrfToken) {
            throw new Error("Twitter oturumu bulunamadı (ct0 eksik).");
        }

        while (nextCursor !== "0") {
            const url = `https://api.x.com/1.1/friends/list.json?cursor=${nextCursor}&screen_name=${screenName}&skip_status=true&include_user_entities=false&count=200`;

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'authorization': `Bearer ${BEARER_TOKEN}`,
                    'x-csrf-token': csrfToken,
                    'x-twitter-active-user': 'yes',
                    'x-twitter-auth-type': 'OAuth2Session'
                },
                credentials: 'include'
            });

            if (!response.ok) {
                const errorBody = await response.text();
                if (response.status === 429) {
                    console.warn("⚠️ Rate limit aşıldı, eldeki liste ile devam ediliyor.");
                    break;
                }
                throw new Error(`HTTP ${response.status}: ${errorBody}`);
            }

            const data = await response.json();

            if (data.users && Array.isArray(data.users)) {
                const pageUsernames = data.users.map(u => u.screen_name.toLowerCase());
                allUsers = allUsers.concat(pageUsernames);
                console.log(`📑 Sayfa alındı. Şu ana kadar: ${allUsers.length} kullanıcı`);
            } else {
                console.warn("⚠️ API yanıtında beklenen 'users' verisi bulunamadı.");
                break;
            }

            nextCursor = data.next_cursor_str || "0";

            if (nextCursor !== "0") {
                await new Promise(r => setTimeout(r, 200));
            }
        }

        console.log(`✅ Toplam ${allUsers.length} kullanıcı başarıyla çekildi.`);
        return allUsers;

    } catch (error) {
        console.error('❌ Fetch error:', error);
        return allUsers.length > 0 ? allUsers : [];
    }
}

// Cookie helper
function getCookie(name) {
    return new Promise((resolve) => {
        chrome.cookies.get({ url: 'https://x.com', name: name }, (cookie) => {
            if (chrome.runtime.lastError) {
                console.error('Cookie error:', chrome.runtime.lastError);
                resolve(null);
            } else {
                resolve(cookie ? cookie.value : null);
            }
        });
    });
}
