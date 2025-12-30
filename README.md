# NodeLabs Mesajlaşma Sistemi

**Katmanlı Mimari (N-Tier)** ve **Publisher/Subscriber** deseni ile geliştirilmiş ölçeklenebilir, yüksek performanslı gerçek zamanlı mesajlaşma sistemi.

## Mimari

```
src/
├── api/                # API Katmanı (Controller, Middleware, Route)
├── loaders/           # Bağlantı başlatıcıları (Singleton pattern)
├── repositories/      # Veri Erişim Katmanı (MongoDB işlemleri)
├── services/          # İş Mantığı Katmanı
├── subscribers/       # RabbitMQ tüketicileri (Pub/Sub)
├── jobs/              # Cron zamanlayıcılar
├── socket/            # Gerçek zamanlı Socket.IO işleyicileri
├── models/            # Mongoose şemaları
├── config/            # Servis yapılandırmaları
├── utils/             # Logger, yardımcılar
└── validators/        # Joi doğrulama şemaları
```

## Teknoloji Yığını

| Teknoloji | Amaç |
|-----------|------|
| Node.js | Çalışma ortamı |
| Express.js | Web framework |
| MongoDB | Veritabanı |
| Redis | Önbellekleme & çevrimiçi takibi |
| RabbitMQ | Mesaj kuyruğu (Pub/Sub) |
| Socket.IO | Gerçek zamanlı iletişim |
| JWT | Kimlik doğrulama |
| node-cron | Zamanlanmış görevler |
| Winston | Yapılandırılmış loglama |
| Swagger | API dokümantasyonu |

## Docker ile Hızlı Başlangıç

```bash
# Tüm servisleri başlat (MongoDB, Redis, RabbitMQ, App)
docker-compose up -d

# Logları görüntüle
docker-compose logs -f app

# Servisleri durdur
docker-compose down
```

Erişim:
- **API**: http://localhost:3000
- **Swagger Dökümanları**: http://localhost:3000/api-docs
- **RabbitMQ Yönetim Paneli**: http://localhost:15672 (guest/guest)

## Manuel Kurulum

### Gereksinimler
- Node.js 20+
- MongoDB (port 27017)
- Redis (port 6379)
- RabbitMQ (port 5672)

### Kurulum
```bash
npm install
cp .env.example .env
# .env dosyasını düzenleyin
npm run dev
```

## API Endpoint'leri

### Kimlik Doğrulama
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| POST | `/api/auth/register` | Yeni kullanıcı kaydı |
| POST | `/api/auth/login` | Kullanıcı girişi |
| POST | `/api/auth/refresh` | Erişim token'ı yenileme |
| POST | `/api/auth/logout` | Kullanıcı çıkışı |
| GET | `/api/auth/me` | Mevcut kullanıcı bilgisi |

### Sohbetler & Mesajlar
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| GET | `/api/conversations` | Sohbet listesi |
| POST | `/api/conversations` | Yeni sohbet oluştur |
| GET | `/api/conversations/:id/messages` | Mesajları getir |
| POST | `/api/conversations/:id/messages` | Mesaj gönder |

## Otomatik Mesaj Akışı (Pub/Sub)

Sistem otomatik mesaj pipeline'ı içerir:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Gece Cron       │───▶│ RabbitMQ Kuyruğu│───▶│ Socket.IO       │
│ (Günlük 02:00)  │    │ (Mesaj Kuyruğu) │    │ (Gerçek Zamanlı)│
└─────────────────┘    └─────────────────┘    └─────────────────┘
       │                       │                       │
  Kullanıcıları eşleştirir   Dakikalık Worker       Çevrimiçi kullanıcılara
  ve AutoMessage oluşturur   tarafından kuyruğa     iletilir
                             eklenir
```

### Cron Job'ları Manuel Tetikleme (Test için)

```bash
# Planning ve Queue job'larını manuel çalıştır
node scripts/trigger_jobs.js planning
node scripts/trigger_jobs.js queue
```

### Zamanlanmış Görevler
| Görev | Zamanlama | Açıklama |
|-------|-----------|----------|
| Mesaj Planlama | Günlük 02:10 | Aktif kullanıcıları eşleştirir ve otomatik mesajlar oluşturur |
| Kuyruk İşçisi | Her dakika | Bekleyen mesajları RabbitMQ'ya gönderir |

## Socket.IO Olayları

### İstemci → Sunucu
- `join_room` - Sohbet odasına katıl
- `send_message` - Gerçek zamanlı mesaj gönder
- `typing_start` / `typing_stop` - Yazıyor göstergeleri
- `mark_read` - Mesajları okundu olarak işaretle

### Sunucu → İstemci
- `message_received` - Yeni mesaj bildirimi
- `user_online` - Kullanıcı çevrimiçi/çevrimdışı durumu
- `user_typing` - Yazıyor göstergesi

## Test Sistemi

### Hızlı Test Çalıştırma

```bash
# Tüm testleri çalıştır
npm test

