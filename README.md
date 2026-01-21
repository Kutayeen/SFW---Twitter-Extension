# 🛡️ Twitter SFW Mode

Twitter/X akışınızda NSFW (Not Safe For Work) içerikleri otomatik olarak sansürleyen Chrome eklentisi.

## ✨ Özellikler

- ✅ **Otomatik Sansürleme**: Twitter/X'teki tüm resim ve videoları otomatik olarak bulanıklaştırır
- 🎯 **Kullanıcı Bazlı Filtreleme**: Sadece belirli kullanıcıların tweetlerini sansürleyin (liste boşsa tüm tweetler sansürlenir)
- 🎚️ **Ayarlanabilir Bulanıklık**: 5px'den 50px'e kadar blur seviyesini ayarlayın
- 🖱️ **Hover ile Görüntüleme**: Fare ile üzerine geldiğinizde medyayı net görebilirsiniz
- 🔍 **Akıllı Filtreleme**: Profil resimleri ve küçük iconlar otomatik olarak sansürlenmez
- ⚡ **Dinamik Çalışma**: Twitter'ın SPA yapısıyla uyumlu, yeni yüklenen içerikleri de otomatik yakalar
- 🌙 **Modern Tasarım**: Karanlık mod destekli, şık kullanıcı arayüzü
- 🔄 **Anlık Geçiş**: Sayfa yenilemeden mod açılıp kapatılabilir

## 📦 Kurulum

### Chrome'da Eklentiyi Yükleme

1. **Chrome'u açın** ve adres çubuğuna `chrome://extensions/` yazın
2. Sağ üst köşeden **"Geliştirici modu"** (Developer mode) seçeneğini **açın**
3. **"Paketlenmemiş öğe yükle"** (Load unpacked) butonuna tıklayın
4. Bu klasörü (`SFW - Twitter Extension`) seçin
5. ✅ Eklenti yüklendi!

### Kullanım

1. Twitter.com veya X.com'a gidin
2. Tarayıcının sağ üst köşesindeki eklenti ikonuna tıklayın
3. **Toggle switch** ile modu açın/kapatın
4. **Bulanıklık Seviyesi** slider'ı ile blur miktarını ayarlayın (5-50px)
5. **Kullanıcı Filtreleme** bölümünden:
   - Sansürlemek istediğiniz kullanıcı adlarını ekleyin (@ işareti olmadan)
   - Liste boşsa tüm kullanıcıların medyaları sansürlenir
   - Sadece listedeki kullanıcıların tweetleri ve RT'leri sansürlenecekse kullanıcı ekleyin
6. Sansürlenen bir görüntünün üzerine fare ile gelin ve net halini görün

## 🛠️ Teknik Detaylar

### Dosya Yapısı

```
SFW - Twitter Extension/
├── manifest.json       # Manifest V3 konfigürasyonu
├── popup.html         # Eklenti popup arayüzü
├── popup.js          # Popup logic
├── content.js        # DOM manipülasyonu ve observer
├── styles.css        # Blur efektleri
├── icon16.png        # 16x16 icon
├── icon48.png        # 48x48 icon
├── icon128.png       # 128x128 icon
└── README.md         # Bu dosya
```

### Kullanılan Teknolojiler

- **Manifest V3**: Chrome'un en güncel eklenti standardı
- **MutationObserver API**: Twitter'ın SPA yapısında dinamik içerik tespiti
- **Chrome Storage API**: Kullanıcı tercihlerini kaydetme
- **CSS Filters**: Bulanıklaştırma efektleri
- **Modern JavaScript**: ES6+ özellikleri

### İzinler

- `storage`: Kullanıcı tercihlerini kaydetmek için
- `scripting`: Sayfa içeriğini manipüle etmek için  
- `host_permissions`: Twitter/X domainlerine erişim

## 📝 Nasıl Çalışır?

1. **Content Script**: Sayfa yüklendiğinde tüm medya elementlerini bulur
2. **MutationObserver**: Yeni eklenen içerikleri (infinite scroll) sürekli izler
3. **Blur Effect**: CSS filter ile 30px blur efekti uygular
4. **Hover Interaction**: Mouse ile üzerine gelindiğinde blur kaldırılır (0.3s transition)
5. **Smart Filtering**: Küçük resimler (profil fotoğrafları vs.) otomatik atlanır

## 🎨 Tasarım

- Gradient renkler: #667eea → #764ba2
- Glassmorphism efekti
- Smooth transitions ve animations
- Dark mode uyumlu
- Responsive ve modern UI

## 🔧 Geliştirme

Kodu düzenlemek için:

1. Dosyaları düzenleyin
2. `chrome://extensions/` sayfasında eklentinin yanındaki **yenile** butonuna tıklayın
3. Twitter/X sayfasını yenileyin

## 📄 Lisans

Bu proje kişisel kullanım için geliştirilmiştir.

## 🤝 Katkıda Bulunma

Hata raporları ve önerileriniz için issue açabilirsiniz.

---

**Not**: Bu eklenti NSFW içerikleri tespit etmez, tüm medyaları sansürler. İstediğiniz içeriği görmek için üzerine fare ile gelmeniz yeterlidir.

Güvenli gezinmenin tadını çıkarın! 🚀
