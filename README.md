# NASTA website

## Computer e chalano
1. Node.js 22.13 ba notun version install korun (nodejs.org).
2. Ei folder e terminal khule: `npm install`
3. `.env.example` file copy kore nam din `.env.local`, tarpor required duita value din:
   - `ADMIN_PASSWORD` : admin password (kompokkhe 8 character)
   - `SESSION_SECRET` : je kono lomba random lekha (kompokkhe 32 character)
   - Google signup chaile Google Cloud OAuth client-er `GOOGLE_CLIENT_ID` ar `GOOGLE_CLIENT_SECRET` din, ebong `APP_URL` set korun.
   - Order notification chaile SMTP-er `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `NOTIFY_EMAIL` ebong Telegram-er `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` din; `SITE_URL` live website-er URL korun. Admin > Settings theke test notification pathano jabe.
4. `npm run dev`
5. Shop: http://localhost:3000   Admin: http://localhost:3000/admin

Customer account: `/account` e login korun; notun account `/account/create` e khulun. Signup-e naam, mobile, email, password, ebong confirm password lagbe. Google signup-e Google theke name/email asbe, password lagbe na, kintu mobile number dite hobe. Google Cloud OAuth client-er authorized redirect URI hisebe local-e `http://localhost:3000/api/auth/google/callback` jog korun; live site-e `APP_URL`-er sathe `/api/auth/google/callback` jog kore HTTPS callback set korun. Account theke profile edit ebong login kora obosthay kora order-er history dekhte parben. Guest order ager moto order code diye track kora jabe.

Login kora customer-ra navbar-er Notifications theke nijer order status ebong live offer update dekhte parben. Guest order-er status `/track` e order code o mobile number diye dekha jabe. Admin sidebar-er Orders pasher badge-e notun order-er count dekhay.

## Live korar age
- Admin > Settings: delivery charge, bKash/Nagad number, phone, email din.
- Admin > Products: asol product, dam, stock, photo din. Ekhonkar gulo sample.
- Hosting: VPS ba emon server lagbe jar disk thake (`npm run build` then `npm start`, HTTPS shoho).
  Vercel/Netlify te ei version chalben na, karon order ar photo `data/` folder e save hoy.
- `data/` folder er niyomito backup rakhun. Ete customer er phone ar thikana thake.

### Caddy reverse proxy
App port 3000 firewall diye internet theke directly unreachable rakhun. Caddy-ke public traffic proxy korte din:

```caddy
yourdomain.com {
    reverse_proxy localhost:3000 {
        header_up -X-Real-IP
        header_up -CF-Connecting-IP
    }
}
```

Cloudflare-er moto CDN Caddy-r shamne rakhle Caddy-te `trusted_proxies` configure korun ebong `lib/actions.js`-er `trackingClientIp()` abar review korun.

## Payment
Cash on delivery chalu. bKash/Nagad: customer taka pathiye transaction ID dey, admin nije milie dekhe.
Automatic payment (SSLCommerz / aamarPay) ekhono jukto kora hoyni, merchant account lagbe.

## Hero section o Offer (Admin)
- Admin > Hero section: packet er chhobi, bhasha snacks, background, headline ar kon product dekhabe.
- Admin > Offers: offer er lekha, discount %, kon product e, shuru o sesh din. 0% dile shudhu ghoshona dekhabe.

## Notun version boshale
Server bondho korun, `data` folder ar `.env.local` er ekta copy rakhun, notun file gulo purono folder er upor extract korun,
tarpor `npm install` ar `npm run dev`. Zip e `data` ba `.env.local` nei, tai egulo muchbe na.