# Sadece E2E sistem testlerini çalıştır
npm test tests/system.test.js -- --no-coverage --forceExit
```

### E2E Sistem Testleri (`tests/system.test.js`)

Bu dosya, uygulamanın **tüm katmanlarını** test eden kapsamlı bir End-to-End test suite'idir. 11 test senaryosu içerir ve şu akışları doğrular:

#### **Senaryo 1: Kullanıcı Kimlik Doğrulama Akışı** (4 test)
1. **Kayıt**: İki kullanıcı (`UserA`, `UserB`) kaydedilir
2. **Giriş**: Her iki kullanıcı için JWT token'ları alınır
3. **Profil Kontrolü**: `/api/auth/me` endpoint'i ile kullanıcı bilgileri doğrulanır

#### **Senaryo 2: Gerçek Zamanlı İletişim (Socket.IO)** (4 test)
1. **Bağlantı**: İki istemci Socket.IO'ya JWT ile bağlanır
2. **Çevrimiçi Durumu**: `user_online` event'i doğrulanır
3. **Mesajlaşma**: İstemci A, İstemci B'ye mesaj gönderir ve `message_received` event'i kontrol edilir
4. **Bağlantı Kesme**: İstemciler düzgün şekilde bağlantıyı keser

#### **Senaryo 3: Otomasyon Pipeline (Cron & Kuyruk Mantığı)** (3 test)
1. **Adım 1 (Planlama)**: `runMessagePlanningJob()` çalıştırılır, `AutoMessage` belgeleri oluşturulur
2. **Adım 2 (Kuyruk)**: `runQueueWorkerJob()` çalıştırılır, mesajlar RabbitMQ'ya gönderilir
3. **Adım 3 (Tüketici)**: Mock RabbitMQ consumer mesajları işler, veritabanında `isSent: true` olarak günceller

#### **Test Ortamı Yapılandırması**

Testler şu şekilde çalışır:
- **MongoDB**: Docker'daki gerçek MongoDB instance'ı kullanır (`mongodb://localhost:27017/nodelabs_test`)
- **Redis & RabbitMQ**: Mock'lanır (gerçek bağlantı gerektirmez)
- **Socket.IO**: Gerçek HTTP sunucusu üzerinde test edilir
- **Veritabanı Temizliği**: Her test suite'i başında veritabanı temizlenir, ancak testler arası state korunur

#### **Önemli Notlar**
- Testler **sıralı** çalışır (her test bir öncekinin sonucuna bağlıdır)
- `process.env.SKIP_DB_CLEANUP = 'true'` ile veritabanı state'i korunur
- `beforeAll` hook'u sunucuyu başlatır ve veritabanını temizler
- `afterAll` hook'u tüm bağlantıları kapatır ve veritabanını temizler

#### **Test Çalıştırma Komutu**

```bash
# Docker MongoDB'ye bağlanarak E2E testleri çalıştır
$env:MONGODB_URI_TEST="mongodb://localhost:27017/nodelabs_test"
npm test tests/system.test.js -- --no-coverage --forceExit
```

**Beklenen Çıktı**: `Tests: 11 passed, 11 total`

## Ortam Değişkenleri

| Değişken | Açıklama | Varsayılan |
|----------|----------|------------|
| `PORT` | Sunucu portu | 3000 |
| `MONGODB_URI` | MongoDB bağlantı string'i | - |
| `REDIS_HOST` | Redis host | localhost |
| `REDIS_PORT` | Redis port | 6379 |
| `RABBITMQ_URL` | RabbitMQ bağlantı URL'i | - |
| `JWT_SECRET` | JWT imzalama anahtarı | - |
| `JWT_REFRESH_SECRET` | Refresh token anahtarı | - |
| `SENTRY_DSN` | Sentry hata takibi (opsiyonel) | - |

## Güvenlik Özellikleri

- **Helmet** - HTTP güvenlik başlıkları
- **Rate Limiting** - 100 istek/15dk (API), 10 istek/15dk (Auth)
- **JWT Auth** - Refresh token'lı token tabanlı kimlik doğrulama
- **Input Validation** - Joi şema doğrulaması
- **Token Blacklisting** - Redis ile logout geçersizleştirme

## Yardımcı Scriptler

| Script | Komut | Açıklama |
|--------|-------|----------|
| Geliştirme | `npm run dev` | Nodemon ile geliştirme modu |
| Üretim | `npm start` | Üretim modunda başlat |
| Test | `npm test` | Jest testlerini çalıştır |
| Lint | `npm run lint` | ESLint ile kod kontrolü |
| Job Tetikleme | `node scripts/trigger_jobs.js [planning\|queue]` | Cron job'ları manuel çalıştır |
| Token Oluşturma | `node scripts/get_token.js` | Test için JWT token üret |

## Lisans

ISC
